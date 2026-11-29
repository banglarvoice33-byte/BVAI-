

### Step 2 production read-back

- Release commit: `6de9308a2a26c09cc0ecd62c8e1b647e8c528de6` (`feat(tts): step2 add Sarvam streaming and observability`)
- Render deployment: `dep-dc66j8rbc2fs73bjn7mg`
- Render read-back: `live`, finished `2026-11-29T18:06:55.086541Z`; deployment commit matches the release commit.
- Live health read-back: `GET https://bvai-70v0.onrender.com/api/health` returned HTTP 200 with body `ok` at `2026-11-29T18:07:45Z`.
- Render service read-back still reports `healthCheckPath: ""`; the source `render.yaml` correction is deployed, but the existing service-level health path remains unverified and is not silently claimed as fixed.
- No live Sarvam audio receipt or first-byte measurement is claimed in this audit because the sandbox had no hydrated Sarvam key. The deployed code path and fallback behavior are verified by source, typecheck, build, and focused tests; provider-runtime audio requires a configured production credential and authorized smoke request.


## Runbook Step 1 re-verification — 2026-11-29T18:39Z

The official Sarvam documentation verifies ₹100 of non-expiring signup credits for each verified user, universal across supported APIs. Bulbul v4 Flash is charged per character; exhausted credits return HTTP 402 `insufficient_quota_error` and do not auto-upgrade to paid usage. The detailed evidence is in `docs/STEP1_SARVAM_VERIFICATION_2026-11-30.md`.

The mandated live Bengali TTS smoke call exposed a routing defect rather than provider success: `POST https://bvai-70v0.onrender.com/api/tts` returned HTTP 200 `text/plain` with a three-byte `ok` body, no TTS provider header, and no audio. Repository inspection confirms the Render Docker image starts the pipeline health listener, not `next start`; therefore this URL is not the deployed Next.js TTS endpoint. The sandbox also had no hydrated Sarvam key, so no authenticated Sarvam request was attempted with a fabricated credential. Sarvam key validity and actual audio bytes remain unverified. Step 1 is blocked, not completed; Sarvam ordering must not be changed until a real frontend/API deployment URL and authorized key are available.
