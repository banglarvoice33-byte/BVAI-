# Runbook Step 1 — Sarvam free-tier and live smoke verification

**Verification timestamp:** 2026-11-29T18:39:10Z–18:39:21Z

## Official free-tier result

Sarvam’s official pricing documentation states that each verified user receives ₹100 of free credits on signup. The credits are universal across supported APIs and do not expire. Bulbul v4 Flash is billed per 1,000 characters; the current official pricing page lists ₹2.00 per 1,000 characters on Pay as you go, including real-time, streaming, and WebSocket usage.

When credits are exhausted, Sarvam returns HTTP 402 with `insufficient_quota_error`. This is distinct from HTTP 429 rate limiting. The documentation says the account must add credits or upgrade; the API does not silently auto-upgrade or keep serving paid usage without credits.

Sources: [Sarvam pricing, credits and rate limits](https://docs.sarvam.ai/api/getting-started/pricing), [Sarvam API pricing](https://www.sarvam.ai/api-pricing).

## Actual live smoke call

The mandated call was sent to the currently documented live Render URL with short Bengali text:

```http
POST https://bvai-70v0.onrender.com/api/tts
Content-Type: application/json

{"text":"এটি একটি সংক্ষিপ্ত বাংলা পরীক্ষা।"}
```

The observed result was HTTP 200, `Content-Type: text/plain; charset=utf-8`, approximately 14.44 seconds total transfer time, approximately 14.44 seconds to first byte, and a three-byte body containing `ok`. No `x-tts-provider` or `x-tts-first-byte-ms` header was present. A second short Bengali request produced the same `ok` body.

This is **not** a valid Sarvam TTS result: it contains no audio bytes and does not match the Next.js `/api/tts` contract. Repository inspection shows that the Render Docker image starts `scripts/pipeline/render-loop.sh`, whose health listener returns `ok`; the image does not start `next start` or expose the frontend application. Therefore the requested Sarvam API-key smoke test could not be performed through this URL.

The sandbox also had no hydrated Sarvam credential in `SARVAM_API_KEY`, `SARVAM_TTS_API_KEY`, or `TTS_SARVAM_1`. No key was invented, printed, or inferred. Consequently, Sarvam key validity, current account balance, actual provider HTTP status, and actual Sarvam audio byte count remain unverified.

## Step 1 disposition

Step 1 is **blocked, not completed**. The official free-tier behavior is verified, but the actual authenticated Sarvam request is not proven. The first required repair is to route a real public frontend/API deployment to the Next.js service (or provide the authoritative frontend deployment URL), then repeat the authenticated Sarvam smoke test with a real configured key. Until that happens, Sarvam cannot be removed, reordered, or marked operational based on this evidence alone.

No production source change was made from the failed smoke call. The existing fail-closed fallback code remains unchanged, and no provider success is claimed.
