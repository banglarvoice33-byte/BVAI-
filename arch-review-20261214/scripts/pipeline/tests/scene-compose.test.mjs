import test from 'node:test';
import assert from 'node:assert/strict';
import { planScenes, overlayWindows, renderScene, joinScenes, prepareSceneOverlays, encoderArgs, END_CARD_SECONDS, FPS, HEADLINE_BIG_SECONDS } from '../video-compose.mjs';

test('planScenes cuts on whole frames, is contiguous and ends exactly on the narration length', () => {
  const durations = [7.4, 8.1, 7.7, 8.3, 7.5, 8.0, 7.6, 7.4];
  const scenes = planScenes(durations, 62);
  assert.equal(scenes.length, durations.length);
  assert.equal(scenes[0].startFrame, 0);
  for (let i = 1; i < scenes.length; i++) assert.equal(scenes[i].startFrame, scenes[i - 1].startFrame + scenes[i - 1].frames);
  const last = scenes.at(-1);
  assert.equal(last.startFrame + last.frames, 62 * FPS);
  for (const s of scenes) { assert.ok(Number.isInteger(s.frames) && s.frames >= 1); assert.equal(s.start, s.startFrame / FPS); }
});

test('planScenes: fractional durations never drift (cumulative rounding) and tiny scenes keep one frame', () => {
  const scenes = planScenes([10.233, 10.233, 10.233, 10.233, 10.233, 10.235], 61.4);
  assert.equal(scenes.reduce((n, s) => n + s.frames, 0), Math.round(61.4 * FPS));
  const tiny = planScenes([0.001, 5, 5], 10);
  assert.ok(tiny[0].frames >= 1);
  assert.equal(tiny.reduce((n, s) => n + s.frames, 0), 10 * FPS);
});

test('planScenes rejects invalid input', () => {
  assert.throws(() => planScenes([], 62), /positive/);
  assert.throws(() => planScenes([5, NaN], 62), /positive/);
  assert.throws(() => planScenes([5, 0], 62), /positive/);
  assert.throws(() => planScenes([5], 0), /duration/);
  assert.throws(() => planScenes([5], 121), /duration/);
});

// The window stack must equal what the legacy final pass drew at every instant.
const legacyLayers = (t, total) => {
  const endStart = Math.max(0, total - END_CARD_SECONDS);
  const layers = ['brand'];
  if (t < HEADLINE_BIG_SECONDS) layers.push('headBig');
  if (t >= HEADLINE_BIG_SECONDS) layers.push('headSmall');
  if (t >= endStart) layers.push('endCard');
  return layers;
};
test('overlayWindows reproduces the legacy brand/headline/end-card stack at every frame', () => {
  for (const total of [40, 42, 61.4, 62, 75.2, 120]) {
    const windows = overlayWindows(total);
    assert.equal(windows[0].from, 0);
    assert.equal(windows.at(-1).to, total);
    for (let i = 1; i < windows.length; i++) assert.equal(windows[i].from, windows[i - 1].to);
    for (let frame = 0; frame < Math.round(total * FPS); frame++) {
      const t = frame / FPS;
      const hit = windows.filter((w) => t >= w.from && t < w.to);
      assert.equal(hit.length, 1, `exactly one window at t=${t} (total ${total})`);
      assert.deepEqual(hit[0].layers, legacyLayers(t, total), `layers at t=${t} (total ${total})`);
    }
  }
});

test('renderScene validates inputs before spawning ffmpeg', async () => {
  const base = { kind: 'brand', scene: { index: 0, startFrame: 0, frames: 30, start: 0, end: 1 }, overlays: [], assFile: '/tmp/j/voice.ass', fontsDir: '/tmp/j/fonts', jobDir: '/tmp/j', outFile: '/tmp/j/seg-0.mp4' };
  await assert.rejects(renderScene({ ...base, kind: 'unsupported' }), /Unsupported segment/);
  for (const frames of [0, -1, 1.5, NaN, '30']) await assert.rejects(renderScene({ ...base, scene: { ...base.scene, frames } }), /whole frame/);
  await assert.rejects(renderScene({ ...base, outFile: '/tmp/j/seg-0.png' }), /MP4/);
  await assert.rejects(renderScene({ ...base, overlays: 'x' }), /overlays required/);
  await assert.rejects(renderScene({ ...base, outFile: '/tmp/other/seg-0.mp4' }), /inside the job directory/);
  await assert.rejects(renderScene({ ...base, outFile: '/tmp/j/se g.mp4' }), /Unsafe composition filename/);
  await assert.rejects(renderScene({ ...base, fontsDir: '/tmp/elsewhere/fonts' }), /fonts directory/);
  await assert.rejects(renderScene({ ...base, kind: 'video', file: undefined }), /media file required/);
});

test('joinScenes and prepareSceneOverlays validate inputs', async () => {
  await assert.rejects(joinScenes({ jobDir: '/tmp/j', segments: [], audioPath: '/tmp/j/a.mp3', total: 42, outFile: '/tmp/j/a.png' }), /MP4/);
  await assert.rejects(joinScenes({ jobDir: '/tmp/j', segments: [], audioPath: '/tmp/j/a.mp3', total: 42, outFile: '/tmp/j/a.mp4' }), /At least one/);
  await assert.rejects(joinScenes({ jobDir: '/tmp/j', segments: ['/tmp/j/s.mp4'], audioPath: '/tmp/j/a.mp3', total: 0, outFile: '/tmp/j/a.mp4' }), /duration/);
  await assert.rejects(prepareSceneOverlays({ jobDir: '/tmp/j', scene: { index: 0, start: 0, end: 5 }, creditPng: '/tmp/x/credit.png', overlays: { brand: '/tmp/j/b.png', headBig: '/tmp/j/h.png', headSmall: '/tmp/j/s.png', endCard: '/tmp/j/e.png' }, total: 62 }), /inside the job directory/);
});

test('encoderArgs: defaults unchanged, low-memory profile validated', () => {
  const keep = { ...process.env };
  try {
    for (const k of ['VIDEO_CRF', 'VIDEO_X264_PARAMS', 'VIDEO_MAXRATE_KBPS', 'VIDEO_X264_PRESET', 'VIDEO_ENCODER_PRESET', 'VIDEO_PRESET', 'VIDEO_THREADS']) delete process.env[k];
    const dflt = encoderArgs();
    assert.deepEqual(dflt.slice(0, 8), ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-threads', '2']);
    assert.ok(!dflt.includes('-x264-params') && !dflt.includes('-maxrate'));
    process.env.VIDEO_CRF = '23'; process.env.VIDEO_THREADS = '1'; process.env.VIDEO_MAXRATE_KBPS = '6000';
    process.env.VIDEO_X264_PARAMS = 'rc-lookahead=0:sync-lookahead=0:bframes=0:mbtree=0';
    const low = encoderArgs();
    assert.ok(low.join(' ').includes('-crf 23'));
    assert.ok(low.join(' ').includes('-x264-params rc-lookahead=0:sync-lookahead=0:bframes=0:mbtree=0'));
    assert.ok(low.join(' ').includes('-maxrate 6000k -bufsize 12000k'));
    assert.ok(low.join(' ').includes('-threads 1'));
    for (const bad of ['a b', 'x=1;rm', 'novalue', '=1', 'a=1:']) { process.env.VIDEO_X264_PARAMS = bad; assert.throws(() => encoderArgs(), /key=value/); }
    process.env.VIDEO_X264_PARAMS = ''; process.env.VIDEO_CRF = '10'; assert.throws(() => encoderArgs(), /VIDEO_CRF/);
    process.env.VIDEO_CRF = '23'; process.env.VIDEO_MAXRATE_KBPS = '100'; assert.throws(() => encoderArgs(), /MAXRATE/);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in keep)) delete process.env[k];
    Object.assign(process.env, keep);
  }
});
