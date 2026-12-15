import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { stretchFactor, scaleVtt, applyTempo } from '../audio-fit.mjs';
import { validateVtt, audioDuration } from '../voice-captions.js';
import { makeVoice, LIMITS } from '../generate-video.js';
import { runContinuity } from '../continuity.mjs';

const WINDOW = { min: LIMITS.minAudio, max: LIMITS.maxAudio };

test('stretchFactor fits near-misses within ±10 % and refuses the rest', () => {
  assert.equal(stretchFactor(41, WINDOW), null); // already inside the window
  const slow = stretchFactor(35.6, WINDOW); // 2026-12-06 rejects: 35.6 s
  assert.ok(slow >= 0.9 && slow < 0.91, `35.6 s -> ${slow}`);
  const fast = stretchFactor(46.0, WINDOW); // 2026-12-06 reject: narration_too_long (46.0 s)
  assert.ok(fast > 1.06 && fast < 1.08, `46.0 s -> ${fast}`);
  assert.equal(stretchFactor(32.9, WINDOW), null); // would need ×0.83: too far, still rejected
  assert.equal(stretchFactor(48.5, WINDOW), null);
  assert.equal(stretchFactor(Number.NaN, WINDOW), null);
  assert.equal(stretchFactor(35.6, { ...WINDOW, maxStretch: 0.05 }), null); // operator can tighten the bound
  for (const seconds of [35.6, 36.8, 37.9, 38.5, 44.0, 46.0, 47.0]) {
    const factor = stretchFactor(seconds, WINDOW);
    if (factor) { const after = seconds / factor; assert.ok(after >= WINDOW.min && after <= WINDOW.max, `${seconds} -> ${after}`); }
  }
});

test('scaleVtt rescales every cue and stays valid for the new duration', () => {
  const vtt = 'WEBVTT\n\n00:00:00.100 --> 00:00:00.400\nএক\n\n00:00:10.000 --> 00:00:12.500\nদুই\n\n00:00:40.000 --> 00:00:46.000\nতিন\n\n';
  const out = scaleVtt(vtt, 46 / 43);
  assert.match(out, /00:00:00\.093 --> 00:00:00\.374/);
  assert.match(out, /00:00:37\.391 --> 00:00:43\.000/);
  assert.equal(validateVtt(out, 43), 3);
  assert.throws(() => scaleVtt(vtt, 0), /tempo/);
});

test('applyTempo stretches real audio and its captions together, and leaves both untouched when ffmpeg fails', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bvai-fit-'));
  try {
    const audio = path.join(dir, 'voice.mp3'); const sub = path.join(dir, 'voice.vtt');
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=300:duration=10', audio]);
    const vtt = 'WEBVTT\n\n00:00:01.000 --> 00:00:09.000\nপরীক্ষা\n\n';
    fs.writeFileSync(sub, vtt);
    assert.throws(() => applyTempo(audio, sub, 0.9, () => { throw new Error('ffmpeg boom'); }), /boom/);
    assert.equal(fs.readFileSync(sub, 'utf8'), vtt);
    assert.ok(Math.abs(audioDuration(audio) - 10) < 0.2);
    applyTempo(audio, sub, 0.9);
    const seconds = audioDuration(audio);
    assert.ok(Math.abs(seconds - 10 / 0.9) < 0.25, `stretched to ${seconds}`);
    assert.match(fs.readFileSync(sub, 'utf8'), /00:00:01\.111 --> 00:00:10\.000/);
    assert.equal(validateVtt(fs.readFileSync(sub, 'utf8'), seconds), 1);
    assert.ok(!fs.existsSync(`${audio}.tempo.mp3`));
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// Fake TTS: writes a real tone whose length depends on the text, plus a matching VTT.
function fakeTts(secondsFor, calls) {
  return async (text, audioPath, subPath) => {
    const seconds = secondsFor(text); calls.push(text);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `sine=frequency=250:duration=${seconds}`, audioPath]);
    fs.writeFileSync(subPath, `WEBVTT\n\n00:00:00.100 --> ${new Date((seconds - 0.2) * 1000).toISOString().slice(11, 23)}\nপরীক্ষা\n\n`);
    return { method: 'groq-whisper' };
  };
}
const noBeat = async () => {};

test('2026-12-06 23:00 case: 32.4 s vs 46.0 s candidates -> two TTS calls, the long take is tempo-fitted into the window', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bvai-voice-'));
  const A = 'ক'.repeat(426); const B = 'ক'.repeat(566);
  const calls = [];
  try {
    const voice = await makeVoice({ id: 'a' }, dir, noBeat, fakeTts((t) => (t.length > 500 ? 46.0 : 32.4), calls), undefined, {
      generateScript: async (_a, { targetChars }) => (targetChars >= 560
        ? { script: B, sentences: [B], usedAll: false, chars: B.length }
        : { script: A, sentences: [A], usedAll: false, chars: A.length }),
    });
    assert.equal(calls.length, 2, 'identical text is never synthesised twice');
    assert.ok(voice.seconds >= LIMITS.minAudio && voice.seconds <= LIMITS.maxAudio, `final ${voice.seconds}`);
    assert.ok(voice.tempo_factor > 1.05 && voice.tempo_factor < 1.09);
    assert.equal(validateVtt(fs.readFileSync(voice.subPath, 'utf8'), voice.seconds), 1);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('short but complete articles are rescued by a slow-down; hopeless ones are still skipped', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bvai-voice-'));
  const text = 'খ'.repeat(300);
  const gen = async () => ({ script: text, sentences: [text], usedAll: true, chars: text.length });
  try {
    const ok = await makeVoice({ id: 'a' }, dir, noBeat, fakeTts(() => 36.8, []), undefined, { generateScript: gen });
    assert.ok(ok.seconds >= LIMITS.minAudio && ok.seconds <= LIMITS.maxAudio && ok.tempo_factor < 1);
    await assert.rejects(makeVoice({ id: 'a' }, dir, noBeat, fakeTts(() => 30, []), undefined, { generateScript: gen }), /article_too_short_for_video \(30\.\d s/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('a repeated article is released (failed) before the run stops, so no claim is left to expire', async () => {
  const failed = [];
  const claims = [{ article_id: 'A', job_id: 'j1' }, { article_id: 'A', job_id: 'j2' }];
  await assert.rejects(runContinuity({
    claim: async () => claims.shift() || null,
    render: async () => { const e = new Error('narration_too_long (46.0 s)'); throw e; },
    fail: async (job) => { failed.push(job.job_id); },
  }), /same failed article/);
  assert.deepEqual(failed, ['j1', 'j2']);
});

import { planTempo, voiceTempoFromEnv, DEFAULT_VOICE_TEMPO } from '../audio-fit.mjs';
import { voiceChain, measureAudio, loudnormFilter, LOUDNESS_TARGET } from '../audio-qc.mjs';

test('planTempo: window fit wins; inside the window the voice is nudged ~4 % faster but never below the window floor', () => {
  const o = { ...WINDOW, preferred: 1.04 };
  assert.ok(Math.abs(planTempo(46.0, o) - stretchFactor(46.0, WINDOW)) < 1e-12, 'too long -> unchanged window fit');
  assert.ok(planTempo(36.8, o) < 1, 'too short is still slowed, never sped up');
  assert.equal(planTempo(41.8, o), 1.04); // 41.8 / 1.04 = 40.2 s, inside the window
  const edge = planTempo(39.5, o); // only a partial nudge is possible
  assert.ok(edge > 1 && edge < 1.02, `39.5 s -> ×${edge}`);
  assert.equal(planTempo(38.9, o), null, 'no room above the floor: leave untouched');
  assert.equal(planTempo(41.8, { ...WINDOW, preferred: 1 }), null, 'preferred 1.00 disables the nudge');
  assert.equal(planTempo(30, o), null); assert.equal(planTempo(Number.NaN, o), null); assert.equal(planTempo(60, o), null);
  for (let s = 38.8; s <= 43.8; s += 0.1) {
    const f = planTempo(s, o); if (f) { assert.ok(f <= 1.04 + 1e-9); assert.ok(s / f >= LIMITS.minAudio, `${s} -> ${s / f}`); }
  }
});

test('voiceTempoFromEnv is bounded and tolerant of junk', () => {
  assert.equal(voiceTempoFromEnv({}), DEFAULT_VOICE_TEMPO);
  assert.equal(voiceTempoFromEnv({ VIDEO_VOICE_TEMPO: '1.06' }), 1.06);
  assert.equal(voiceTempoFromEnv({ VIDEO_VOICE_TEMPO: '2' }), 1.08);
  assert.equal(voiceTempoFromEnv({ VIDEO_VOICE_TEMPO: '0.5' }), 1);
  assert.equal(voiceTempoFromEnv({ VIDEO_VOICE_TEMPO: 'fast' }), DEFAULT_VOICE_TEMPO);
  assert.equal(voiceTempoFromEnv({ VIDEO_VOICE_TEMPO: '' }), DEFAULT_VOICE_TEMPO);
});

test('makeVoice speeds an in-window take up by ~4 % (captions follow) and VIDEO_VOICE_TEMPO=1 leaves it alone', async () => {
  const text = 'গ'.repeat(480);
  const gen = async () => ({ script: text, sentences: [text], usedAll: false, chars: text.length });
  for (const [tempo, expectFactor] of [[1.04, true], [1, false]]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bvai-voice-'));
    try {
      const voice = await makeVoice({ id: 'a' }, dir, noBeat, fakeTts(() => 42.0, []), undefined, { generateScript: gen, voiceTempo: tempo });
      if (expectFactor) {
        assert.ok(Math.abs(voice.tempo_factor - 1.04) < 1e-9);
        assert.ok(Math.abs(voice.seconds - 42.0 / 1.04) < 0.3, `sped-up take is ${voice.seconds}`);
        assert.equal(validateVtt(fs.readFileSync(voice.subPath, 'utf8'), voice.seconds), 1);
      } else assert.equal(voice.tempo_factor, undefined);
      assert.ok(voice.seconds >= LIMITS.minAudio && voice.seconds <= LIMITS.maxAudio);
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
});

test('voice polish chain: valid ffmpeg graph, can be switched off, and loudnorm still lands on -14 LUFS / <= -1.5 dBTP', () => {
  assert.equal(voiceChain({ VIDEO_VOICE_POLISH: 'off' }), null);
  assert.equal(voiceChain({ VIDEO_VOICE_POLISH: '0' }), null);
  const chain = voiceChain({});
  assert.match(chain, /highpass=f=75.*acompressor.*alimiter/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bvai-polish-'));
  try {
    const raw = path.join(dir, 'speechlike.wav'); const polished = path.join(dir, 'polished.wav'); const shipped = path.join(dir, 'shipped.wav');
    // Speech-like test signal: pink noise shaped to the voice band and gated at syllable rate, with loud and quiet passages.
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'anoisesrc=d=12:c=pink:a=0.35:r=48000,bandpass=f=1400:w=2.5,tremolo=f=4.5:d=0.95,volume=if(lt(mod(t\\,6)\\,3)\\,1\\,0.35):eval=frame', '-ac', '2', raw]);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', raw, '-af', chain, '-ar', '48000', polished]);
    const measured = measureAudio(polished);
    execFileSync('ffmpeg', ['-y', '-v', 'error', '-i', polished, '-af', loudnormFilter(measured), '-ar', '48000', shipped]);
    const out = measureAudio(shipped);
    assert.ok(Math.abs(Number(out.input_i) - LOUDNESS_TARGET.I) <= 1.0, `integrated ${out.input_i} LUFS`);
    assert.ok(Number(out.input_tp) <= -1.2, `true peak ${out.input_tp} dBTP`);
    // The compressor narrows the loudness range of a signal that swings between loud and quiet passages.
    const before = measureAudio(raw);
    assert.ok(Number(measured.input_lra) <= Number(before.input_lra) + 0.5, `LRA ${before.input_lra} -> ${measured.input_lra}`);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
