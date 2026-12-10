// Entity-aware visual brief: turns a Bengali news item into (a) verified portraits of the people it names and (b) English search
// phrases for the places / subjects it is about, so B-roll depicts the story instead of a generic topic.
//
// Trust model - nothing here writes or changes narration; it only decides what to LOOK for:
//   places  : deterministic Bengali dictionary (geo-names.mjs) first; the LLM may add more, never replace.
//   people  : the LLM proposes {bn, en, role}; a name is used only if (1) the Bengali span really occurs in the article,
//             (2) Wikidata has an item whose English label/alias equals the name, (3) that item is a human (P31=Q5) with enough
//             sitelinks to be notable, (4) its description is compatible with the role the story gives, and (5) Commons offers a
//             photo under an allowed licence. Any failure drops the person silently - the pipeline then falls back to topic footage.
//   photos  : Wikidata P18 (the item's own portrait) plus a few files from its Commons category whose FILE NAME contains the
//             person's surname (a cheap identity check that keeps crowd shots and other people out).
// Every function takes `deps` (fetch, env, now) so the whole flow is testable offline with canned API responses.
import { findGeoEntities, placeQueries } from './geo-names.mjs';
import { commonsRights, hasAttribution } from './media-license.mjs';
import { tokenize } from './english-match.mjs';
import { withGuidelines } from './ai-guidelines.mjs';

const WIKIDATA = 'https://www.wikidata.org/w/api.php';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const GROQ_CHAT = 'https://api.groq.com/openai/v1/chat/completions';
export const ENTITY_UA = 'BanglarVoiceVideoBot/1.0 (https://banglarvoice24news.com)';

const compact = (s) => String(s ?? '').normalize('NFC').replace(/\s+/g, '');

/** JSON GET with a hard timeout; any failure is `null` so one flaky API never aborts a render. */
async function getJson(url, deps, headers = {}) {
  const doFetch = deps.fetch ?? globalThis.fetch;
  try {
    const res = await doFetch(url, { headers: { Accept: 'application/json', 'User-Agent': ENTITY_UA, ...headers }, signal: AbortSignal.timeout(deps.timeoutMs ?? 12_000) });
    if (!res.ok) return null;
    return await res.json();
  } catch { return null; }
}
const api = (base, params) => `${base}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;

// ---------------------------------------------------------------------------------------------------------------------------
// 1. Entity extraction (LLM proposes, strict validation disposes)
// ---------------------------------------------------------------------------------------------------------------------------
const SYSTEM_PROMPT = [
  'You extract search terms for stock-footage lookup from a Bengali news item. Reply with ONE JSON object and nothing else:',
  '{"people":[{"bn":string,"en":string,"role_en":string}],"places":[{"bn":string,"en":string,"kind":"country|city|landmark|nature"}],"visual_keywords_en":[string]}',
  'Rules: "bn" is copied EXACTLY from the text. Only people and places literally named in the text (max 3 each).',
  '"en" is the standard English (Wikipedia) spelling. "role_en" is 1-3 words such as politician, cricketer, scientist, actor.',
  '"visual_keywords_en": up to 6 concrete, filmable English nouns or short noun phrases for what the story is about (animals, landscapes,',
  'buildings, objects, nature) - never abstract words, never personal names, nothing violent or graphic. When unsure return empty arrays.',
].join(' ');

const ABSTRACT = new Set(['people', 'person', 'man', 'woman', 'men', 'women', 'news', 'government', 'economy', 'politics', 'political', 'crisis', 'policy',
  'election', 'money', 'market', 'report', 'story', 'issue', 'world', 'country', 'nation', 'leader', 'official', 'officials', 'conflict', 'tension']);
// Prefix match on purpose: "bloody", "killed", "bombing", "weapons", "terrorist" must all be caught, not only the bare stem.
const GRAPHIC = /\b(?:blood\w*|dead|death\w*|die[ds]?|dying|kill\w*|murder\w*|rape\w*|abus\w*|gun\w*|shoot\w*|shots?|weapon\w*|bomb\w*|corpse\w*|bod(?:y|ies)|victim\w*|nude|naked|terror\w*|massacre\w*|wars?|warfare|wound\w*|injur\w*|torture\w*|execution\w*)\b/i;
const NAME_RE = /^[\p{Lu}][\p{L}.'’\- ]{2,60}$/u;

/** Parse + validate the model reply against the article text. Never throws; unusable input yields empty arrays. */
export function validateExtraction(raw, articleText) {
  const out = { people: [], places: [], keywords: [] };
  let data;
  try { data = JSON.parse(String(raw).replace(/^```(?:json)?|```$/gim, '').trim()); } catch { return out; }
  if (!data || typeof data !== 'object') return out;
  const text = compact(articleText);
  const present = (bn) => typeof bn === 'string' && compact(bn).length >= 3 && text.includes(compact(bn));
  const seen = new Set();
  for (const p of Array.isArray(data.people) ? data.people : []) {
    if (out.people.length >= 3) break;
    const en = String(p?.en ?? '').trim();
    if (!present(p?.bn) || !NAME_RE.test(en) || seen.has(en.toLowerCase())) continue;
    seen.add(en.toLowerCase());
    out.people.push({ bn: String(p.bn).normalize('NFC').trim(), en, role: String(p.role_en ?? '').slice(0, 40).toLowerCase() });
  }
  for (const p of Array.isArray(data.places) ? data.places : []) {
    if (out.places.length >= 3) break;
    const en = String(p?.en ?? '').trim();
    const kind = ['country', 'city', 'landmark', 'nature'].includes(p?.kind) ? p.kind : 'landmark';
    if (!present(p?.bn) || !NAME_RE.test(en) || seen.has(en.toLowerCase())) continue;
    seen.add(en.toLowerCase());
    out.places.push({ bn: String(p.bn).normalize('NFC').trim(), en, kind });
  }
  for (const k of Array.isArray(data.visual_keywords_en) ? data.visual_keywords_en : []) {
    if (out.keywords.length >= 6) break;
    const word = String(k ?? '').trim().toLowerCase();
    const words = word.split(/\s+/);
    if (!/^[a-z][a-z -]{2,30}$/.test(word) || words.length > 3 || GRAPHIC.test(word) || words.some((w) => ABSTRACT.has(w)) || out.keywords.includes(word)) continue;
    out.keywords.push(word);
  }
  return out;
}

/** One chat-completion call (JSON mode). Tries each configured model; auth/rate/network failures end the attempt quietly. */
export async function extractEntitiesWithLlm(article, deps = {}) {
  const env = deps.env ?? process.env;
  const key = (env.GROQ_API_KEY || env.GROQ_API_KEY_VAULT || '').trim();
  if (!key || /^(0|off|false|no)$/i.test(String(env.VIDEO_ENTITY_LLM ?? '').trim())) return null;
  const title = String(article.title_bn || '');
  const body = String(article.content_bn || '').slice(0, 1200);
  const doFetch = deps.fetch ?? globalThis.fetch;
  const models = String(env.VIDEO_ENTITY_MODELS || 'llama-3.1-8b-instant,llama-3.3-70b-versatile').split(',').map((m) => m.trim()).filter(Boolean);
  for (const model of models) {
    try {
      const res = await doFetch(GROQ_CHAT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, 'User-Agent': ENTITY_UA },
        body: JSON.stringify({ model, temperature: 0, max_tokens: 500, response_format: { type: 'json_object' },
          messages: withGuidelines([{ role: 'system', content: SYSTEM_PROMPT }, { role: 'user', content: `Title: ${title}\nText: ${body}` }]) }),
        signal: AbortSignal.timeout(deps.llmTimeoutMs ?? 15_000),
      });
      if (res.status === 400 || res.status === 404) continue; // model retired / JSON mode unsupported: try the next one
      if (!res.ok) return null;                                // 401/403/429/5xx: another model will not help
      const reply = (await res.json())?.choices?.[0]?.message?.content;
      return validateExtraction(reply, `${title}\n${body}`);
    } catch { return null; }
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------------
// 2. Person resolution through Wikidata
// ---------------------------------------------------------------------------------------------------------------------------
const HONORIFIC = new Set(['dr', 'mr', 'mrs', 'ms', 'prof', 'professor', 'sir', 'hon', 'president', 'minister', 'mp']);
export function normalizeName(name) {
  return String(name ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ')
    .split(/\s+/).filter((t) => t && !HONORIFIC.has(t)).join(' ');
}

const ROLE_DOMAINS = {
  politics: /politic|minister|president|prime|lawmaker|senator|congress|governor|mayor|leader|diplomat|party|speaker|chancellor|member of parliament|\bmp\b|statesman|activist|jurist|judge|lawyer/,
  sport: /footbal|soccer|cricket|batsman|batter|bowler|captain|player|athlete|coach|sprint|tennis|golf|boxer|swimmer|wrestler|olympic|racing|driver/,
  culture: /actor|actress|singer|musician|composer|director|filmmaker|artist|writer|author|poet|novelist|comedian|model|presenter|journalist|painter|dancer|rapper|producer/,
  science: /scientist|physic|astronom|research|professor|economist|engineer|doctor|physician|chemist|biolog|mathematic|inventor|academic|historian|philosopher/,
  business: /business|entrepreneur|ceo|founder|investor|billionaire|executive|banker|industrialist|chairman/,
};
const domainsOf = (text) => new Set(Object.entries(ROLE_DOMAINS).filter(([, re]) => re.test(String(text ?? '').toLowerCase())).map(([d]) => d));

/** Same-name guard: the story's role for the person must overlap with what Wikidata says they are; unknown -> only the very famous. */
export function roleCompatible(role, description, sitelinks) {
  const a = domainsOf(role); const b = domainsOf(description);
  if (a.size && b.size) return [...a].some((d) => b.has(d));
  return sitelinks >= 25;
}

const claimValues = (claims, property) => (claims?.[property] || []).filter((c) => c.rank !== 'deprecated')
  .sort((x, y) => (y.rank === 'preferred') - (x.rank === 'preferred')).map((c) => c.mainsnak?.datavalue?.value).filter((v) => v !== undefined);

/**
 * @returns {Promise<null|{qid:string, label:string, description:string, sitelinks:number, image:string|null, category:string|null}>}
 */
export async function resolvePerson(person, deps = {}) {
  const wanted = normalizeName(person.en);
  if (!wanted) return null;
  const single = !wanted.includes(' ');
  const search = await getJson(api(WIKIDATA, { action: 'wbsearchentities', search: person.en, language: 'en', uselang: 'en', type: 'item', limit: '7' }), deps);
  const ids = (search?.search || []).map((s) => s.id).filter((id) => /^Q\d+$/.test(id)).slice(0, 5);
  if (!ids.length) return null;
  const detail = await getJson(api(WIKIDATA, { action: 'wbgetentities', ids: ids.join('|'), props: 'labels|aliases|descriptions|sitelinks', languages: 'en' }), deps);
  const entities = detail?.entities ? (Array.isArray(detail.entities) ? detail.entities : Object.values(detail.entities)) : [];
  const minLinks = single ? 40 : 8;
  const ranked = entities.map((e) => {
    const names = [e.labels?.en?.value, ...(Array.isArray(e.aliases?.en) ? e.aliases.en.map((a) => a.value) : [])].filter(Boolean).map(normalizeName);
    const sitelinks = Object.keys(e.sitelinks || {}).length;
    return { id: e.id, label: e.labels?.en?.value || person.en, description: e.descriptions?.en?.value || '', sitelinks, exact: names.includes(wanted) };
  }).filter((e) => e.exact && e.sitelinks >= minLinks && roleCompatible(person.role, e.description, e.sitelinks))
    .sort((a, b) => b.sitelinks - a.sitelinks);
  for (const cand of ranked.slice(0, 2)) {
    const claim = async (property) => (await getJson(api(WIKIDATA, { action: 'wbgetclaims', entity: cand.id, property }), deps))?.claims;
    const instance = claimValues(await claim('P31'), 'P31').map((v) => v?.id);
    if (!instance.includes('Q5')) continue; // a human, not a band / film / fictional character that shares the name
    const [p18, p373] = await Promise.all([claim('P18'), claim('P373')]);
    return { qid: cand.id, label: cand.label, description: cand.description, sitelinks: cand.sitelinks,
      image: claimValues(p18, 'P18').find((v) => typeof v === 'string') ?? null,
      category: claimValues(p373, 'P373').find((v) => typeof v === 'string') ?? null };
  }
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------------
// 3. Portrait files from Commons
// ---------------------------------------------------------------------------------------------------------------------------
const IMAGE_MIME = /^image\/(jpeg|png)$/;
const MIN_PORTRAIT_WIDTH = 700;

function commonsImageCandidate(page, person, resolved, env) {
  const info = page.imageinfo?.[0];
  if (!info?.url || !IMAGE_MIME.test(String(info.mime || '')) || Number(info.width) < MIN_PORTRAIT_WIDTH) return null;
  const rights = commonsRights(info.extmetadata, env);
  if (!rights.ok) return null;
  const source = String(info.descriptionurl || '');
  if (!/^https:\/\/commons\.wikimedia\.org\//.test(source)) return null;
  const url = Number(info.width) > 1600 && info.thumburl ? info.thumburl : info.url;
  if (!/^https:\/\/upload\.wikimedia\.org\//.test(url)) return null;
  const hit = {
    provider: 'wikimedia-commons', kind: 'image', url, source_url: source,
    title: String(page.title || person.en).replace(/^File:/, '').slice(0, 160), description: resolved.description,
    author: rights.author, license: rights.license, license_url: rights.license_url || 'https://commons.wikimedia.org/wiki/Commons:Licensing',
    query: person.en, entity: { type: 'person', name: resolved.label, bn: person.bn, qid: resolved.qid, verified: true },
  };
  return hasAttribution(hit) ? hit : null;
}

/** Up to `limit` licensed portraits of a resolved person: the Wikidata portrait first, then name-matched category files. */
export async function portraitCandidates(person, resolved, deps = {}, { limit = 3 } = {}) {
  const env = deps.env ?? process.env;
  const info = { iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1600' };
  const out = [];
  if (resolved.image) {
    const data = await getJson(api(COMMONS, { action: 'query', titles: `File:${resolved.image}`, prop: 'imageinfo', ...info }), deps);
    for (const page of data?.query?.pages || []) { const hit = commonsImageCandidate(page, person, resolved, env); if (hit) out.push(hit); }
  }
  if (out.length < limit && resolved.category) {
    const data = await getJson(api(COMMONS, { action: 'query', generator: 'categorymembers', gcmtitle: `Category:${resolved.category}`, gcmtype: 'file', gcmlimit: '30', prop: 'imageinfo', ...info }), deps);
    const surname = normalizeName(person.en).split(' ').filter((t) => t.length >= 3).pop();
    const have = new Set(out.map((o) => o.url));
    for (const page of data?.query?.pages || []) {
      if (out.length >= limit) break;
      if (!surname || !normalizeName(page.title).includes(surname)) continue; // identity check by file name
      const hit = commonsImageCandidate(page, person, resolved, env);
      if (hit && !have.has(hit.url)) { have.add(hit.url); out.push(hit); }
    }
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------------
// 4. The visual brief
// ---------------------------------------------------------------------------------------------------------------------------
const SPACE_WORDS = new Set(['galaxy', 'andromeda', 'nebula', 'satellite', 'rocket', 'moon', 'lunar', 'mars', 'planet', 'astronaut', 'telescope', 'space', 'orbit',
  'solar', 'comet', 'asteroid', 'star', 'cosmos', 'iss', 'volcano', 'hurricane', 'cyclone', 'wildfire', 'glacier', 'aurora', 'eclipse']);

/**
 * @returns {Promise<{people:object[], places:object[], keywords:string[], portraits:object[], queries:string[], matchTokens:string[], space:boolean}>}
 */
export async function buildVisualBrief(article = {}, deps = {}) {
  const title = String(article.title_bn || article.title || '');
  const body = String(article.content_bn || article.body_bn || '');
  const geo = findGeoEntities(title, body, { limit: 3 });
  const llm = await extractEntitiesWithLlm({ title_bn: title, content_bn: body }, deps).catch(() => null);

  const places = [...geo];
  for (const p of llm?.places || []) if (places.length < 4 && !places.some((g) => g.en.toLowerCase() === p.en.toLowerCase())) places.push({ ...p, score: 0 });
  const keywords = llm?.keywords || [];
  const people = (llm?.people || []).slice(0, 2);

  const portraits = [];
  for (const person of people) {
    const resolved = await resolvePerson(person, deps).catch(() => null);
    if (!resolved) continue;
    const found = await portraitCandidates(person, resolved, deps, { limit: 3 }).catch(() => []);
    portraits.push(...found);
  }

  const queries = []; const add = (q) => { const s = String(q || '').replace(/\s+/g, ' ').trim().slice(0, 80); if (s && !queries.some((x) => x.toLowerCase() === s.toLowerCase())) queries.push(s); };
  for (const place of places.slice(0, 2)) placeQueries(place).slice(0, 2).forEach(add);
  keywords.slice(0, 4).forEach(add);
  if (places[0] && keywords[0]) add(`${places[0].en} ${keywords[0]}`);

  const matchTokens = [...new Set([...places.flatMap((p) => tokenize(p.en)), ...keywords.flatMap((k) => tokenize(k))])];
  const space = matchTokens.some((t) => SPACE_WORDS.has(t));
  return { people, places, keywords, portraits, queries: queries.slice(0, 8), matchTokens, space };
}
