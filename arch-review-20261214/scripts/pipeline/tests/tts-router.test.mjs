import { test } from 'node:test';
import assert from 'node:assert/strict';

const originalFetch = globalThis.fetch;
const originalEnv = { ...process.env };

test('ElevenLabs router puts output_format in the query string', async () => {
  process.env.TTS_ELEVENLABS_1 = 'test-key';
  process.env.ELEVENLABS_VOICE_ID = 'voice/test';
  process.env.ELEVENLABS_MODEL_ID = 'eleven_multilingual_v2';
  process.env.ELEVENLABS_OUTPUT_FORMAT = 'mp3_44100_128';
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url: String(url), options };
    return {
      ok: true,
      status: 200,
      async arrayBuffer() { return Buffer.from('audio').buffer; },
    };
  };
  const { synthesizeVoiceRouted } = await import(`../tts-router.js?test=${Date.now()}`);
  const result = await synthesizeVoiceRouted('বাংলা পরীক্ষামূলক বর্ণনা');
  assert.equal(result.provider, 'elevenLabs');
  assert.match(request.url, /output_format=mp3_44100_128/);
  assert.match(request.url, /voice%2Ftest/);
  assert.equal(JSON.parse(request.options.body).model_id, 'eleven_multilingual_v2');
  assert.equal(request.options.headers['xi-api-key'], 'test-key');
});

test('fallback order is Sarvam, then Microsoft Edge TTS, then Google; failing Sarvam trips the circuit breaker', async () => {
  for (const k of Object.keys(process.env)) if (/^TTS_|^GOOGLE_TTS|^TTS_BREAKER/.test(k)) delete process.env[k];
  process.env.TTS_SARVAM_1 = 'sarvam-key';
  process.env.TTS_GOOGLE_1 = 'google-key';
  process.env.TTS_BREAKER_FAILS = '2';
  process.env.TTS_RETRY_BACKOFF_MS = '1';
  process.env.PATH = '/nonexistent'; // edge-tts cannot start: stands in for a failed Microsoft endpoint
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('sarvam.ai')) return { ok: false, status: 503, async text() { return 'down'; } };
    return { ok: true, status: 200, async json() { return { audioContent: Buffer.alloc(512, 1).toString('base64') }; } };
  };
  const { synthesizeVoiceRouted, resetTtsBreakers } = await import(`../tts-router.js?order=${Date.now()}`);
  resetTtsBreakers();
  const first = await synthesizeVoiceRouted('বাংলা পরীক্ষা');
  assert.equal(first.provider, 'google');
  assert.match(calls[0], /api\.sarvam\.ai/);
  assert.match(calls.at(-1), /texttospeech\.googleapis\.com\/v1\/text:synthesize/);
  const sarvamAfterFirst = calls.filter((u) => u.includes('sarvam.ai')).length;
  assert.equal(sarvamAfterFirst, 2, 'one try plus one retry on a 503');
  await synthesizeVoiceRouted('বাংলা পরীক্ষা'); // second failure opens the breaker
  const sarvamAfterSecond = calls.filter((u) => u.includes('sarvam.ai')).length;
  assert.equal(sarvamAfterSecond, 4);
  await synthesizeVoiceRouted('বাংলা পরীক্ষা');
  assert.equal(calls.filter((u) => u.includes('sarvam.ai')).length, 4, 'Sarvam is skipped while its circuit is open');
});

test('a 4xx key error is not retried and all-providers-down raises an error', async () => {
  for (const k of Object.keys(process.env)) if (/^TTS_|^GOOGLE_TTS|^TTS_BREAKER/.test(k)) delete process.env[k];
  process.env.TTS_SARVAM_1 = 'bad-key';
  process.env.TTS_RETRY_BACKOFF_MS = '1';
  process.env.PATH = '/nonexistent';
  let sarvamCalls = 0;
  globalThis.fetch = async () => { sarvamCalls += 1; return { ok: false, status: 403, async text() { return 'forbidden'; } }; };
  const { synthesizeVoiceRouted, resetTtsBreakers } = await import(`../tts-router.js?fail=${Date.now()}`);
  resetTtsBreakers();
  await assert.rejects(() => synthesizeVoiceRouted('বাংলা পরীক্ষা'));
  assert.equal(sarvamCalls, 1);
});

test.after(() => {
  globalThis.fetch = originalFetch;
  for (const key of Object.keys(process.env)) {
    if (!(key in originalEnv)) delete process.env[key];
  }
  Object.assign(process.env, originalEnv);
});
