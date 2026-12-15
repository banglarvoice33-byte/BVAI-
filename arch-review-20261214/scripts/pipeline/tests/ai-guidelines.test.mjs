// Guards the BVAI operating rules (Karpathy-derived; see CLAUDE.md and ai-guidelines.*):
//   1. every copy of the rules is the same text (Next, Node and Deno cannot share an import, so there are four copies);
//   2. the helpers behave (separate leading system message, idempotent, chat vs unattended job);
//   3. EVERY live language-model call site in the repo uses them - a new call site that forgets fails this test.
// A prompt cannot force obedience, so (3) is what turns "make every worker follow the rules" into something checkable.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const TS_COPIES = ['frontend/lib/ai-guidelines.ts', 'worker/src/lib/ai-guidelines.ts', 'supabase/functions/_shared/ai-guidelines.ts'];
const MJS_COPY = 'scripts/pipeline/ai-guidelines.mjs';

const mjs = await import(pathToFileURL(join(ROOT, MJS_COPY)).href);
// The TS copy is exercised for real when this Node can strip types (22.18+); otherwise only the text-parity checks run.
const ts = await import(pathToFileURL(join(ROOT, TS_COPIES[0])).href).catch(() => null);

/** Extracts `export const NAME = <string literal>` so the .ts and .mjs twins can be compared without a TS compiler. */
function constant(source, name) {
  const m = source.match(new RegExp(`export const ${name}\\s*=\\s*(\`[\\s\\S]*?\`|'[^']*')\\s*;`));
  assert.ok(m, `${name} not found`);
  return m[1].slice(1, -1);
}

test('the three TypeScript copies are byte-identical', () => {
  const [first, ...rest] = TS_COPIES.map(read);
  for (const [i, copy] of rest.entries()) assert.equal(copy, first, `${TS_COPIES[i + 1]} drifted from ${TS_COPIES[0]}`);
});

test('the plain-ESM twin carries the same rules, version and marker as the TypeScript copies', () => {
  const tsSrc = read(TS_COPIES[0]);
  const mjsSrc = read(MJS_COPY);
  for (const name of ['GUIDELINES_VERSION', 'GUIDELINES_MARKER', 'GUIDELINES_CHAT', 'GUIDELINES_JOB']) {
    assert.equal(constant(mjsSrc, name), constant(tsSrc, name), `${name} differs between ${MJS_COPY} and ${TS_COPIES[0]}`);
  }
  // Behavioural logic is copied by hand too; the two regexes that decide chat vs job must not diverge.
  const pick = (s) => s.match(/return (\/\^\(chat[^\n]*?\/i)\.test/)?.[1];
  assert.ok(pick(tsSrc), 'task regex not found');
  assert.equal(pick(mjsSrc), pick(tsSrc));
});

test('rules are versioned, marked and small enough never to crowd out the task prompt', () => {
  assert.match(mjs.GUIDELINES_VERSION, /^\d+\.\d+\.\d+$/);
  for (const text of [mjs.GUIDELINES_CHAT, mjs.GUIDELINES_JOB]) {
    assert.ok(text.startsWith(`${mjs.GUIDELINES_MARKER} v${mjs.GUIDELINES_VERSION}`), 'rules must start with marker + version');
    assert.ok(text.length < 1500, `rules are ${text.length} chars; keep them well below the smallest gateway window (12000)`);
    for (const n of [1, 2, 3, 4]) assert.match(text, new RegExp(`^${n}\\. `, 'm'), `rule ${n} missing`);
  }
});

test('chat may ask one clarifying question; an unattended job must never ask', () => {
  assert.match(mjs.GUIDELINES_CHAT, /ONE short clarifying question/);
  assert.match(mjs.GUIDELINES_CHAT, /\[n\]/);
  assert.match(mjs.GUIDELINES_JOB, /never ask a question/);
  assert.doesNotMatch(mjs.GUIDELINES_JOB, /clarifying question/i);
});

test('guidelinesFor: chatbot tasks get the chat rules, everything else the job rules', () => {
  for (const task of ['chat', 'CHAT', ' learning-hub ', 'learning_hub', 'learning-hub']) assert.equal(mjs.guidelinesFor(task), mjs.GUIDELINES_CHAT, task);
  for (const task of ['news_rewrite', 'video_script', 'tts_script', 'news_classify', 'default', '', undefined, null, 'chatty', 'learning-hubs']) {
    assert.equal(mjs.guidelinesFor(task), mjs.GUIDELINES_JOB, String(task));
  }
});

for (const [label, lib] of [['mjs', mjs], ['ts', ts]]) {
  const t = lib ? test : test.skip;

  t(`${label}: withGuidelines adds its own leading system message, keeps the rest untouched, never mutates`, () => {
    const input = [{ role: 'system', content: 'S'.repeat(32000) }, { role: 'user', content: 'Q' }];
    const snapshot = JSON.stringify(input);
    const out = lib.withGuidelines(input, lib.GUIDELINES_CHAT);
    assert.equal(out.length, 3);
    assert.deepEqual(out[0], { role: 'system', content: lib.GUIDELINES_CHAT });
    assert.equal(out[1], input[0]);
    assert.equal(out[2], input[1]);
    assert.equal(JSON.stringify(input), snapshot, 'input array was mutated');
    // The task prompt keeps its full length: truncation per message can only ever shorten the rules message, never the task.
    assert.equal(out[1].content.length, 32000);
  });

  t(`${label}: withGuidelines defaults to the unattended-job rules and is idempotent`, () => {
    const once = lib.withGuidelines([{ role: 'user', content: 'x' }]);
    assert.equal(once[0].content, lib.GUIDELINES_JOB);
    const twice = lib.withGuidelines(once, lib.GUIDELINES_CHAT);
    assert.equal(twice, once, 'second pass must be a no-op (same array)');
    assert.equal(twice.filter((m) => m.content.includes(lib.GUIDELINES_MARKER)).length, 1);
  });

  t(`${label}: withGuidelines handles an empty list`, () => {
    assert.deepEqual(lib.withGuidelines([]), [{ role: 'system', content: lib.GUIDELINES_JOB }]);
  });

  t(`${label}: prependGuidelines is idempotent and tolerates missing text`, () => {
    const once = lib.prependGuidelines('Do the thing.');
    assert.ok(once.startsWith(lib.GUIDELINES_JOB));
    assert.ok(once.endsWith('Do the thing.'));
    assert.equal(lib.prependGuidelines(once), once);
    assert.ok(lib.prependGuidelines(undefined).startsWith(lib.GUIDELINES_MARKER));
  });
}

// ---------------------------------------------------------------------------------------------------------------------------
// Behaviour at real call sites (pure request builders / injected fetch: no network)
// ---------------------------------------------------------------------------------------------------------------------------
test('video script router: openai, anthropic and gemini requests all carry the rules ahead of the task prompt', async () => {
  const { providerRequest } = await import(pathToFileURL(join(ROOT, 'scripts/pipeline/enhanced/script-router.mjs')).href);
  const article = { title_bn: 'শিরোনাম', content_bn: 'প্রথম বাক্য এখানে আছে। দ্বিতীয় বাক্য এখানে আছে। তৃতীয় বাক্য এখানে আছে।' };
  const openai = providerRequest('openai', 'gpt-x', 'k', article).body.messages[0];
  const anthropic = providerRequest('anthropic', 'claude-x', 'k', article).body.system;
  const gemini = providerRequest('gemini', 'gem-x', 'k', article).body.systemInstruction.parts[0].text;
  for (const text of [openai.content, anthropic, gemini]) {
    assert.ok(text.startsWith(mjs.GUIDELINES_JOB), 'rules must lead the system prompt');
    assert.match(text, /Bengali newsroom rundown planner/, 'task prompt must survive');
    assert.equal(text.split(mjs.GUIDELINES_MARKER).length - 1, 1, 'rules must appear exactly once');
  }
  assert.equal(openai.role, 'system');
});

test('entity extraction LLM call: rules are a separate leading system message, task prompt stays intact', async () => {
  const { extractEntitiesWithLlm } = await import(pathToFileURL(join(ROOT, 'scripts/pipeline/entity-media.mjs')).href);
  let sent;
  const fetch = async (_url, init) => {
    sent = JSON.parse(init.body);
    return { status: 200, ok: true, json: async () => ({ choices: [{ message: { content: '{"people":[],"places":[],"organizations":[]}' } }] }) };
  };
  await extractEntitiesWithLlm({ title_bn: 'শিরোনাম', content_bn: 'কিছু লেখা' }, { env: { GROQ_API_KEY: 'test-key', VIDEO_ENTITY_MODELS: 'm1' }, fetch });
  assert.ok(sent, 'no request was made');
  assert.deepEqual(sent.messages.map((m) => m.role), ['system', 'system', 'user']);
  assert.equal(sent.messages[0].content, mjs.GUIDELINES_JOB);
  assert.match(sent.messages[2].content, /^Title: শিরোনাম/);
});

// ---------------------------------------------------------------------------------------------------------------------------
// Coverage: every file that talks to a language model must use the rules (or be listed below with a reason)
// ---------------------------------------------------------------------------------------------------------------------------
const SCAN_ROOTS = ['frontend', 'worker/src', 'supabase/functions', 'scripts/pipeline'];
const SKIP_DIR = new Set(['node_modules', '.next', 'dist', 'out', 'tests', '__tests__', 'coverage', '.git']);
const SOURCE_EXT = /\.(?:ts|tsx|mjs|js)$/;
/** A file "calls a model" when it contains an LLM endpoint or the gateway URL. TTS/image/social/Graph APIs do not match. */
const LLM_SIGNATURE = /chat\/completions|:generateContent|api\.anthropic\.com\/v1\/messages|functions\/v1\/ai-gateway/;
/** ...and "uses the rules" when it actually CALLS a helper (an unused import must not satisfy the test). */
const USES_RULES = /\b(?:withGuidelines|prependGuidelines)\(/;

/** Deliberate exceptions. Every entry needs a reason a reviewer can disagree with. */
const ALLOWED_WITHOUT_RULES = new Map([
  ['frontend/app/api/admin/control/secrets/[id]/test/route.ts', 'connectivity probe: sends the fixed text "Reply with: OK" to check a key works; no generated content is used'],
  ['supabase/functions/ai-gateway/index.ts', 'the gateway itself: every caller adds the rules before the request reaches it'],
  ['scripts/pipeline/lib-generate-script.js', 'legacy module that no code imports (verified by test below); remove or wire it before reviving'],
  ['scripts/pipeline/verification/providers/manager.js', 'legacy fact-check provider layer that no code imports (verified by test below)'],
  ['scripts/pipeline/verification/config.js', 'legacy fact-check config that no code imports (verified by test below)'],
]);

function* walk(dir) {
  for (const name of readdirSync(dir)) {
    if (SKIP_DIR.has(name)) continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) yield* walk(full);
    else if (SOURCE_EXT.test(name) && !/\.(?:test|spec)\./.test(name)) yield full;
  }
}
const rel = (f) => relative(ROOT, f).split(sep).join('/');

const callSites = SCAN_ROOTS.flatMap((r) => [...walk(join(ROOT, r))]).map(rel).filter((f) => LLM_SIGNATURE.test(read(f)));

test('coverage scan finds the known model call sites (guards against the scan silently matching nothing)', () => {
  for (const known of [
    'frontend/lib/ai-gateway.ts',
    'supabase/functions/_shared/ai-gateway.ts',
    'supabase/functions/_shared/ai-client.ts',
    'supabase/functions/ai-process-report/index.ts',
    'supabase/functions/news-writer/index.ts',
    'supabase/functions/news-pipeline/index-bundled.ts',
    'worker/src/agents/chat.ts',
    'scripts/pipeline/enhanced/script-router.mjs',
    'scripts/pipeline/entity-media.mjs',
  ]) assert.ok(callSites.includes(known), `${known} was not detected as a model call site`);
});

test('every live model call site applies the BVAI operating rules', () => {
  const missing = callSites.filter((f) => !ALLOWED_WITHOUT_RULES.has(f) && !USES_RULES.test(read(f)));
  assert.deepEqual(missing, [], `these files call a language model without withGuidelines()/prependGuidelines(): ${missing.join(', ')}`);
});

test('allowlist entries are real and not stale', () => {
  for (const [file, reason] of ALLOWED_WITHOUT_RULES) {
    assert.ok(reason.length > 20, `${file}: give a real reason`);
    assert.ok(callSites.includes(file), `${file} no longer calls a model - remove it from the allowlist`);
    assert.doesNotMatch(read(file), USES_RULES, `${file} now uses the rules - remove it from the allowlist`);
  }
});

test('"legacy, nothing imports it" claims stay true', () => {
  // The whole scripts/pipeline/verification/ tree plus lib-generate-script.js are dead code today. If any file outside them starts
  // importing one, the allowlist reason is false and the module must be wired to the rules instead.
  const SPECIFIER = /(?:from|import|require)\s*\(?\s*['"][^'"]*(?:scripts\/pipeline\/verification(?:\/|['"])|\.\/verification(?:\/|['"])|lib-generate-script)/;
  const everything = SCAN_ROOTS.flatMap((r) => [...walk(join(ROOT, r))]).map(rel);
  const importers = everything
    .filter((f) => !f.startsWith('scripts/pipeline/verification/') && f !== 'scripts/pipeline/lib-generate-script.js')
    .filter((f) => SPECIFIER.test(read(f)));
  assert.deepEqual(importers, [], 'a legacy model module became live: wire it to the rules and drop it from the allowlist');
});

test('chatbot: uses the chat variant (one clarifying question allowed) and asks for [n] citations', () => {
  const route = read('frontend/app/api/learning-hub/route.ts');
  assert.match(route, /task:\s*'learning-hub'/);
  assert.equal(mjs.guidelinesFor('learning-hub'), mjs.GUIDELINES_CHAT);
  assert.match(route, /Cite the supporting source after each claim as \[n\]/);
});

test('project instructions carry the four principles for coding agents', () => {
  const claude = read('CLAUDE.md');
  for (const h of ['Think Before Coding', 'Simplicity First', 'Surgical Changes', 'Goal-Driven Execution']) assert.ok(claude.includes(h), h);
  assert.equal(read('.claude/skills/karpathy-guidelines/SKILL.md').startsWith('---\nname: karpathy-guidelines'), true);
});
