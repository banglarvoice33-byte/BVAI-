

## Step 2 — Sarvam streaming and TTS observability

Step 2 implementation is present locally and awaits the focused release commit and Render read-back. The authoritative Sarvam catalog verifies these three Bengali Bulbul v4 Flash persona IDs: `arnab_bn_conversation`, `roopa_bn_conversational`, and `bimal_bn_suspense`. The route now defaults to `arnab_bn_conversation` and rejects any unlisted `SARVAM_SPEAKER` value before making a provider request. Evidence is recorded in `docs/SARVAM_TTS_STEP2_RESEARCH.md` with the REST, WebSocket, voice-catalog, and speaker-selection references.

The route uses Sarvam’s documented server-side WebSocket transport rather than inventing an HTTP streaming endpoint. It sends `config`, `text`, and `flush`, waits for the first non-empty audio chunk, returns a `ReadableStream`, and preserves fallback safety for failures before first audio. The fallback order remains Sarvam → Google → Microsoft/Azure → Edge with three retries → optional ElevenLabs. Rate limiting, provider timeouts, and byte validation remain active. Public responses expose only provider and first-byte timing headers; structured logs contain bounded, secret-safe provider outcome and latency fields.

Step 2 verification currently recorded: focused contract tests 3/3 passed; frontend tests 43 files and 178 tests passed; frontend typecheck passed; production build passed with existing warnings only. The root suite remains 180 total, 179 passed, 0 failed, 1 skipped from the preceding release baseline. A real Sarvam audio receipt was not claimed in this sandbox because no Sarvam credential was hydrated, so live provider audio and production first-byte timing remain unverified until deployment has a configured key and an authorized smoke request.
