/**
 * Content-aware open-media search for video B-roll / stills.
 *
 * Contract (consumed by generate-video.js + tests):
 *   - licenseOk(name) → boolean (CC0 / PD / plain CC BY only)
 *   - buildQueries({ title_bn, content_bn, category_key }) → { category, queries, topics, sensitive }
 *   - async *candidates(article) → stream of licensed media descriptors
 *   - download(candidate, file, fsModule?) → { bytes, sha256 }
 *
 * Providers: Wikimedia Commons · Pexels (PEXELS_API_KEY) · Pixabay (PIXABAY_API_KEY) · NASA Image & Video Library (space/earth stories)
 *
 * Order of candidates (see entity-media.mjs): verified portraits of named people -> footage of the named places/subjects
 * (English queries, strict English relevance) -> the original Bengali-topic queries. Sensitive stories get no media at all.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { licenseOk } from './media-license.mjs';
import { buildVisualBrief } from './entity-media.mjs';
import {
  findPrimaryTopics,
  financialOrSensitive,
  normalizeCategory,
  TOPIC_QUERIES,
} from './visual-topics.mjs';

const UA = 'BanglarVoiceVideoBot/1.0 (https://banglarvoice24news.com)';

/** Licence policy lives in media-license.mjs (CC0 / PD / plain CC BY; CC BY-SA only with VIDEO_ALLOW_CC_BY_SA=1). */
export { licenseOk };

export function buildQueries({ title_bn = '', content_bn = '', category_key = '' } = {}) {
  const title = String(title_bn || '');
  const content = String(content_bn || '');
  const haystack = `${title}\n${content}`;
  const category = normalizeCategory(category_key);
  const sensitive = financialOrSensitive(haystack);

  const ambiguous =
    /বিশ্বকাপ|world cup/i.test(haystack) &&
    !/ক্রিকেট|ফুটবল|cricket|football|soccer|champions league|চ্যাম্পিয়ন্স|চ্যাম্পিয়নস/i.test(haystack);
  if (ambiguous) {
    return { category, topics: [], queries: [], sensitive };
  }

  // Ranked topics: sport primary; rain is modifier; flood only on strong inundation words.
  const topics = findPrimaryTopics(haystack);
  const queries = [];
  const seen = new Set();

  const push = (q) => {
    const cleaned = String(q || '')
      .trim()
      .replace(/\s+/g, ' ')
      .slice(0, 80);
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    queries.push(cleaned);
  };

  const topicIds = new Set(topics.map((t) => t[0]));
  for (const [id] of topics) {
    for (const phrase of TOPIC_QUERIES[id] || []) push(phrase);
  }
  // Sport + rain: prefer wet-pitch / rain-delay imagery over generic city rain.
  if (topicIds.has('rain') && topicIds.has('cricket')) {
    push('wet cricket pitch');
    push('cricket rain delay stadium');
  }
  if (topicIds.has('rain') && topicIds.has('football')) {
    push('wet football pitch');
    push('rain football stadium');
  }

  if (!queries.length) {
    if (category === 'sports') push('sports stadium');
    else if (category === 'weather') push('monsoon rain street');
    else if (category === 'politics') push('parliament building');
    else if (category === 'economy') push('city business district');
    else if (category === 'health') push('hospital corridor');
  }

  while (queries.length > 11) queries.pop();
  if (queries.length) push('Bangladesh');

  return { category, topics, queries, sensitive };
}

// HTTP outcome per provider host. A 401/403/429 used to vanish here (getJson returned null), so "no footage" was
// unexplainable. Only the hostname is kept: API keys travel in the query string and must never reach a log.
const health = new Map();
function noteHealth(url, status, label) {
  try {
    const host = label || new URL(url).hostname.replace(/^www\./, '');
    const entry = health.get(host) || { ok: 0, failed: 0, last: '' };
    if (label) entry.last = status;
    else if (status >= 200 && status < 300) entry.ok++;
    else { entry.failed++; entry.last = status ? `HTTP ${status}` : 'network error'; }
    health.set(host, entry);
  } catch { /* an unparsable URL is not worth failing a search for */ }
}
/** One line for the render log, e.g. "pixabay.com: 0 ok, 4 failed (last HTTP 429); pexels.com: no API key". */
export function searchHealthSummary() {
  return [...health].map(([host, e]) => (e.ok || e.failed ? `${host}: ${e.ok} ok${e.failed ? `, ${e.failed} failed (last ${e.last})` : ''}` : `${host}: ${e.last}`)).join('; ') || 'no provider request made';
}

async function getJson(url, headers = {}) {
  let res;
  try {
    res = await fetch(url, {
      headers: { Accept: 'application/json', 'User-Agent': UA, ...headers },
      signal: AbortSignal.timeout(20_000),
    });
  } catch (error) { noteHealth(url, 0); throw error; }
  noteHealth(url, res.status);
  if (!res.ok) return null;
  try {
    return await res.json();
  } catch {
    return null;
  }
}

function candidate({
  provider,
  kind,
  url,
  source_url,
  title,
  author,
  license,
  license_url,
  query,
  description,
  tags,
}) {
  if (!url || !source_url || !licenseOk(license)) return null;
  return {
    ...(description ? { description: String(description).slice(0, 400) } : {}),
    ...(Array.isArray(tags) && tags.length ? { tags: tags.slice(0, 12).map((t) => String(t).slice(0, 40)) } : {}),
    provider,
    kind: kind === 'video' ? 'video' : 'image',
    url,
    source_url,
    title: String(title || query || 'open media').slice(0, 160),
    author: String(author || provider).slice(0, 120),
    license: String(license),
    license_url: String(license_url || ''),
    query: String(query || ''),
  };
}

async function* fromWikimedia(query, { video = true, image = true } = {}) {
  const searches = [];
  if (video) searches.push(`${query} filetype:video`);
  if (image) searches.push(`${query} filetype:bitmap`);

  for (const gsrsearch of searches) {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      generator: 'search',
      gsrnamespace: '6',
      gsrsearch,
      gsrlimit: '8',
      prop: 'imageinfo',
      iiprop: 'url|size|extmetadata|mime',
      origin: '*',
    });
    const data = await getJson(`https://commons.wikimedia.org/w/api.php?${params}`);
    for (const page of data?.query?.pages || []) {
      const info = page.imageinfo?.[0];
      if (!info?.url) continue;
      const meta = info.extmetadata || {};
      const license = String(meta.LicenseShortName?.value || '').replace(/<[^>]+>/g, '').trim();
      const license_url = String(meta.LicenseUrl?.value || '').trim();
      const author = String(meta.Artist?.value || page.title || 'Wikimedia')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 120);
      const mime = String(info.mime || '');
      const isVideo = mime.startsWith('video/') || /\.(webm|ogv|mp4)$/i.test(info.url);
      const hit = candidate({
        provider: 'wikimedia-commons',
        kind: isVideo ? 'video' : 'image',
        url: info.url,
        source_url: info.descriptionurl || `https://commons.wikimedia.org/wiki/${encodeURIComponent(page.title || '')}`,
        title: page.title || query,
        author,
        license,
        license_url,
        query,
      });
      if (hit) yield hit;
    }
  }
}

async function* fromPexels(query) {
  const key = process.env.PEXELS_API_KEY || '';
  if (!key) { noteHealth('', 'no API key', 'pexels.com'); return; }

  const vdata = await getJson(
    `https://api.pexels.com/v1/videos/search?query=${encodeURIComponent(query)}&per_page=6&orientation=landscape`,
    { Authorization: key },
  );
  for (const v of vdata?.videos || []) {
    const files = [...(v.video_files || [])].sort((a, b) => (b.width || 0) - (a.width || 0));
    const file = files.find((f) => (f.width || 0) >= 640 && (f.file_type || '').includes('mp4')) || files[0];
    if (!file?.link) continue;
    const hit = candidate({
      provider: 'pexels',
      kind: 'video',
      url: file.link,
      source_url: v.url || `https://www.pexels.com/video/${v.id}/`,
      title: v.user?.name ? `${query} — ${v.user.name}` : query,
      author: v.user?.name || 'Pexels',
      license: 'CC0',
      license_url: 'https://www.pexels.com/license/',
      query,
    });
    if (hit) yield hit;
  }

  const pdata = await getJson(
    `https://api.pexels.com/v1/search?query=${encodeURIComponent(query)}&per_page=4&orientation=landscape`,
    { Authorization: key },
  );
  for (const p of pdata?.photos || []) {
    const url = p.src?.large2x || p.src?.large || p.src?.original;
    if (!url) continue;
    const hit = candidate({
      provider: 'pexels',
      kind: 'image',
      url,
      source_url: p.url || `https://www.pexels.com/photo/${p.id}/`,
      title: p.alt || query,
      author: p.photographer || 'Pexels',
      license: 'CC0',
      license_url: 'https://www.pexels.com/license/',
      query,
    });
    if (hit) yield hit;
  }
}

async function* fromPixabay(query) {
  const key = process.env.PIXABAY_API_KEY || '';
  if (!key) { noteHealth('', 'no API key', 'pixabay.com'); return; }

  const vdata = await getJson(
    `https://pixabay.com/api/videos/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&per_page=6`,
  );
  for (const v of vdata?.hits || []) {
    const vids = v.videos || {};
    const pick = vids.medium || vids.small || vids.large || vids.tiny;
    if (!pick?.url) continue;
    const hit = candidate({
      provider: 'pixabay',
      kind: 'video',
      url: pick.url,
      source_url: v.pageURL || `https://pixabay.com/videos/id-${v.id}/`,
      title: v.tags || query,
      author: v.user || 'Pixabay',
      license: 'CC0',
      license_url: 'https://pixabay.com/service/license/',
      query,
    });
    if (hit) yield hit;
  }

  const idata = await getJson(
    `https://pixabay.com/api/?key=${encodeURIComponent(key)}&q=${encodeURIComponent(query)}&image_type=photo&per_page=4`,
  );
  for (const p of idata?.hits || []) {
    const url = p.largeImageURL || p.webformatURL;
    if (!url) continue;
    const hit = candidate({
      provider: 'pixabay',
      kind: 'image',
      url,
      source_url: p.pageURL || `https://pixabay.com/photos/id-${p.id}/`,
      title: p.tags || query,
      author: p.user || 'Pixabay',
      license: 'CC0',
      license_url: 'https://pixabay.com/service/license/',
      query,
    });
    if (hit) yield hit;
  }
}

/**
 * NASA Image and Video Library (no key). US-government work is public domain, but third-party material (ESA, universities,
 * photographers) is credited in `secondary_creator` / the description and keeps its own copyright, so only NASA-credited items
 * pass. Stills use the ~medium rendition (1024 px); video needs one extra call for the file list and takes a small mp4.
 */
async function* fromNasa(query) {
  const data = await getJson(`https://images-api.nasa.gov/search?q=${encodeURIComponent(query)}&media_type=image,video&page_size=8`);
  let videos = 0;
  for (const item of data?.collection?.items || []) {
    const d = item?.data?.[0];
    if (!d?.nasa_id || !/^[\w.~-]{3,120}$/.test(d.nasa_id)) continue;
    if (d.secondary_creator && !/nasa/i.test(d.secondary_creator)) continue;
    if (/©|\(c\)|copyright/i.test(`${d.description || ''} ${d.description_508 || ''}`)) continue;
    const page = `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`;
    const common = {
      provider: 'nasa', source_url: page, title: d.title || query, description: d.description_508 || d.description || '',
      tags: Array.isArray(d.keywords) ? d.keywords : [], author: d.photographer || (d.center ? `NASA/${d.center}` : 'NASA'),
      license: 'Public domain (NASA)', license_url: 'https://www.nasa.gov/nasa-brand-center/images-and-media/', query,
    };
    if (d.media_type === 'image') {
      const thumb = item.links?.find((l) => l.render === 'image')?.href;
      if (!thumb || !/^https:\/\/images-assets\.nasa\.gov\//.test(thumb)) continue;
      const hit = candidate({ ...common, kind: 'image', url: thumb.replace(/~thumb\.(jpg|jpeg|png)$/i, '~medium.$1') });
      if (hit) yield hit;
    } else if (d.media_type === 'video' && videos < 3) {
      videos += 1;
      const files = await getJson(`https://images-api.nasa.gov/asset/${encodeURIComponent(d.nasa_id)}`);
      const hrefs = (files?.collection?.items || []).map((f) => String(f.href || '').replace(/^http:/, 'https:'));
      const mp4 = hrefs.find((h) => /~medium\.mp4$/i.test(h)) || hrefs.find((h) => /~mobile\.mp4$/i.test(h)) || hrefs.find((h) => /~small\.mp4$/i.test(h));
      if (!mp4 || !/^https:\/\/images-assets\.nasa\.gov\//.test(mp4)) continue;
      const hit = candidate({ ...common, kind: 'video', url: mp4 });
      if (hit) yield hit;
    }
  }
}

/** One provider's outage or malformed reply must never end the whole search (it used to abort every remaining provider). */
async function* safely(iterable, label) {
  try { yield* iterable; } catch (error) { console.warn(`   ⚠️ ${label} skipped: ${String(error?.message || error).slice(0, 100)}`); }
}

/** Resolves to `fallback` instead of waiting past `ms`; the timer never keeps the process alive. */
async function within(promise, ms, fallback = null) {
  let timer;
  try { return await Promise.race([promise, new Promise((resolve) => { timer = setTimeout(() => resolve(fallback), ms); timer.unref?.(); })]); } finally { clearTimeout(timer); }
}

export async function* candidates(article = {}, deps = {}) {
  const brief = buildQueries({
    title_bn: article.title_bn || article.title || '',
    content_bn: article.content_bn || article.body_bn || '',
    category_key: article.category_key || article.category || '',
  });

  if (brief.sensitive) return;

  const seenUrl = new Set();
  const fresh = (hit) => {
    if (!hit || seenUrl.has(hit.url)) return false;
    seenUrl.add(hit.url);
    return true;
  };

  // 1. Entity-aware stage: verified portraits first, then footage of the places / subjects the story names. A failure or timeout
  //    here only means "no entity media"; the topic stage below still runs exactly as before.
  const entityOn = !/^(0|off|false|no)$/i.test(String(process.env.VIDEO_ENTITY_MEDIA ?? '').trim());
  const visual = entityOn
    ? await within(buildVisualBrief(article, deps).catch(() => null), Number(process.env.VIDEO_ENTITY_BUDGET_MS || 25_000))
    : null;
  if (visual) {
    for (const hit of visual.portraits) if (fresh(hit)) yield hit;
    const providers = [['commons', fromWikimedia], ['pexels', fromPexels], ['pixabay', fromPixabay], ...(visual.space ? [['nasa', fromNasa]] : [])];
    for (const query of visual.queries) {
      for (const [label, provider] of providers) {
        for await (const hit of safely(provider(query), label)) {
          // match_tokens = the story's own English terms; rankVisuals only accepts the asset if its metadata repeats one.
          if (fresh(hit)) yield { ...hit, match_tokens: visual.matchTokens };
        }
      }
    }
  }

  // 2. Original Bengali-topic stage (unchanged behaviour).
  for (const query of brief.queries) {
    for (const [label, provider] of [['commons', fromWikimedia], ['pexels', fromPexels], ['pixabay', fromPixabay]]) {
      for await (const hit of safely(provider(query), label)) if (fresh(hit)) yield hit;
    }
  }
}

export async function download(candidate, file, fsModule = fs) {
  const maxBytes = Number(process.env.VIDEO_MEDIA_MAX_BYTES || 18 * 1024 * 1024);
  const res = await fetch(candidate.url, {
    headers: { 'User-Agent': UA, Accept: '*/*' },
    signal: AbortSignal.timeout(45_000),
    redirect: 'follow',
  });
  if (!res.ok) throw new Error(`download_http_${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 1024) throw new Error('download_too_small');
  if (buf.length > maxBytes) throw new Error('download_too_large');
  const sha256 = createHash('sha256').update(buf).digest('hex');
  fsModule.writeFileSync(file, buf, { mode: 0o600 });
  return { bytes: buf.length, sha256 };
}
