

## Runbook Step 0 — Render startup repair and live TTS verification

Step 0 was implemented in commit `95d1ac985d98a72abe3dd685c5a5524668b0c7dd` and deployed as Render deployment `dep-dc6779jbc2fs73bkgitg`, which reached `live` at `2026-11-29T18:52:24.351476Z`. The Docker image now builds the Next.js frontend, and `scripts/pipeline/render-loop.sh` starts `next start` on `0.0.0.0:$PORT` while retaining the existing pipeline loop. `render.yaml` declares the combined Docker command explicitly.

The post-deployment live smoke request at `2026-11-29T18:53:35Z` was a real Bengali request to `POST https://bvai-70v0.onrender.com/api/tts`. It returned HTTP 200, `Content-Type: audio/mpeg`, `17,280` downloaded bytes, `x-tts-provider: edge`, and `x-tts-first-byte-ms: 3702`. The previous three-byte `ok` response is no longer returned.

The corresponding Render application logs at `2026-11-29T18:53:30Z` recorded Sarvam failure `sarvam_ws_error`, Google failure `google_tts_not_configured`, Microsoft failure `microsoft_tts_not_configured`, and Edge success with `3702 ms` latency. No provider key was logged. Current sandbox and saved-secret checks found no Sarvam, Google, Azure, or YouTube credential reference; therefore Sarvam, Google, Microsoft, and YouTube credential validity remain unproven and no secret was invented.
