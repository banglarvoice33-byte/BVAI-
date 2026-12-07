// Relevance of an English-described stock asset (title / tags) to the English search terms derived from a Bengali story.
// The Bengali taxonomy in visual-topics.mjs cannot score "otter river wildlife" tags, which is why most footage used to be
// rejected and the video fell back to a plain gradient. This is the second, deliberately strict path:
//   - the asset must have been fetched for a verified place / person / keyword of THIS story (it carries `match_tokens`),
//   - its own metadata must repeat at least one of them,
//   - and it must not look like a logo, map, flag, chart, cartoon or AI render.

const STOP = new Set(['the', 'and', 'for', 'with', 'from', 'into', 'over', 'near', 'view', 'new', 'old', 'big', 'small', 'day', 'night', 'free',
  'stock', 'photo', 'video', 'footage', 'image', 'hd', '4k', 'city', 'travel']);
// Not noise for this purpose: city/travel are kept OUT of the token set only so they cannot be the sole shared word.
const BAD = /\b(logo|flag|flags|map|maps|diagram|chart|graph|screenshot|poster|cartoon|illustration|vector|clipart|icon|infographic|banknote|stamp|coin|svg|wallpaper|ai[- ]generated|midjourney|stable diffusion|render(?:ing)?|3d|mockup|template|background text)\b/i;

/** Lower-case word stem good enough for English plurals: otters -> otter, cities -> city, glasses -> glass. */
export function stem(word) {
  let w = String(word || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if (w.length > 4 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 4 && /(ses|xes|zes|ches|shes)$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

export function tokenize(text) {
  return [...new Set(String(text || '').toLowerCase().split(/[^a-z0-9]+/).filter((t) => t.length >= 3 && !STOP.has(t)).map(stem))];
}

/** How many of the story's English terms the asset's own metadata repeats (0 = reject). */
export function englishMatchScore(asset) {
  const wanted = Array.isArray(asset?.match_tokens) ? asset.match_tokens.map(stem).filter(Boolean) : [];
  if (!wanted.length) return 0;
  const description = [asset.title, asset.description, ...(Array.isArray(asset.tags) ? asset.tags : [])].join(' ');
  if (BAD.test(description)) return 0;
  const have = new Set(tokenize(description));
  return wanted.reduce((n, t) => n + (have.has(t) ? 1 : 0), 0);
}
