# BVAI production audit and release evidence — 2026-11-29

## Release

- Repository: `banglarvoice33-byte/BVAI-`
- Branch: `main`
- Release commit: `f1184a3c414e711a2abbefc26153d817de53d85b`
- Render service: `BVAI-` (`srv-dc40qonf3r2c739v2fv0`)
- Render deployment: `dep-dc662o29lscs7383ugqg` (trigger: `new_commit`; read-back at 17:31:32Z: `update_in_progress`)
- Live URL: `https://bvai-70v0.onrender.com`

## Implemented production changes

- Added Supabase `/auth/callback` with code exchange, safe relative `next` redirects, and fail-closed error redirects.
- Added `/signup` with confirmation redirect and password policy, `/forgot-password` with generic anti-enumeration messaging, magic-link login, and visible header login navigation.
- Replaced `/api/tts` with server-side cascade: Sarvam (`bulbul:v4-flash`, `roopa_bn_conversational`) → Google Cloud TTS → Microsoft/Azure Speech → Edge TTS (three bounded retries) → optional ElevenLabs. Provider keys never enter client code; responses are byte-validated, time-bounded, and rate-limited.
- Fixed pipeline Edge TTS to return an audio `Buffer`, use a temporary directory, clean up artifacts, and retry three times. Existing Sarvam configuration remains v4-flash/roopa and existing provider behavior remains in the router.
- Added deterministic Learning Hub keyword fallback when embedding or hybrid RPC returns no usable rows; source grounding and authenticated quota behavior remain enforced.
- Removed the fake `YOUR-CHANNEL` stream URL. `/api/public/channels.json` now returns an explicit 503 unavailable response when no valid configured stream exists.
- Corrected `render.yaml` schema/indentation and declared root health path `/`; the current Render service API still reports its live health-check setting as empty, which requires Render-side service configuration/Blueprint sync rather than source-only proof.
- Updated the stale Sarvam test expectation from `bulbul:v3` to `bulbul:v4-flash`.

## Verification results

| Check | Baseline | Current | Result |
|---|---:|---:|---|
| Frontend Vitest | 42 files / 175 passed / 0 failed | 42 files / 175 passed / 0 failed | PASS; exact count preserved |
| Root pipeline tests | 180 total / 178 passed / 1 failed / 1 skipped | 180 total / 179 passed / 0 failed / 1 skipped | PASS; only baseline failure was stale Sarvam v3 assertion |
| Frontend typecheck | not recorded in baseline | exit 0 | PASS |
| Frontend production build | not recorded in baseline | exit 0 | PASS; warnings-only existing lint and sitemap fetch warnings |
| Import graph check | not recorded in baseline | 16 graphs pass | PASS |
| Publish-gate parity | not recorded in baseline | exit 0 | PASS |
| Live Render root health | prior deployment live | HTTP 200, body `ok` before new rollout | PASS for prior live version; post-rollout read-back pending deployment completion |

The local render smoke test was not counted as a product failure: the sandbox lacks `rsvg-convert` (`ENOENT`), while the production Dockerfile installs `librsvg2-bin`. This should still be rerun inside the built image as a release follow-up.

## Security and operational evidence

- Auth callback rejects missing/invalid codes and only accepts same-origin relative redirect paths.
- Password-reset success text is generic regardless of whether an account exists.
- YouTube OAuth existing state validation, channel identity verification, and Vault storage were retained; no tokens are logged. A live OAuth success cannot be claimed without an actual authorized callback and provider receipt.
- Scheduled social publishing is intentionally not claimed as successful. No provider receipt, persisted reconciliation read-back, and eligible production job evidence were available in this audit window. Existing pipeline tests verify fail-closed/reconciliation behavior, not a real publication.
- TTS provider readiness is configuration-dependent. No secret values were printed or inferred; a provider is “ready” only after a real audio response is observed in production.
- Supabase advisor findings remain classified for follow-up; no destructive production DDL was applied without confirmed ownership/policy evidence.

## Remaining release blockers / follow-up

1. Wait for deployment `dep-dc662o29lscs7383ugqg` to finish and read back `live` plus the deployed commit.
2. Configure the Render service health-check path to `/` in the live service/Blueprint, then read it back; the source manifest alone does not change the existing service setting.
3. If publication proof is required, run one authorized pilot with real provider credentials and record provider receipt IDs, persisted reconciliation rows, and provider read-back IDs. Until then, publication remains unverified by design.

## Follow-up operational hardening — 2026-11-29T17:50Z

- Follow-up commit: `27b7b3b77b14800def223e9cf8bf97ad97269a49`
- Render deployment: `dep-dc66ba6tlv9c73a290vg`
- Render read-back: `live`, finished `17:49:58Z`
- Live health read-back after rollout: `HTTP 200`, body `ok`
- Vault loader now reports missing secrets as `missing required/configured` versus `missing optional rotation slots`; it does not treat absent redundant key slots as a provider outage.
- TikTok paths now return explicit `unsupported_platform` until a reviewed API authorization, publish receipt, and reconciliation implementation exists. The old “Phase 1 stub” wording was removed.
- The runtime log's Facebook and Instagram token omissions remain genuine publication blockers. No credentials were invented, copied from unrelated providers, or logged.
