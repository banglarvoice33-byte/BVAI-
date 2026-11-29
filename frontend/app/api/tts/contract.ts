export const SARVAM_V4_BENGALI_SPEAKERS = new Set(['arnab_bn_conversation', 'roopa_bn_conversational', 'bimal_bn_suspense']);

export function safeReason(error: unknown): string {
  const reason = error instanceof Error ? error.message : 'provider_failed';
  return reason.replace(/(key|token|secret|authorization|api[-_]?subscription[-_]?key)[^,; ]*/gi, '$1_redacted').slice(0, 120);
}

export function logProvider(provider: string, outcome: 'success' | 'failure', startedAt: number, firstByteMs: number | null, error?: unknown): void {
  console.info(JSON.stringify({ event: 'tts_provider', provider, outcome, latency_ms: Date.now() - startedAt, first_byte_ms: firstByteMs, reason: error ? safeReason(error) : undefined }));
}

export function sarvamSpeaker(value = process.env.SARVAM_SPEAKER?.trim() || 'arnab_bn_conversation'): string {
  if (!SARVAM_V4_BENGALI_SPEAKERS.has(value)) throw new Error('sarvam_invalid_bn_v4_speaker');
  return value;
}
