// Offline proof that a provider failure is now visible: Pixabay answering 429 or Pexels having no key used to look exactly like
// "no matching footage". The summary carries host names and HTTP statuses only, never the API key from the query string.
import test from 'node:test';
import assert from 'node:assert/strict';

test('searchHealthSummary reports HTTP failures and missing keys per provider, without leaking keys', async () => {
  const savedFetch = globalThis.fetch;
  const saved = { px: process.env.PIXABAY_API_KEY, pe: process.env.PEXELS_API_KEY, en: process.env.VIDEO_ENTITY_MEDIA };
  process.env.VIDEO_ENTITY_MEDIA = 'off'; // hermetic: only the topic stage, no entity/LLM lookups
  process.env.PIXABAY_API_KEY = 'SECRET-PIXABAY-KEY-123';
  delete process.env.PEXELS_API_KEY;
  globalThis.fetch = async (url) => {
    const host = new URL(url).hostname;
    if (host === 'pixabay.com') return new Response('rate limited', { status: 429 });
    return new Response(JSON.stringify({ query: { pages: {} }, hits: [], videos: [], photos: [] }), { status: 200, headers: { 'content-type': 'application/json' } });
  };
  try {
    const { candidates, searchHealthSummary } = await import(`../media-sources.mjs?health=${Date.now()}`);
    for await (const _ of candidates({ title_bn: 'ঢাকায় বন্যা', content_bn: 'বন্যায় রাস্তা ডুবেছে', category_key: 'national' })) { /* drain */ }
    const summary = searchHealthSummary();
    assert.match(summary, /pixabay\.com: 0 ok, \d+ failed \(last HTTP 429\)/);
    assert.match(summary, /pexels\.com: no API key/);
    assert.ok(!summary.includes('SECRET-PIXABAY-KEY'), summary);
  } finally {
    globalThis.fetch = savedFetch;
    for (const [k, v] of [['PIXABAY_API_KEY', saved.px], ['PEXELS_API_KEY', saved.pe], ['VIDEO_ENTITY_MEDIA', saved.en]]) { if (v === undefined) delete process.env[k]; else process.env[k] = v; }
  }
});

test('searchHealthSummary says so when nothing was requested', async () => {
  const { searchHealthSummary } = await import(`../media-sources.mjs?empty=${Date.now()}`);
  assert.equal(searchHealthSummary(), 'no provider request made');
});
