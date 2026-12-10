import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';


function getKeys(prefix, count) {
  const keys = [];
  for (let i = 1; i <= count; i++) {
    const v = process.env[`${prefix}_${i}`];
    if (v) keys.push({ index: i, key: v });
  }
  return keys;
}


// Circuit breaker: after TTS_BREAKER_FAILS consecutive failures a provider/key is skipped for TTS_BREAKER_COOLDOWN_SEC, so one
// dead provider cannot burn a 90 s timeout on every chunk of every attempt. State lives for one process (one render run).
const breaker = new Map();
const num = (name, fallback) => { const v = Number(process.env[name]); return Number.isFinite(v) && v >= 0 ? v : fallback; };
const breakerId = (a) => `${a.provider}#${a.index ?? 0}`;
export function resetTtsBreakers() { breaker.clear(); }
function isOpen(a, now = Date.now()) { const st = breaker.get(breakerId(a)); return Boolean(st && st.openUntil > now); }
function recordFailure(a, now = Date.now()) {
  const st = breaker.get(breakerId(a)) || { fails: 0, openUntil: 0 };
  st.fails += 1;
  if (st.fails >= num('TTS_BREAKER_FAILS', 2)) { st.openUntil = now + num('TTS_BREAKER_COOLDOWN_SEC', 600) * 1000; st.fails = 0; }
  breaker.set(breakerId(a), st);
}
const recordSuccess = (a) => breaker.delete(breakerId(a));

// Retry only errors that can clear by themselves (429/5xx/network/timeout); a 400/401/403 goes straight to the next provider.
const TRANSIENT = /\b(429|5\d\d)\b|timeout|timed out|aborted|fetch failed|ECONN|ETIMEDOUT|ENOTFOUND/i;
async function withRetry(fn, text, a) {
  const retries = num('TTS_RETRIES', 1);
  for (let n = 0; ; n += 1) {
    try { return await fn(text, a); }
    catch (e) {
      if (n >= retries || !TRANSIENT.test(String(e?.message))) throw e;
      await new Promise((resolve) => setTimeout(resolve, num('TTS_RETRY_BACKOFF_MS', 400) * (n + 1)));
    }
  }
}


/**
 * Microsoft Edge TTS. One CLI call returns the audio AND sentence timings (`--write-subtitles`), so the caption fallback
 * needs no second synthesis request. Production 2026-12-10: the old flow (router call + two more Edge calls for captions)
 * tripped Microsoft's throttling (`edge_tts.exceptions.NoAudioReceived`) on every render. Returns { audio, subtitles };
 * subtitles may be '' (the voice sent no boundary events) and is never a reason to fail the synthesis.
 */
async function tryEdgeTTS(text) {
  const { execFile } = await import('child_process');
  const { promisify } = await import('util');
  const run = promisify(execFile);
  let lastError;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'edge-tts-'));
    const out = path.join(dir, 'speech.mp3');
    const sub = path.join(dir, 'speech.srt');
    try {
      await run('edge-tts', ['--voice', process.env.EDGE_TTS_VOICE || 'bn-BD-NabanitaNeural', '--rate', '+0%', '--pitch', '+0Hz', '-t', text, '--write-media', out, '--write-subtitles', sub], { timeout: 60000 });
      const audio = fs.readFileSync(out);
      if (audio.length < 256) throw new Error('Edge TTS empty audio');
      return { audio, subtitles: fs.existsSync(sub) ? fs.readFileSync(sub, 'utf8') : '' };
    } catch (error) {
      lastError = error;
      // Throttling clears in seconds, not milliseconds: the old 250 ms pause just burned the three attempts.
      if (attempt < 3) await new Promise((resolve) => setTimeout(resolve, num('EDGE_TTS_RETRY_BACKOFF_MS', 1500) * attempt));
    } finally { fs.rmSync(dir, { recursive: true, force: true }); }
  }
  throw lastError || new Error('Edge TTS failed');
}

async function trySarvamSingle(text, keyObj) {
  const res = await fetch('https://api.sarvam.ai/text-to-speech', {
    method: 'POST',
    headers: { 'api-subscription-key': keyObj.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language_code: 'bn-IN', speaker: process.env.SARVAM_SPEAKER || 'roopa_bn_conversational', pace: 1.0, speech_sample_rate: 22050, model: 'bulbul:v4-flash', output_audio_codec: 'mp3' }),
    signal: AbortSignal.timeout(90000)
  });
  if (!res.ok) { const eb = await res.text().catch(()=> ''); throw new Error(`Sarvam ${res.status} ${eb.slice(0,300)}`); }
  const data = await res.json();
  const b64 = data?.audios?.[0];
  if (!b64) throw new Error('Sarvam no audio');
  return Buffer.from(b64, 'base64');
}


export function splitText(text, limit = 450) {
  const chunks = []; let current = '';
  for (const word of String(text).trim().split(/\s+/)) {
    if (word.length > limit) throw new Error('Unbroken token exceeds TTS chunk limit');
    if (current && (current.length + 1 + word.length > limit)) { chunks.push(current); current = ''; }
    current += (current ? ' ' : '') + word;
  }
  if (current) chunks.push(current);
  return chunks;
}


async function chunkedAudio(text, one, keyObj, tag) {
  const chunks = splitText(text);
  if (chunks.length === 1) return one(chunks[0], keyObj);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `${tag}-`));
  try {
    const files = [];
    for (let i = 0; i < chunks.length; i++) {
      const f = path.join(tmpDir, `c${i}.mp3`);
      fs.writeFileSync(f, await one(chunks[i], keyObj)); files.push(f);
    }
    const list = path.join(tmpDir, 'list.txt');
    fs.writeFileSync(list, files.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'));
    const out = path.join(tmpDir, 'joined.mp3');
    execFileSync('ffmpeg', ['-y','-v','error','-f','concat','-safe','0','-i',list,'-c:a','libmp3lame','-q:a','3',out], { timeout: 120000 });
    return fs.readFileSync(out);
  } finally { fs.rmSync(tmpDir, { recursive: true, force: true }); }
}

const trySarvam = (text, keyObj) => chunkedAudio(text, trySarvamSingle, keyObj, 'sarvam');

// Google Cloud Text-to-Speech REST (texttospeech.googleapis.com/v1/text:synthesize). Bengali exists only as bn-IN
// (voices bn-IN-Standard/Wavenet/Chirp3-HD); there is no bn-BD. Needs an API key in TTS_GOOGLE_1.
async function tryGoogleSingle(text, keyObj) {
  const res = await fetch('https://texttospeech.googleapis.com/v1/text:synthesize', {
    method: 'POST',
    headers: { 'X-Goog-Api-Key': keyObj.key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ input: { text }, voice: { languageCode: 'bn-IN', name: process.env.GOOGLE_TTS_VOICE || 'bn-IN-Wavenet-B' }, audioConfig: { audioEncoding: 'MP3' } }),
    signal: AbortSignal.timeout(60000),
  });
  if (!res.ok) { const eb = await res.text().catch(() => ''); throw new Error(`Google TTS ${res.status} ${eb.slice(0, 200)}`); }
  const data = await res.json();
  if (!data?.audioContent) throw new Error('Google TTS no audio');
  const buf = Buffer.from(data.audioContent, 'base64');
  if (buf.length < 256) throw new Error('Google TTS empty audio');
  return buf;
}
const tryGoogle = (text, keyObj) => chunkedAudio(text, tryGoogleSingle, keyObj, 'google');

async function trySonexLabs(text, keyObj) {
  const res = await fetch('https://api.sonexlabs.com/v1/text-to-speech', {
    signal: AbortSignal.timeout(90000),
    method: 'POST',
    headers: { Authorization: `Bearer ${keyObj.key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language: 'bn', voice: 'default' })
  });
  if (!res.ok) throw new Error(`SonexLabs ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1000) throw new Error('SonexLabs empty');
  return buf;
}

async function tryCartesia(text, keyObj) {
  const voiceId = process.env.CARTESIA_VOICE_ID;
  if (!voiceId) throw new Error('CARTESIA_VOICE_ID missing');
  const res = await fetch('https://api.cartesia.ai/tts/bytes', {
    signal: AbortSignal.timeout(90000),
    method: 'POST',
    headers: { 'X-API-Key': keyObj.key, 'Cartesia-Version': '2024-06-10', 'Content-Type': 'application/json' },
    body: JSON.stringify({ model_id: 'sonic-3', transcript: text, voice: { mode: 'id', id: voiceId }, output_format: { container: 'mp3', encoding: 'mp3', sample_rate: 44100 }, language: 'bn' })
  });
  if (!res.ok) throw new Error(`Cartesia ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1000) throw new Error('Cartesia empty');
  return buf;
}

async function tryElevenLabs(text, keyObj) {
  const voiceId = process.env.ELEVENLABS_VOICE_ID;
  if (!voiceId) throw new Error('ELEVENLABS_VOICE_ID missing');
  const modelId = process.env.ELEVENLABS_MODEL_ID || 'eleven_multilingual_v2';
  const outputFormat = process.env.ELEVENLABS_OUTPUT_FORMAT || 'mp3_44100_128';
  const endpoint = new URL(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}`);
  endpoint.searchParams.set('output_format', outputFormat);
  const res = await fetch(endpoint, {
    signal: AbortSignal.timeout(90000),
    method: 'POST',
    headers: { 'xi-api-key': keyObj.key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
    body: JSON.stringify({ text, model_id: modelId, voice_settings: { stability: 0.5, similarity_boost: 0.75 } })
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1000) throw new Error('ElevenLabs empty');
  return buf;
}

export async function synthesizeVoiceRouted(text, opts = {}) {
  const attempts = [
    ...getKeys('TTS_SARVAM', 3).map(k => ({ provider: 'sarvam', ...k, fn: trySarvam })),
    ...getKeys('TTS_ELEVENLABS', 5).map(k => ({ provider: 'elevenLabs', ...k, fn: tryElevenLabs })),
    ...getKeys('TTS_SONEXLABS', 3).map(k => ({ provider: 'sonexLabs', ...k, fn: trySonexLabs })),
    ...getKeys('TTS_CARTESIA', 2).map(k => ({ provider: 'cartesia', ...k, fn: tryCartesia })),
    { provider: 'edgeTTS', fn: tryEdgeTTS },
    ...getKeys('TTS_GOOGLE', 2).map(k => ({ provider: 'google', ...k, fn: tryGoogle })),
  ];
  let lastErr = null; let skipped = 0;
  for (const a of attempts) {
    if (isOpen(a)) { skipped += 1; console.warn(`[tts-router] ${breakerId(a)} skipped: circuit open`); continue; }
    try {
      let buf; let subtitles = '';
      if (a.provider === 'edgeTTS') ({ audio: buf, subtitles } = await a.fn(text, a)); // edge-tts already retries 3x itself
      else buf = await withRetry(a.fn, text, a);
      recordSuccess(a);
      if (opts.outFile) {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tts-normalize-'));
        try {
          const raw = path.join(dir, 'raw'); fs.writeFileSync(raw, buf);
          execFileSync('ffmpeg', ['-y','-v','error','-i',raw,'-vn','-c:a','libmp3lame','-ar','44100','-b:a','128k',opts.outFile], { timeout: 120000 });
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
      }
      return { audio: opts.outFile ? fs.readFileSync(opts.outFile) : buf, provider: a.provider, keyIndex: a.index, chars: text.length, ...(subtitles ? { subtitles } : {}) };
    } catch (e) {
      recordFailure(a);
      console.warn(`[tts-router] ${breakerId(a)} failed: ${e.message}`);
      lastErr = e;
    }
  }
  throw lastErr || new Error(skipped ? 'All TTS providers unavailable (circuit open)' : 'No TTS provider available');
}
