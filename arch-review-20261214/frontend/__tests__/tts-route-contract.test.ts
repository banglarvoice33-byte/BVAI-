import { describe, expect, it, vi } from 'vitest';
import { readFile } from 'node:fs/promises';
import { logProvider, safeReason, sarvamSpeaker } from '../app/api/tts/contract';

describe('TTS Step 2 production contract', () => {
  it('accepts only the three catalog-listed Bengali Bulbul v4 personas', () => {
    const old = process.env.SARVAM_SPEAKER;
    for (const speaker of ['arnab_bn_conversation', 'roopa_bn_conversational', 'bimal_bn_suspense']) {
      process.env.SARVAM_SPEAKER = speaker;
      expect(sarvamSpeaker()).toBe(speaker);
    }
    process.env.SARVAM_SPEAKER = 'roopa';
    expect(() => sarvamSpeaker()).toThrow('sarvam_invalid_bn_v4_speaker');
    if (old === undefined) delete process.env.SARVAM_SPEAKER; else process.env.SARVAM_SPEAKER = old;
  });

  it('emits structured provider timing without secrets', () => {
    const info = vi.spyOn(console, 'info').mockImplementation(() => undefined);
    const secret = 'api-subscription-key=super-secret-token';
    expect(safeReason(new Error(secret))).not.toContain('super-secret-token');
    logProvider('sarvam', 'success', Date.now() - 12, 9);
    const line = String(info.mock.calls[0]?.[0]);
    expect(line).toContain('"provider":"sarvam"');
    expect(line).toContain('"first_byte_ms":9');
    expect(line).not.toContain('super-secret-token');
    info.mockRestore();
  });

  it('uses the documented WebSocket and preserves fallback order', async () => {
    const route = await readFile(new URL('../app/api/tts/route.ts', import.meta.url), 'utf8');
    expect(route).toContain('wss://api.sarvam.ai/text-to-speech/ws');
    expect(route).toContain("https://api.sarvam.ai/text-to-speech'");
    expect(route.indexOf('sarvamRest')).toBeLessThan(route.indexOf("['google'"));
    expect(route.indexOf("['google'")).toBeLessThan(route.indexOf("['microsoft'"));
    expect(route.indexOf("['microsoft'")).toBeLessThan(route.indexOf("['edge'"));
    expect(route.indexOf("['edge'")).toBeLessThan(route.indexOf("['elevenlabs'"));
    expect(route).toContain("'x-tts-first-byte-ms'");
    expect(route).toContain("'x-tts-provider'");
  });
});
