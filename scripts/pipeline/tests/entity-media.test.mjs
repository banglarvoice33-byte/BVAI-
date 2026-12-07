// Offline proof for entity-aware sourcing: every external API (Groq, Wikidata, Commons, Pexels, Pixabay, NASA) is a canned response.
import test from 'node:test';
import assert from 'node:assert/strict';
import { validateExtraction, normalizeName, roleCompatible, resolvePerson, portraitCandidates, buildVisualBrief } from '../entity-media.mjs';
import { findGeoEntities } from '../geo-names.mjs';
import { candidates } from '../media-sources.mjs';
import { licenseOk, commonsRights, hasAttribution } from '../media-license.mjs';
import { englishMatchScore, stem } from '../english-match.mjs';
import { rankVisuals } from '../enhanced/composer.mjs';
import { financialOrSensitive } from '../visual-topics.mjs';

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const ARTICLE = {
  title_bn: 'ডেমোক্র্যাটরা যুক্তরাষ্ট্রের উচ্চশিক্ষা সংস্কারের সুযোগ পেয়েছে',
  content_bn: 'হাকিম জেফ্রিসের মতে, নতুন সরকার মেডিকেয়ার ও স্ন্যাপের তহবিল কাটছাঁট উল্টে দেবে। উচ্চশিক্ষা নিয়ে বিতর্ক চলছে।',
  category_key: 'international',
};

const commonsInfo = (file, { license = 'CC BY 4.0', width = 2400, mime = 'image/jpeg', artist = 'Jane Photographer', nonFree } = {}) => ({
  title: `File:${file}`,
  imageinfo: [{ url: `https://upload.wikimedia.org/wikipedia/commons/a/ab/${encodeURIComponent(file)}`, thumburl: `https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/${encodeURIComponent(file)}/1600px-x.jpg`,
    width, height: 1600, mime, descriptionurl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file)}`,
    extmetadata: { LicenseShortName: { value: license }, LicenseUrl: { value: 'http://creativecommons.org/licenses/by/4.0' }, Artist: { value: `<a href="x">${artist}</a>` }, ...(nonFree ? { NonFree: { value: 'true' } } : {}) } }],
});

/** Canned API universe. `calls` records every URL so tests can assert what was (not) requested. */
function universe(over = {}) {
  const calls = [];
  const cfg = {
    llm: { people: [{ bn: 'হাকিম জেফ্রিস', en: 'Hakeem Jeffries', role_en: 'politician' }], places: [], visual_keywords_en: ['university campus', 'students'] },
    entities: {
      Q1: { id: 'Q1', labels: { en: { value: 'Hakeem Jeffries' } }, descriptions: { en: { value: 'American politician (born 1970)' } }, sitelinks: Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`s${i}wiki`, {}])) },
    },
    instance: { Q1: 'Q5' }, p18: { Q1: 'Hakeem Jeffries 2023.jpg' }, p373: { Q1: 'Hakeem Jeffries' },
    files: { 'Hakeem Jeffries 2023.jpg': commonsInfo('Hakeem Jeffries 2023.jpg') },
    category: [commonsInfo('Hakeem Jeffries speaking.jpg'), commonsInfo('Crowd at rally.jpg'), commonsInfo('Hakeem Jeffries small.jpg', { width: 300 })],
    ...over,
  };
  const fetchStub = async (url, init = {}) => {
    const u = new URL(String(url)); calls.push(`${u.hostname}${u.pathname}?${u.searchParams}`);
    if (u.hostname === 'api.groq.com') return cfg.llmStatus ? json({}, cfg.llmStatus) : json({ choices: [{ message: { content: JSON.stringify(cfg.llm) } }] });
    if (u.hostname === 'www.wikidata.org') {
      const a = u.searchParams.get('action');
      if (a === 'wbsearchentities') return json({ search: Object.keys(cfg.entities).map((id) => ({ id })) });
      if (a === 'wbgetentities') return json({ entities: Object.fromEntries(Object.entries(cfg.entities).map(([id, e]) => [id, { ...e, aliases: e.aliases || {} }])) });
      if (a === 'wbgetclaims') {
        const id = u.searchParams.get('entity'); const prop = u.searchParams.get('property');
        const value = prop === 'P31' ? { id: cfg.instance[id] } : prop === 'P18' ? cfg.p18[id] : cfg.p373[id];
        return json({ claims: value === undefined ? {} : { [prop]: [{ rank: 'normal', mainsnak: { datavalue: { value } } }] } });
      }
    }
    if (u.hostname === 'commons.wikimedia.org') {
      if (u.searchParams.get('titles')) { const f = u.searchParams.get('titles').replace(/^File:/, ''); return json({ query: { pages: cfg.files[f] ? [cfg.files[f]] : [] } }); }
      if (u.searchParams.get('generator') === 'categorymembers') return json({ query: { pages: cfg.category } });
      if (u.searchParams.get('generator') === 'search') return json({ query: { pages: cfg.commonsSearch?.(u.searchParams.get('gsrsearch')) || [] } });
    }
    if (u.hostname === 'pixabay.com') return json({ hits: cfg.pixabay?.(u) || [] });
    if (u.hostname === 'api.pexels.com') { if (cfg.pexelsDown) throw new Error('ECONNRESET'); return json({ videos: [], photos: [] }); }
    if (u.hostname === 'images-api.nasa.gov') return cfg.nasa ? cfg.nasa(u) : json({ collection: { items: [] } });
    return json({}, 404);
  };
  return { cfg, calls, fetchStub };
}

async function withEnv(vars, fn) {
  const saved = {}; for (const k of Object.keys(vars)) { saved[k] = process.env[k]; if (vars[k] === undefined) delete process.env[k]; else process.env[k] = vars[k]; }
  try { return await fn(); } finally { for (const k of Object.keys(saved)) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; } }
}
async function collect(gen, max = 60) { const out = []; for await (const x of gen) { out.push(x); if (out.length >= max) break; } return out; }

test('licence policy: CC BY-SA is opt-in, NC/ND/non-free/fair-use never', () => {
  assert.equal(licenseOk('CC BY-SA 4.0', {}), false);
  assert.equal(licenseOk('CC BY-SA 4.0', { VIDEO_ALLOW_CC_BY_SA: '1' }), true);
  for (const bad of ['CC BY-NC 4.0', 'CC BY-ND 2.0', 'GFDL', 'Fair use', 'All rights reserved', '']) assert.equal(licenseOk(bad, { VIDEO_ALLOW_CC_BY_SA: '1' }), false, bad);
  const ok = commonsRights(commonsInfo('a.jpg').imageinfo[0].extmetadata);
  assert.deepEqual([ok.ok, ok.author], [true, 'Jane Photographer']);
  assert.equal(commonsRights(commonsInfo('a.jpg', { nonFree: true }).imageinfo[0].extmetadata).reason, 'non_free');
  assert.equal(commonsRights(commonsInfo('a.jpg', { artist: '' }).imageinfo[0].extmetadata).reason, 'no_author');
  assert.equal(hasAttribution({ author: 'x', license: 'CC BY 4.0', source_url: 'http://x', license_url: 'https://y' }), false);
});

test('LLM output is validated against the article: invented names, bad formats, abstract or graphic keywords are dropped', () => {
  const raw = JSON.stringify({
    people: [{ bn: 'হাকিম জেফ্রিস', en: 'Hakeem Jeffries', role_en: 'Politician' }, { bn: 'অমুক তমুক', en: 'Not InText' }, { bn: 'হাকিম জেফ্রিস', en: 'lowercase name' }],
    places: [{ bn: 'যুক্তরাষ্ট্র', en: 'United States', kind: 'country' }, { bn: 'যুক্তরাষ্ট্র', en: 'United States', kind: 'country' }],
    visual_keywords_en: ['university campus', 'government', 'bloody street', 'a very long phrase with many words', 'Students', 'students', 'x'],
  });
  const out = validateExtraction('```json\n' + raw + '\n```', ARTICLE.title_bn + ' ' + ARTICLE.content_bn);
  assert.deepEqual(out.people, [{ bn: 'হাকিম জেফ্রিস', en: 'Hakeem Jeffries', role: 'politician' }]);
  assert.deepEqual(out.places.map((p) => p.en), ['United States']);
  assert.deepEqual(out.keywords, ['university campus', 'students'], '"government" abstract, "bloody street" graphic, long phrase, 1-letter and duplicate dropped');
  assert.deepEqual(validateExtraction('not json', 'x'), { people: [], places: [], keywords: [] });
});

test('graphic-word filter is anchored: violent forms dropped, look-alike harmless words kept', () => {
  const kw = (list) => validateExtraction(JSON.stringify({ visual_keywords_en: list }), 'x').keywords;
  assert.deepEqual(kw(['bloody street', 'killed soldiers', 'bombing site', 'dead bodies', 'war zone', 'gun shop']), []);
  assert.deepEqual(kw(['diesel generator', 'warm sunset', 'warehouse', 'executive office', 'shot glass']), ['diesel generator', 'warm sunset', 'warehouse', 'executive office']);
});

test('Bengali place dictionary: countries/cities/landmarks found, "Indian Ocean" is not India', () => {
  const names = (a, b) => findGeoEntities(a, b).map((x) => x.en);
  assert.deepEqual(names('মালয়েশিয়া দ্বিতীয় রেপাট্রিয়েশন', 'মিয়ানমার নাগরিককে'), ['Malaysia', 'Myanmar']);
  assert.deepEqual(names('MH370', 'মালয়েশিয়ার মন্ত্রণালয় দক্ষিণ ভারতীয় মহাসাগরে'), ['Malaysia']);
  assert.ok(names('আয়া সোফিয়া ও ব্লু মস্ক', 'ইস্তাম্বুলের').includes('Istanbul'));
  assert.deepEqual(names('দক্ষিণ কোরিয়ার অর্থনীতি', ''), ['South Korea']);
});

test('name & role guards', () => {
  assert.equal(normalizeName('Dr. Muhammad  Yunus'), 'muhammad yunus');
  assert.equal(normalizeName('José Álvarez'), 'jose alvarez');
  assert.equal(roleCompatible('politician', 'American politician (born 1970)', 3), true);
  assert.equal(roleCompatible('politician', 'English footballer', 3), false, 'a namesake with another profession is rejected');
  assert.equal(roleCompatible('', 'English footballer', 3), false);
  assert.equal(roleCompatible('', 'English footballer', 60), true, 'unknown role: only very famous items');
  assert.equal(stem('otters'), 'otter');
});

test('resolvePerson: human with exact name, enough sitelinks and a compatible role -> resolved; every guard rejects', async () => {
  const { cfg, fetchStub } = universe();
  const person = { bn: 'হাকিম জেফ্রিস', en: 'Hakeem Jeffries', role: 'politician' };
  const r = await resolvePerson(person, { fetch: fetchStub });
  assert.deepEqual([r.qid, r.image, r.category], ['Q1', 'Hakeem Jeffries 2023.jpg', 'Hakeem Jeffries']);

  const reject = async (patch, p = person) => resolvePerson(p, { fetch: universe({ ...cfg, ...patch }).fetchStub });
  assert.equal(await reject({ instance: { Q1: 'Q215380' } }), null, 'a band/film with the same name is not a human');
  assert.equal(await reject({ entities: { Q1: { ...cfg.entities.Q1, sitelinks: { enwiki: {} } } } }), null, 'obscure namesake');
  assert.equal(await reject({ entities: { Q1: { ...cfg.entities.Q1, descriptions: { en: { value: 'English footballer' } } } } }), null, 'different profession');
  assert.equal(await reject({}, { ...person, en: 'Hakeem Jefferies' }), null, 'no exact label match');
  assert.equal(await reject({ entities: {} }), null, 'nothing found');
  assert.equal(await resolvePerson(person, { fetch: async () => { throw new Error('offline'); } }), null, 'network failure is a quiet null');
});

test('portraits: licensed P18 first, category files only when the file name carries the surname; SA/NC/non-free/tiny/non-jpeg rejected', async () => {
  const { cfg, fetchStub } = universe();
  const person = { bn: 'হাকিম জেফ্রিস', en: 'Hakeem Jeffries', role: 'politician' };
  const resolved = await resolvePerson(person, { fetch: fetchStub });
  const hits = await portraitCandidates(person, resolved, { fetch: fetchStub, env: {} });
  assert.deepEqual(hits.map((h) => h.title), ['Hakeem Jeffries 2023.jpg', 'Hakeem Jeffries speaking.jpg']);
  assert.ok(hits.every((h) => h.entity.verified && h.provider === 'wikimedia-commons' && hasAttribution(h) && /^https:\/\/upload\.wikimedia\.org\//.test(h.url)));
  assert.match(hits[0].url, /thumb\//, 'wide originals use the 1600 px rendition');

  const sa = universe({ files: { 'Hakeem Jeffries 2023.jpg': commonsInfo('Hakeem Jeffries 2023.jpg', { license: 'CC BY-SA 4.0' }) }, category: [] });
  assert.equal((await portraitCandidates(person, resolved, { fetch: sa.fetchStub, env: {} })).length, 0, 'ShareAlike off by default');
  assert.equal((await portraitCandidates(person, resolved, { fetch: sa.fetchStub, env: { VIDEO_ALLOW_CC_BY_SA: '1' } })).length, 1);
  for (const bad of [{ nonFree: true }, { mime: 'image/svg+xml' }, { width: 400 }, { license: 'CC BY-NC 4.0' }]) {
    const u = universe({ files: { 'Hakeem Jeffries 2023.jpg': commonsInfo('Hakeem Jeffries 2023.jpg', bad) }, category: [] });
    assert.equal((await portraitCandidates(person, resolved, { fetch: u.fetchStub, env: {} })).length, 0, JSON.stringify(bad));
  }
});

test('visual brief: places from the dictionary need no network; LLM adds people and subject keywords', async () => {
  const noKey = await buildVisualBrief({ title_bn: 'মালয়েশিয়া পুনরায় শুরু করেছে অনুসন্ধান', content_bn: 'মালয়েশিয়ার মন্ত্রণালয়' }, { env: {}, fetch: async () => { throw new Error('must not be called'); } });
  assert.deepEqual(noKey.places.map((p) => p.en), ['Malaysia']);
  assert.ok(noKey.queries.includes('Malaysia cityscape') && noKey.portraits.length === 0);

  const { fetchStub } = universe();
  const brief = await buildVisualBrief(ARTICLE, { env: { GROQ_API_KEY: 'k' }, fetch: fetchStub });
  assert.deepEqual(brief.places.map((p) => p.en), ['United States']);
  assert.equal(brief.portraits.length, 2);
  assert.ok(brief.matchTokens.includes('university') && brief.matchTokens.includes('student') && !brief.matchTokens.includes('jeffries'));

  const down = universe({ llmStatus: 429 });
  const degraded = await buildVisualBrief(ARTICLE, { env: { GROQ_API_KEY: 'k' }, fetch: down.fetchStub });
  assert.equal(degraded.portraits.length, 0); assert.deepEqual(degraded.places.map((p) => p.en), ['United States'], 'LLM failure still leaves the dictionary result');
});

test('candidates(): portraits first, then place/subject footage tagged with match_tokens, then topic queries; one dead provider does not stop the rest', async () => {
  const u = universe({
    pexelsDown: true,
    pixabay: (url) => (url.pathname.includes('videos')
      ? [{ id: 7, tags: 'university, campus, students', pageURL: 'https://pixabay.com/videos/id-7/', user: 'creator', videos: { medium: { url: 'https://cdn.pixabay.com/v7.mp4' } } }] : []),
  });
  await withEnv({ GROQ_API_KEY: 'k', PIXABAY_API_KEY: 'p', PEXELS_API_KEY: 'x', VIDEO_ENTITY_BUDGET_MS: '5000' }, async () => {
    const real = globalThis.fetch; globalThis.fetch = u.fetchStub;
    try {
      const hits = await collect(candidates(ARTICLE, { env: process.env, fetch: u.fetchStub }), 40);
      assert.equal(hits[0].entity?.verified, true, 'portrait first');
      const stock = hits.find((h) => h.provider === 'pixabay');
      assert.ok(stock, 'Pexels threw ECONNRESET yet Pixabay was still searched');
      assert.ok(stock.match_tokens.includes('university'));
      assert.equal(new Set(hits.map((h) => h.url)).size, hits.length, 'no duplicate URLs');
    } finally { globalThis.fetch = real; }
  });
});

test('sensitive stories and VIDEO_ENTITY_MEDIA=off never run the entity stage', async () => {
  const u = universe();
  await withEnv({ GROQ_API_KEY: 'k', PIXABAY_API_KEY: 'p' }, async () => {
    const real = globalThis.fetch; globalThis.fetch = u.fetchStub;
    try {
      assert.deepEqual(await collect(candidates({ title_bn: 'ঢাকায় হত্যা মামলা', content_bn: 'হত্যা' }, { env: process.env })), []);
      assert.equal(u.calls.length, 0, 'no API call at all for a sensitive story');
      await withEnv({ VIDEO_ENTITY_MEDIA: 'off' }, async () => {
        await collect(candidates(ARTICLE, { env: process.env }), 5);
        assert.ok(!u.calls.some((c) => c.startsWith('www.wikidata.org') || c.startsWith('api.groq.com')));
      });
    } finally { globalThis.fetch = real; }
  });
  assert.equal(financialOrSensitive('আগ্নেয়গিরির প্রথম নথিভুক্ত বিস্ফোরণের দুই দশক পর সবুজ'), false, 'volcano science story is not "violence"');
  assert.equal(financialOrSensitive('বিস্ফোরণে নিহত ৫'), true);
});

test('NASA: only NASA-credited, non-copyright items; stills use ~medium, videos a small mp4', async () => {
  const u = universe({
    llm: { people: [], places: [], visual_keywords_en: ['andromeda galaxy'] },
    nasa: (url) => {
      if (url.pathname.startsWith('/asset/')) return json({ collection: { items: [{ href: 'http://images-assets.nasa.gov/video/NHQ_VID_01/NHQ_VID_01~orig.mp4' }, { href: 'http://images-assets.nasa.gov/video/NHQ_VID_01/NHQ_VID_01~medium.mp4' }] } });
      return json({ collection: { items: [
        { data: [{ nasa_id: 'PIA00001', media_type: 'image', title: 'Andromeda Galaxy', center: 'JPL', description: 'Deep image' }], links: [{ render: 'image', href: 'https://images-assets.nasa.gov/image/PIA00001/PIA00001~thumb.jpg' }] },
        { data: [{ nasa_id: 'PIA00002', media_type: 'image', title: 'Andromeda by ESA', secondary_creator: 'ESA/Hubble', description: 'x' }], links: [{ render: 'image', href: 'https://images-assets.nasa.gov/image/PIA00002/PIA00002~thumb.jpg' }] },
        { data: [{ nasa_id: 'PIA00003', media_type: 'image', title: 'Andromeda photo', description: '© Some Photographer' }], links: [{ render: 'image', href: 'https://images-assets.nasa.gov/image/PIA00003/PIA00003~thumb.jpg' }] },
        { data: [{ nasa_id: 'NHQ_VID_01', media_type: 'video', title: 'Andromeda flythrough', center: 'GSFC' }], links: [] },
      ] } });
    },
  });
  await withEnv({ GROQ_API_KEY: 'k', PIXABAY_API_KEY: undefined, PEXELS_API_KEY: undefined }, async () => {
    const real = globalThis.fetch; globalThis.fetch = u.fetchStub;
    try {
      const hits = (await collect(candidates({ title_bn: 'APOD: গভীর অ্যান্ড্রোমেডা', content_bn: 'অ্যান্ড্রোমেডা গ্যালাক্সির চিত্র', category_key: 'tech' }, { env: process.env }), 30)).filter((h) => h.provider === 'nasa');
      assert.deepEqual(hits.map((h) => h.url).sort(), ['https://images-assets.nasa.gov/image/PIA00001/PIA00001~medium.jpg', 'https://images-assets.nasa.gov/video/NHQ_VID_01/NHQ_VID_01~medium.mp4']);
      assert.ok(hits.every((h) => h.license === 'Public domain (NASA)' && hasAttribution(h)));
    } finally { globalThis.fetch = real; }
  });
});

test('rankVisuals: verified portrait outranks stock and wins the scene that says the name; English path accepts real footage, rejects logos/flags/AI renders', () => {
  const rights = { author: 'a', license: 'CC BY 4.0', source_url: 'https://x.org/1', license_url: 'https://x.org/l' };
  const portrait = { ...rights, provider: 'wikimedia-commons', kind: 'image', title: 'Hakeem Jeffries 2023.jpg', entity: { verified: true, bn: 'হাকিম জেফ্রিস' } };
  const stock = { ...rights, provider: 'pixabay', kind: 'video', title: 'university campus students', match_tokens: ['university', 'student'] };
  const flag = { ...rights, provider: 'pixabay', kind: 'image', title: 'university flag logo', match_tokens: ['university'] };
  const ai = { ...rights, provider: 'pixabay', kind: 'image', title: 'university campus ai generated', match_tokens: ['university'] };
  const named = rankVisuals({ spoken_text: 'হাকিম জেফ্রিসের মতে নতুন সরকার' }, [stock, portrait]);
  assert.equal(named[0].index, 1); assert.equal(named[0].method, 'verified_entity_v1'); assert.ok(named[0].score >= 40);
  const other = rankVisuals({ spoken_text: 'উচ্চশিক্ষা নিয়ে বিতর্ক চলছে' }, [stock, flag, ai]);
  assert.equal(other[0].method, 'english_entity_v1'); assert.equal(other[0].index, 0);
  assert.deepEqual(other.slice(1).map((r) => r.score), [0, 0]);
  assert.equal(rankVisuals({ spoken_text: 'বিস্ফোরণে নিহত হাকিম জেফ্রিস' }, [portrait])[0].score, 0, 'no portraits in sensitive scenes');
  assert.equal(rankVisuals({ spoken_text: 'x' }, [{ ...portrait, author: '' }])[0].score, 0, 'rights still required');
  assert.equal(rankVisuals({ spoken_text: 'x' }, [{ ...portrait, provider: 'pixabay' }])[0].method !== 'verified_entity_v1', true, 'only Commons portraits can claim verified status');
  assert.equal(englishMatchScore({ title: 'x', match_tokens: [] }), 0);
});
