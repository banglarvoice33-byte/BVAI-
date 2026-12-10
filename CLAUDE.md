# CLAUDE.md

Behavioral guidelines to reduce common LLM coding mistakes (from "Andrej Karpathy skills", MIT), followed by the
BVAI-specific rules that make them checkable. Applies to every coding agent AND to every language-model call the
product itself makes (see "How the product enforces this").

**Tradeoff:** these guidelines bias toward caution over speed. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

- Don't "improve" adjacent code, comments, or formatting. Match existing style.
- If you notice unrelated dead code, mention it - don't delete it.
- Remove imports/variables/functions that YOUR changes made unused; leave pre-existing ones.
- Every changed line should trace directly to the request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

- "Fix the bug" -> write a test that reproduces it, then make it pass.
- "Refactor X" -> tests pass before and after.
- For multi-step work state a short plan: `1. [step] -> verify: [check]`.

## BVAI-specific rules

- **Verify with the repo's own checks:** `npm test` (offline node:test suites), `npm run check:publish-gate`,
  `npm run check:review-gate`, `npm run test:render-e2e` for pipeline/render changes. Report what could NOT be run.
- **Byte-identical copies are guarded:** `publish-gate.ts` (worker/frontend), `review-contract.mjs`/`video-review.mjs`, and
  `ai-guidelines.ts` (frontend/lib, worker/src/lib, supabase/functions/_shared; plain-ESM twin in `scripts/pipeline`).
  Change all copies together; the tests fail on drift.
- **Edge functions are not deployed by CI.** Editing `supabase/functions/*` changes nothing in production until deployed manually.
- **Unattended workers never ask questions.** A job that cannot decide emits its own "unknown / skip" result (and a log line
  saying why) instead of guessing or blocking.
- **Storage safety:** a `reels` master is deleted only after a verified public YouTube copy exists and every delivery row is
  terminal (`storage-retention.mjs`; dry-run unless `VIDEO_RETENTION_APPLY=true`). Never delete masters by hand.
- **Secrets:** never print or log key values - hostnames, status codes and last error lines only.
- **Facts:** news copy may only contain what the source article supports; never invent quotes, scores or casualty numbers.

## How the product enforces this (not just prompts)

Model prompts cannot force obedience, so enforcement is layered:

1. `ai-guidelines` (chat variant may ask ONE clarifying question; job variant never asks) is injected as its own leading
   system message by every model call site - gateway clients, edge functions, worker chat, video script router, entity media.
2. `scripts/pipeline/tests/ai-guidelines.test.mjs` fails if a copy drifts or a live model call site stops using the rules.
3. Output gates (publish gate, review gate, caption/duration checks) still decide what is published; the rules reduce bad
   drafts, the gates stop bad output.

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and
clarifying questions come before implementation rather than after mistakes.
