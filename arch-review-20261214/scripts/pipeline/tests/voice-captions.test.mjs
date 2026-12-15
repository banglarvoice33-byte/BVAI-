// Offline checks for the caption plumbing: secrets never reach a job row/annotation, and the vault hydrate loads the
// video key even when a (possibly stale) GitHub secret already set GROQ_API_KEY.
import test from 'node:test';
import assert from 'node:assert/strict';
import { scrubSecrets, captionKeysPresent } from '../voice-captions.js';
import { loadVaultEnv } from '../load-vault-env.mjs';

test('scrubSecrets removes Groq/OpenAI keys and bearer tokens and bounds the length', () => {
  const text = 'Groq HTTP 401: Authorization: Bearer abc.def-123 gsk_ABCDEFGH12345678 sk-proj-ABCDEFGH12345678\n  more';
  const out = scrubSecrets(text, 200);
  assert.ok(!/gsk_ABCDEFGH|sk-proj-ABCDEFGH|abc\.def-123/.test(out), out);
  assert.ok(!out.includes('\n'));
  assert.equal(scrubSecrets('x'.repeat(500), 150).length, 150);
  assert.equal(scrubSecrets(undefined), '');
});

test('captionKeysPresent accepts any of the three key variables', () => {
  assert.equal(captionKeysPresent({}), false);
  assert.equal(captionKeysPresent({ GROQ_API_KEY: 'a' }), true);
  assert.equal(captionKeysPresent({ GROQ_API_KEY_VAULT: 'a' }), true);
  assert.equal(captionKeysPresent({ CAPTION_OPENAI_API_KEY: 'a' }), true);
});

function fakeClient(secrets) {
  return () => ({
    from: () => {
      const filters = {};
      const q = { select: () => q, eq: (k, v) => { filters[k] = v; return q; },
        maybeSingle: async () => (secrets[filters.service_name] ? { data: { key_encrypted: `ref:${filters.service_name}` }, error: null } : { data: null, error: null }) };
      return q;
    },
    rpc: async (_name, { p_secret_id }) => ({ data: secrets[p_secret_id.replace('ref:', '')] ?? null, error: null }),
  });
}

test('vault hydrate loads GROQ_API_KEY_VAULT / CAPTION_OPENAI_API_KEY even when GROQ_API_KEY is already set', async () => {
  const saved = { ...process.env };
  try {
    for (const k of ['GROQ_API_KEY_VAULT', 'CAPTION_OPENAI_API_KEY']) delete process.env[k];
    Object.assign(process.env, { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_SERVICE_ROLE_KEY: 'svc-role-test-value', GROQ_API_KEY: 'github-secret-value' });
    const result = await loadVaultEnv(['GROQ_API_KEY'], { makeClient: fakeClient({ GROQ_API_KEY: 'vault-groq-value-123', OPENAI_API_KEY: 'vault-openai-value-123' }) });
    assert.equal(process.env.GROQ_API_KEY, 'github-secret-value', 'explicit env must still win for the plain name');
    assert.equal(process.env.GROQ_API_KEY_VAULT, 'vault-groq-value-123');
    assert.equal(process.env.CAPTION_OPENAI_API_KEY, 'vault-openai-value-123');
    assert.deepEqual(result.loaded.sort(), ['CAPTION_OPENAI_API_KEY', 'GROQ_API_KEY_VAULT']);
  } finally {
    for (const k of Object.keys(process.env)) if (!(k in saved)) delete process.env[k];
    Object.assign(process.env, saved);
  }
});

import { toVtt, validateVtt, lastErrorLine } from '../voice-captions.js';

test('toVtt turns edge-tts 7.x SubRip output into WebVTT that validateVtt accepts (production "Not a WEBVTT caption file")', () => {
  const srt = '﻿1\r\n00:00:00,100 --> 00:00:02,400\r\nআজ দেশের সর্বশেষ সংবাদ\r\n\r\n2\r\n00:00:02,500 --> 00:00:04,000\r\nবিস্তারিত জানতে বাংলার ভয়েস\r\n';
  const vtt = toVtt(srt);
  assert.ok(vtt.startsWith('WEBVTT\n\n'), vtt);
  assert.doesNotMatch(vtt, /,\d{3} -->|^\d+$/m, 'no SRT commas or cue numbers left');
  assert.equal(validateVtt(vtt, 4.2), 2);
});

test('toVtt leaves WebVTT untouched and does not invent a format for unknown input', () => {
  const vtt = 'WEBVTT\n\n00:00:00.100 --> 00:00:01.000\nআজ\n\n';
  assert.equal(toVtt(vtt), vtt);
  assert.throws(() => validateVtt(toVtt('<html>429</html>'), 5), /Not a WEBVTT/);
  assert.throws(() => validateVtt(toVtt(''), 5), /Not a WEBVTT/);
  assert.throws(() => validateVtt(toVtt(undefined), 5), /Not a WEBVTT/);
});

test('toVtt keeps SRT cue text with several lines and rejects out-of-range cue timing after conversion', () => {
  const srt = '1\n00:00:00,000 --> 00:00:01,000\nএক\nদুই\n\n2\n00:00:01,000 --> 00:00:09,000\nতিন\n';
  assert.match(toVtt(srt), /এক\nদুই/);
  assert.throws(() => validateVtt(toVtt(srt), 4), /Invalid or overlapping caption timing/);
});

test('lastErrorLine reports the Python exception, not the traceback header, and scrubs keys', () => {
  const stderr = 'Traceback (most recent call last):\n  File "x.py", line 1, in <module>\nedge_tts.exceptions.NoAudioReceived: No audio was received. Bearer sk-abcdefgh12345678\n';
  const out = lastErrorLine({ stderr: Buffer.from(stderr) }, 120);
  assert.match(out, /^edge_tts\.exceptions\.NoAudioReceived: No audio was received/);
  assert.ok(!out.includes('sk-abcdefgh'));
  assert.equal(lastErrorLine({ message: 'boom' }), 'boom');
  assert.equal(lastErrorLine(null), '');
});

// --- Edge TTS: one request must yield audio AND captions (production 2026-12-10: NoAudioReceived throttling) -------------------
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { synthesizeVoice } from '../voice-captions.js';

const hasFfmpegForEdge = (() => { try { execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' }); return true; } catch { return false; } })();

/** A fake `edge-tts` CLI: fails `failFirst` times with NoAudioReceived, then writes real audio + a SubRip file. */
function fakeEdge(dir, { failFirst = 0, srt = true } = {}) {
  const mp3 = path.join(dir, 'fixture.mp3');
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', 'sine=frequency=220:duration=6', '-ar', '44100', '-b:a', '64k', mp3]);
  const bin = path.join(dir, 'bin'); fs.mkdirSync(bin);
  const script = `#!/bin/sh
out=""; sub=""
while [ $# -gt 0 ]; do case "$1" in --write-media) out="$2"; shift;; --write-subtitles) sub="$2"; shift;; esac; shift; done
n=$(cat "${dir}/calls" 2>/dev/null || echo 0); n=$((n+1)); echo $n > "${dir}/calls"
if [ "$n" -le ${failFirst} ]; then echo "edge_tts.exceptions.NoAudioReceived: No audio was received." >&2; exit 1; fi
cp "${mp3}" "$out"
${srt ? `printf '1\\n00:00:00,100 --> 00:00:02,900\\nআজ দেশের সর্বশেষ সংবাদ\\n\\n2\\n00:00:03,000 --> 00:00:05,700\\nবিস্তারিত জানতে বাংলার ভয়েস\\n' > "$sub"` : ':'}
`;
  fs.writeFileSync(path.join(bin, 'edge-tts'), script, { mode: 0o755 });
  return bin;
}
async function withEdge(options, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-fake-'));
  const saved = { ...process.env };
  try {
    for (const k of Object.keys(process.env)) if (/^(TTS_|GROQ_API_KEY|CAPTION_OPENAI)/.test(k)) delete process.env[k];
    process.env.PATH = `${fakeEdge(dir, options)}:${saved.PATH}`;
    process.env.EDGE_TTS_RETRY_BACKOFF_MS = '1';
    await fn(dir);
  } finally { process.env = saved; fs.rmSync(dir, { recursive: true, force: true }); }
}
const callsOf = (dir) => Number(fs.readFileSync(path.join(dir, 'calls'), 'utf8'));

test('Edge TTS: ONE edge-tts request yields the audio and valid karaoke-ready captions', { skip: !hasFfmpegForEdge }, async () => {
  await withEdge({}, async (dir) => {
    const audio = path.join(dir, 'out', 'voice.mp3'); const sub = path.join(dir, 'out', 'voice.vtt');
    const result = await synthesizeVoice('আজ দেশের সর্বশেষ সংবাদ। বিস্তারিত জানতে বাংলার ভয়েস।', audio, sub);
    assert.deepEqual(result, { method: 'edge-router-subtitles', timed: true });
    assert.equal(callsOf(dir), 1, 'no second Edge request for captions');
    const vtt = fs.readFileSync(sub, 'utf8');
    assert.ok(vtt.startsWith('WEBVTT'));
    assert.equal(validateVtt(vtt, 6), 2);
  });
});

test('Edge TTS: throttled attempts (NoAudioReceived) are retried inside the router and still need only one successful request', { skip: !hasFfmpegForEdge }, async () => {
  await withEdge({ failFirst: 2 }, async (dir) => {
    const audio = path.join(dir, 'out', 'voice.mp3'); const sub = path.join(dir, 'out', 'voice.vtt');
    const result = await synthesizeVoice('আজ দেশের সর্বশেষ সংবাদ।', audio, sub);
    assert.equal(result.method, 'edge-router-subtitles');
    assert.equal(callsOf(dir), 3, '2 throttled attempts + 1 success, no extra caption requests');
  });
});

test('Edge TTS: when the voice sends no subtitles the old guard still refuses to publish uncaptioned video', { skip: !hasFfmpegForEdge }, async () => {
  await withEdge({ srt: false }, async (dir) => {
    const audio = path.join(dir, 'out', 'voice.mp3'); const sub = path.join(dir, 'out', 'voice.vtt');
    // router audio exists but has no timings; the matched-voice fallback (python edge_tts) is unavailable here -> must throw, not publish blind
    process.env.PYTHON = '/nonexistent-python';
    await assert.rejects(synthesizeVoice('আজ দেশের সর্বশেষ সংবাদ।', audio, sub), /Accurate captions unavailable/);
  });
});
