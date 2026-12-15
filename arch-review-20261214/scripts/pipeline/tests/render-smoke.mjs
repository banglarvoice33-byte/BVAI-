// Offline integration check: synthetic image/clip/tone only; no TTS, news, stock or provider API calls.
// Exercises overlays (Bengali shaping), image/video/brand segments, karaoke ASS, two-pass loudness and the
// uploader's own inspectRender() contract (1080x1920 H.264/AAC 48k, 30 fps, 40-120 s, -14 LUFS, caption sidecar).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { prepareFonts, renderBrandOverlay, renderHeadlineBig, renderHeadlineSmall, renderEndCard, renderCreditStrip, renderSegment, composeFinal, planScenes, prepareSceneOverlays, renderScene, joinScenes, FONT_FAMILY } from '../video-compose.mjs';
import { inspectRender } from '../upload-supabase-video.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '../../..');
const tmp = path.join(root, 'temp_assets');
if (fs.existsSync(path.join(tmp, 'manifest.json')) || fs.existsSync(path.join(tmp, 'claim.json'))) throw new Error('Refusing smoke test over a live render');
// Never delete another smoke test's files: simultaneous invocations get isolated jobs.
const jobId = randomUUID();
const jobDir = path.join(tmp, jobId);
fs.mkdirSync(jobDir, { recursive: true });
const started = Date.now();
const stage = (message) => console.log(`[smoke +${((Date.now() - started) / 1000).toFixed(1)}s] ${message}`);
stage(`job ${jobId}; synthetic fixtures only, no provider calls`);
const ff = (...args) => execFileSync('ffmpeg', ['-nostdin', '-y', '-v', 'error', '-filter_threads', '2', ...args], { stdio: 'pipe', timeout: 180000 });
if (process.env.SMOKE_PREVIEW_DIR) fs.mkdirSync(process.env.SMOKE_PREVIEW_DIR, { recursive: true });
try {
  const { fontsDir, env } = prepareFonts(jobDir);
  const total = 42.0;
  ff('-f', 'lavfi', '-i', 'sine=frequency=220:duration=40.5', '-af', 'volume=0.5', '-c:a', 'libmp3lame', path.join(jobDir, 'voice.mp3'));
  ff('-f', 'lavfi', '-i', 'testsrc2=s=1600x1067:d=1', '-frames:v', '1', path.join(jobDir, 'still.jpg'));
  ff('-f', 'lavfi', '-i', 'mandelbrot=s=640x360:r=30', '-t', '3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(jobDir, 'clip.mp4'));
  const words = ['দেশের', 'সর্বশেষ', 'সংবাদ', 'বিস্তারিত', 'জানতে', 'বাংলার', 'ভয়েস', 'দেখুন'];
  let vtt = 'WEBVTT\n\n'; const f = (x) => `00:00:${x.toFixed(3).padStart(6, '0')}`;
  words.forEach((w, i) => { vtt += `${f(0.2 + i * 0.7)} --> ${f(0.2 + i * 0.7 + 0.6)}\n${w}\n\n`; });
  fs.writeFileSync(path.join(jobDir, 'voice.vtt'), vtt);
  execFileSync('python3', [path.join(here, '../vtt-to-karaoke.py'), path.join(jobDir, 'voice.vtt'), path.join(jobDir, 'voice.ass'), FONT_FAMILY]);

  stage('Fixtures ready; shaping Bengali overlays');
  const title = 'ঢাকায় আজ বিকেলে ভারী বৃষ্টিতে জলাবদ্ধতা, যান চলাচলে চরম দুর্ভোগ';
  renderBrandOverlay(path.join(jobDir, 'brand.png'), { sourceName: 'Prothom Alo' }, env);
  renderHeadlineBig(path.join(jobDir, 'head_big.png'), title, env);
  renderHeadlineSmall(path.join(jobDir, 'head_small.png'), title, env);
  renderEndCard(path.join(jobDir, 'end.png'), { host: 'banglarvoice24news.com' }, env);
  renderCreditStrip(path.join(jobDir, 'credit1.png'), 'ছবি: Example Author · CC BY 4.0 · Wikimedia Commons', env);
  renderCreditStrip(path.join(jobDir, 'credit2.png'), 'ভিডিও: Example Creator · Pixabay Content License', env);
  const slots = [
    { kind: 'image', file: path.join(jobDir, 'still.jpg'), credit: 'credit1.png', d: 14 },
    { kind: 'video', file: path.join(jobDir, 'clip.mp4'), credit: 'credit2.png', d: 14 },
    { kind: 'brand', file: null, credit: 'credit1.png', d: 14 },
  ];
  const segments = [];
  const overlays = { brand: path.join(jobDir, 'brand.png'), headBig: path.join(jobDir, 'head_big.png'), headSmall: path.join(jobDir, 'head_small.png'), endCard: path.join(jobDir, 'end.png') };
  // VIDEO_COMPOSE_MODE mirrors generate-video.js: scene (default, encode each scene once + stream-copy join) or legacy.
  const mode = String(process.env.VIDEO_COMPOSE_MODE || 'scene').trim().toLowerCase();
  const plan = planScenes(slots.map((s) => s.d), total);
  stage(`Compose mode: ${mode}`);
  for (const [i, s] of slots.entries()) {
    const out = path.join(jobDir, `seg-${i}.mp4`);
    stage(`Rendering segment ${i + 1}/${slots.length}: ${s.kind}`);
    if (mode === 'scene') {
      const sceneOverlays = await prepareSceneOverlays({ jobDir, scene: plan[i], creditPng: path.join(jobDir, s.credit), overlays, total, env });
      await renderScene({ kind: s.kind, file: s.file, scene: plan[i], overlays: sceneOverlays, assFile: path.join(jobDir, 'voice.ass'), fontsDir, jobDir, outFile: out, env });
    } else await renderSegment({ kind: s.kind, file: s.file, duration: s.d, creditPng: path.join(jobDir, s.credit), outFile: out, env });
    segments.push(out);
  }
  const out = path.join(jobDir, 'final_output.mp4');
  stage('Composing final master and normalizing narration');
  const composition = mode === 'scene'
    ? await joinScenes({ jobDir, segments, audioPath: path.join(jobDir, 'voice.mp3'), total, outFile: out, env })
    : await composeFinal({ jobDir, segments, audioPath: path.join(jobDir, 'voice.mp3'), assFile: path.join(jobDir, 'voice.ass'), fontsDir, overlays, total, outFile: out, env });
  stage('Checking metadata, caption sidecar, full decode and encoded loudness');
  const meta = inspectRender({
    article_id: '00000000-0000-4000-8000-000000000001', job_id: jobId, claim_token: '00000000-0000-4000-8000-000000000003',
    video_path: out, audio_duration: 40.5, caption_method: 'groq-whisper',
  });
  assert.ok(meta.duration >= 40 && meta.duration <= 120);
  for (const [name, t] of [['early', 1.0], ['mid', 20], ['end', 38]]) if (process.env.SMOKE_PREVIEW_DIR) ff('-ss', String(t), '-i', out, '-frames:v', '1', path.join(process.env.SMOKE_PREVIEW_DIR, `smoke-${name}.png`));
  assert.ok(composition.burnCaptions, 'Smoke requires libass complex shaping; captions were not burned');
  stage('PASS: 1080x1920 H.264/yuv420p, SAR 1:1, limited BT.709, AAC stereo 48 kHz, Bengali captions, loudness, full decode');
} finally {
  if (!process.env.SMOKE_KEEP) fs.rmSync(jobDir, { recursive: true, force: true });
  else stage(`Kept artifacts: ${path.relative(root, jobDir)}`);
}
