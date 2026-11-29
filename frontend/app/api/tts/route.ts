import { NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
const execFileAsync = promisify(execFile);
const requests = new Map<string, { count: number; resetAt: number }>();
const AUDIO_MIN_BYTES = 256;
function limited(request: Request): boolean {
  if (requests.size > 1000) requests.clear();
  const ip = (request.headers.get('x-forwarded-for') || 'unknown').split(',')[0].trim();
  const now = Date.now(); const entry = requests.get(ip);
  if (!entry || entry.resetAt <= now) { requests.set(ip, { count: 1, resetAt: now + 60_000 }); return false; }
  entry.count += 1; return entry.count > 6;
}
function env(...names: string[]): string | undefined { return names.map((name) => process.env[name]?.trim()).find(Boolean); }
function assertAudio(value: Buffer, provider: string): Buffer { if (value.length < AUDIO_MIN_BYTES) throw new Error(`${provider}_empty_audio`); return value; }
async function sarvam(text: string): Promise<Buffer> {
  const key = env('SARVAM_API_KEY', 'SARVAM_TTS_API_KEY', 'TTS_SARVAM_1'); if (!key) throw new Error('sarvam_not_configured');
  const response = await fetch('https://api.sarvam.ai/text-to-speech', { method: 'POST', headers: { 'api-subscription-key': key, 'content-type': 'application/json' }, body: JSON.stringify({ text, language_code: env('SARVAM_LANGUAGE_CODE') || 'bn-IN', speaker: env('SARVAM_SPEAKER') || 'roopa_bn_conversational', model: env('SARVAM_MODEL') || 'bulbul:v4-flash', pace: 1, speech_sample_rate: 22050, output_audio_codec: 'mp3' }), signal: AbortSignal.timeout(25_000) });
  if (!response.ok) throw new Error(`sarvam_http_${response.status}`);
  const payload = await response.json().catch(() => null) as { audios?: unknown[] } | null; const audio = payload?.audios?.[0];
  if (typeof audio !== 'string') throw new Error('sarvam_audio_missing'); return assertAudio(Buffer.from(audio, 'base64'), 'sarvam');
}
async function google(text: string): Promise<Buffer> {
  const key = env('GOOGLE_TTS_API_KEY', 'GOOGLE_CLOUD_TTS_API_KEY'); if (!key) throw new Error('google_tts_not_configured');
  const response = await fetch(`https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(key)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ input: { text }, voice: { languageCode: 'bn-BD', name: env('GOOGLE_TTS_VOICE') || 'bn-IN-Wavenet-A' }, audioConfig: { audioEncoding: 'MP3', sampleRateHertz: 22050 } }), signal: AbortSignal.timeout(25_000) });
  if (!response.ok) throw new Error(`google_tts_http_${response.status}`);
  const payload = await response.json().catch(() => null) as { audioContent?: unknown } | null; if (typeof payload?.audioContent !== 'string') throw new Error('google_tts_audio_missing');
  return assertAudio(Buffer.from(payload.audioContent, 'base64'), 'google_tts');
}
async function microsoft(text: string): Promise<Buffer> {
  const key = env('AZURE_SPEECH_KEY', 'MICROSOFT_SPEECH_KEY'); const region = env('AZURE_SPEECH_REGION', 'MICROSOFT_SPEECH_REGION'); if (!key || !region) throw new Error('microsoft_tts_not_configured');
  const voice = env('AZURE_BENGALI_VOICE', 'MICROSOFT_TTS_VOICE') || 'bn-BD-NabanitaNeural';
  const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const response = await fetch(`https://${encodeURIComponent(region)}.tts.speech.microsoft.com/cognitiveservices/v1`, { method: 'POST', headers: { 'Ocp-Apim-Subscription-Key': key, 'Content-Type': 'application/ssml+xml', 'X-Microsoft-OutputFormat': 'audio-24khz-48kbitrate-mono-mp3' }, body: `<speak version="1.0" xml:lang="bn-BD"><voice name="${voice}">${escaped}</voice></speak>`, signal: AbortSignal.timeout(25_000) });
  if (!response.ok) throw new Error(`microsoft_tts_http_${response.status}`); return assertAudio(Buffer.from(await response.arrayBuffer()), 'microsoft_tts');
}
async function edge(text: string): Promise<Buffer> {
  const dir = await mkdtemp(join(tmpdir(), 'bvai-tts-')); const output = join(dir, 'speech.mp3');
  try { await execFileAsync('edge-tts', ['--voice', env('EDGE_TTS_VOICE') || 'bn-BD-NabanitaNeural', '--rate', '+0%', '--pitch', '+0Hz', '-t', text, '--write-media', output], { timeout: 60_000 }); return assertAudio(await readFile(output), 'edge_tts'); }
  finally { await rm(dir, { recursive: true, force: true }).catch(() => undefined); }
}
async function elevenLabs(text: string): Promise<Buffer> {
  const key = env('ELEVENLABS_API_KEY', 'TTS_ELEVENLABS_1'); const voiceId = env('ELEVENLABS_VOICE_ID'); if (!key || !voiceId) throw new Error('elevenlabs_not_configured');
  const response = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${encodeURIComponent(voiceId)}/stream`, { method: 'POST', headers: { 'content-type': 'application/json', 'xi-api-key': key, accept: 'audio/mpeg' }, body: JSON.stringify({ text, model_id: env('ELEVENLABS_MODEL_ID') || 'eleven_multilingual_v2', voice_settings: { stability: 0.5, similarity_boost: 0.75 } }), signal: AbortSignal.timeout(25_000) });
  if (!response.ok || !response.body) throw new Error(`elevenlabs_http_${response.status}`); return assertAudio(Buffer.from(await response.arrayBuffer()), 'elevenlabs');
}
async function withRetries<T>(fn: () => Promise<T>, attempts: number): Promise<T> { let last: unknown; for (let i = 0; i < attempts; i += 1) { try { return await fn(); } catch (error) { last = error; if (i + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, 250 * (i + 1))); } } throw last instanceof Error ? last : new Error('tts_provider_failed'); }
export async function POST(request: Request) {
  if (limited(request)) return NextResponse.json({ error: 'rate_limited' }, { status: 429 });
  const body: unknown = await request.json().catch(() => null); const text = typeof body === 'object' && body !== null && 'text' in body && typeof body.text === 'string' ? body.text.replace(/\s+/g, ' ').trim().slice(0, 3500) : '';
  if (!text) return NextResponse.json({ error: 'text_required' }, { status: 400 });
  const providers: Array<[string, () => Promise<Buffer>]> = [['sarvam', () => sarvam(text)], ['google', () => google(text)], ['microsoft', () => microsoft(text)], ['edge', () => withRetries(() => edge(text), 3)], ['elevenlabs', () => elevenLabs(text)]];
  const failures: string[] = [];
  for (const [provider, synthesize] of providers) { try { const audio = await synthesize(); return new Response(new Uint8Array(audio), { status: 200, headers: { 'content-type': 'audio/mpeg', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', 'x-tts-provider': provider } }); } catch (error) { failures.push(`${provider}:${error instanceof Error ? error.message : 'failed'}`); console.warn(`[tts] ${provider} failed`); } }
  return NextResponse.json({ error: 'tts_unavailable', providers: failures.map((item) => item.split(':', 1)[0]) }, { status: 503, headers: { 'cache-control': 'no-store' } });
}
