# Sarvam TTS Step 2 research and implementation decision

Sarvam’s authoritative REST reference confirms that `/text-to-speech` returns base64 audio in JSON, not an HTTP audio stream. The authoritative streaming reference documents a WebSocket at `wss://api.sarvam.ai/text-to-speech/ws`; it requires a `config` message, accepts `text` and `flush`, and emits base64 audio messages followed by an optional `final` event. The implementation therefore does not invent a REST `/text-to-speech/stream` endpoint.

The full official Bulbul v4 Flash catalog lists exactly three Bengali voices: `arnab_bn_conversation`, `roopa_bn_conversational`, and `bimal_bn_suspense`. The previous `roopa_bn_conversational` value was in fact a valid catalog ID, but the repository did not previously prove that. The default is now the neutral conversation persona `arnab_bn_conversation`; the other two IDs remain accepted as explicit, validated rotation choices. Any other configured Bengali v4 speaker fails closed before a provider call.

The production route now opens Sarvam’s WebSocket server-side using the subscription-key subprotocol, sends the documented Bengali v4 configuration and text/flush messages, waits for the first non-empty audio chunk before returning the response, and then exposes the remaining chunks through a Web `ReadableStream`. Waiting for the first chunk preserves fallback safety: handshake, protocol, timeout, invalid-speaker, and no-audio failures can still proceed to Google, Microsoft/Azure, Edge, and optional ElevenLabs in the existing order. Once Sarvam has produced the first chunk, a mid-stream network failure cannot be transparently retried without risking duplicate or truncated audio, so the stream closes rather than falsely claiming a fallback succeeded.

Provider telemetry records provider, success/failure, total latency, and first-byte latency. Failure reasons are bounded and redacted for key/token/authorization-like material. No provider key, bearer value, request body, receipt, or audio payload is logged. The public response includes `x-tts-provider` and `x-tts-first-byte-ms`; the existing rate limit, timeout, and minimum-byte checks remain in force for buffered providers and the first streamed chunk.

## Sources

[1]: https://docs.sarvam.ai/api-reference/text-to-speech/convert "Sarvam text-to-speech REST API"
[2]: https://docs.sarvam.ai/api-reference/text-to-speech/stream "Sarvam text-to-speech WebSocket streaming API"
[3]: https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices.md "Sarvam Bulbul v4 Flash voice catalog"
[4]: https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/how-to/change-the-speaker-voice "Sarvam speaker selection and Bengali language recommendations"
