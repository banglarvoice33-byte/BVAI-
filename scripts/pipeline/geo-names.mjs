// Deterministic Bengali -> English place dictionary used to find *real footage of the place a story names*.
// No network, no model: a country or city written in the Bengali article is matched here, so the common "story is about Malaysia"
// case never depends on an LLM or an API being available.
//
// kind: country | city | landmark | region. Ambiguous names (জর্জিয়া = country or US state, ওয়াশিংটন = city or state, কঙ্গো = two
// countries) are either absent or mapped to the safer, more common reading.

/** [bengali spellings (every accepted variant), english name, kind] */
const ROWS = [
  // South Asia
  [['বাংলাদেশ'], 'Bangladesh', 'country'], [['ভারত'], 'India', 'country'], [['পাকিস্তান'], 'Pakistan', 'country'],
  [['শ্রীলঙ্কা'], 'Sri Lanka', 'country'], [['নেপাল'], 'Nepal', 'country'], [['ভুটান'], 'Bhutan', 'country'],
  [['মালদ্বীপ'], 'Maldives', 'country'], [['আফগানিস্তান'], 'Afghanistan', 'country'],
  // South-East / East Asia
  [['মিয়ানমার', 'বার্মা'], 'Myanmar', 'country'], [['থাইল্যান্ড'], 'Thailand', 'country'], [['মালয়েশিয়া'], 'Malaysia', 'country'],
  [['সিঙ্গাপুর'], 'Singapore', 'country'], [['ইন্দোনেশিয়া'], 'Indonesia', 'country'], [['ফিলিপাইন'], 'Philippines', 'country'],
  [['ভিয়েতনাম'], 'Vietnam', 'country'], [['কম্বোডিয়া'], 'Cambodia', 'country'], [['লাওস'], 'Laos', 'country'],
  [['চীন'], 'China', 'country'], [['জাপান'], 'Japan', 'country'], [['দক্ষিণ কোরিয়া'], 'South Korea', 'country'],
  [['উত্তর কোরিয়া'], 'North Korea', 'country'], [['তাইওয়ান'], 'Taiwan', 'country'], [['হংকং'], 'Hong Kong', 'region'],
  [['মঙ্গোলিয়া'], 'Mongolia', 'country'], [['কাজাখস্তান'], 'Kazakhstan', 'country'], [['উজবেকিস্তান'], 'Uzbekistan', 'country'],
  // Middle East
  [['ইরান'], 'Iran', 'country'], [['ইরাক'], 'Iraq', 'country'], [['সিরিয়া'], 'Syria', 'country'], [['তুরস্ক'], 'Turkey', 'country'],
  [['ইসরায়েল', 'ইসরাইল'], 'Israel', 'country'], [['ফিলিস্তিন'], 'Palestine', 'country'], [['জর্ডান'], 'Jordan', 'country'],
  [['লেবানন'], 'Lebanon', 'country'], [['সৌদি আরব'], 'Saudi Arabia', 'country'], [['সংযুক্ত আরব আমিরাত'], 'United Arab Emirates', 'country'],
  [['কাতার'], 'Qatar', 'country'], [['কুয়েত'], 'Kuwait', 'country'], [['ওমান'], 'Oman', 'country'], [['বাহরাইন'], 'Bahrain', 'country'],
  [['ইয়েমেন'], 'Yemen', 'country'],
  // Africa
  [['মিসর', 'মিশর'], 'Egypt', 'country'], [['লিবিয়া'], 'Libya', 'country'], [['সুদান'], 'Sudan', 'country'], [['ইথিওপিয়া'], 'Ethiopia', 'country'],
  [['কেনিয়া'], 'Kenya', 'country'], [['নাইজেরিয়া'], 'Nigeria', 'country'], [['ঘানা'], 'Ghana', 'country'],
  [['দক্ষিণ আফ্রিকা'], 'South Africa', 'country'], [['মরক্কো'], 'Morocco', 'country'], [['আলজেরিয়া'], 'Algeria', 'country'],
  [['তিউনিসিয়া'], 'Tunisia', 'country'], [['তানজানিয়া'], 'Tanzania', 'country'], [['উগান্ডা'], 'Uganda', 'country'],
  // Americas
  [['যুক্তরাষ্ট্র'], 'United States', 'country'], [['কানাডা'], 'Canada', 'country'], [['মেক্সিকো'], 'Mexico', 'country'],
  [['ব্রাজিল'], 'Brazil', 'country'], [['আর্জেন্টিনা'], 'Argentina', 'country'], [['চিলি'], 'Chile', 'country'],
  [['কলম্বিয়া'], 'Colombia', 'country'], [['পেরু'], 'Peru', 'country'], [['ভেনেজুয়েলা'], 'Venezuela', 'country'],
  [['ইকুয়েডর', 'ইকুয়েডোর'], 'Ecuador', 'country'], [['কিউবা'], 'Cuba', 'country'],
  // Europe / Oceania
  [['যুক্তরাজ্য', 'ব্রিটেন'], 'United Kingdom', 'country'], [['ইংল্যান্ড'], 'England', 'country'], [['স্কটল্যান্ড'], 'Scotland', 'country'],
  [['ওয়েলস'], 'Wales', 'country'], [['আয়ারল্যান্ড'], 'Ireland', 'country'], [['ফ্রান্স'], 'France', 'country'], [['জার্মানি'], 'Germany', 'country'],
  [['ইতালি'], 'Italy', 'country'], [['স্পেন'], 'Spain', 'country'], [['পর্তুগাল'], 'Portugal', 'country'],
  [['নেদারল্যান্ডস'], 'Netherlands', 'country'], [['বেলজিয়াম'], 'Belgium', 'country'], [['সুইজারল্যান্ড'], 'Switzerland', 'country'],
  [['অস্ট্রিয়া'], 'Austria', 'country'], [['সুইডেন'], 'Sweden', 'country'], [['নরওয়ে'], 'Norway', 'country'], [['ডেনমার্ক'], 'Denmark', 'country'],
  [['ফিনল্যান্ড'], 'Finland', 'country'], [['আইসল্যান্ড'], 'Iceland', 'country'], [['পোল্যান্ড'], 'Poland', 'country'],
  [['ইউক্রেন'], 'Ukraine', 'country'], [['রাশিয়া'], 'Russia', 'country'], [['গ্রিস'], 'Greece', 'country'], [['হাঙ্গেরি'], 'Hungary', 'country'],
  [['চেক প্রজাতন্ত্র'], 'Czech Republic', 'country'], [['রোমানিয়া'], 'Romania', 'country'], [['সার্বিয়া'], 'Serbia', 'country'],
  [['অস্ট্রেলিয়া'], 'Australia', 'country'], [['নিউজিল্যান্ড'], 'New Zealand', 'country'], [['ফিজি'], 'Fiji', 'country'],
  [['ইউরোপ'], 'Europe', 'region'],
  // Cities
  [['ঢাকা'], 'Dhaka', 'city'], [['চট্টগ্রাম'], 'Chittagong', 'city'], [['সিলেট'], 'Sylhet', 'city'], [['রাজশাহী'], 'Rajshahi', 'city'],
  [['খুলনা'], 'Khulna', 'city'], [['কক্সবাজার'], "Cox's Bazar", 'city'], [['দিল্লি', 'দিল্লী'], 'Delhi', 'city'], [['মুম্বাই'], 'Mumbai', 'city'],
  [['কলকাতা'], 'Kolkata', 'city'], [['করাচি'], 'Karachi', 'city'], [['ইসলামাবাদ'], 'Islamabad', 'city'], [['কাঠমান্ডু'], 'Kathmandu', 'city'],
  [['বেইজিং'], 'Beijing', 'city'], [['সাংহাই'], 'Shanghai', 'city'], [['টোকিও'], 'Tokyo', 'city'], [['সিউল'], 'Seoul', 'city'],
  [['ব্যাংকক'], 'Bangkok', 'city'], [['কুয়ালালামপুর'], 'Kuala Lumpur', 'city'], [['জাকার্তা'], 'Jakarta', 'city'], [['দুবাই'], 'Dubai', 'city'],
  [['রিয়াদ'], 'Riyadh', 'city'], [['মক্কা'], 'Mecca', 'city'], [['মদিনা'], 'Medina', 'city'], [['জেরুজালেম'], 'Jerusalem', 'city'],
  [['তেহরান'], 'Tehran', 'city'], [['ইস্তাম্বুল'], 'Istanbul', 'city'], [['আঙ্কারা'], 'Ankara', 'city'], [['কায়রো'], 'Cairo', 'city'],
  [['লন্ডন'], 'London', 'city'], [['প্যারিস'], 'Paris', 'city'], [['বার্লিন'], 'Berlin', 'city'], [['রোম'], 'Rome', 'city'],
  [['মাদ্রিদ'], 'Madrid', 'city'], [['মস্কো'], 'Moscow', 'city'], [['নিউইয়র্ক', 'নিউ ইয়র্ক'], 'New York City', 'city'],
  [['ওয়াশিংটন'], 'Washington, D.C.', 'city'], [['লস অ্যাঞ্জেলেস'], 'Los Angeles', 'city'], [['টরন্টো'], 'Toronto', 'city'],
  [['সিডনি'], 'Sydney', 'city'],
  // Landmarks / nature
  [['আয়া সোফিয়া'], 'Hagia Sophia', 'landmark'], [['ব্লু মস্ক'], 'Blue Mosque Istanbul', 'landmark'], [['তাজমহল'], 'Taj Mahal', 'landmark'],
  [['আইফেল টাওয়ার'], 'Eiffel Tower', 'landmark'], [['বিগ বেন'], 'Big Ben', 'landmark'], [['সুন্দরবন'], 'Sundarbans', 'landmark'],
  [['মাউন্ট এভারেস্ট', 'এভারেস্ট'], 'Mount Everest', 'landmark'], [['হিমালয়'], 'Himalayas', 'landmark'], [['সাহারা'], 'Sahara', 'landmark'],
];

/** Case endings Bengali attaches to a place noun: -র -ের -য় -য়ের -য়ে -ে -তে -কে, optionally followed by -ও/-ই. */
const SUFFIX = '(?:র|ের|য়ের|য়ে|য়|ে|তে|কে)?(?:ও|ই)?';
const BN = '\\u0980-\\u09FF';
const norm = (s) => String(s ?? '').normalize('NFC').replace(/\s+/g, ' ');
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Flattened (spelling -> entry), longest spelling first so "দক্ষিণ কোরিয়া"-style multi-word names win over their parts. */
const ENTRIES = ROWS.flatMap(([spellings, en, kind]) => spellings.map((bn) => ({ bn: norm(bn), en, kind })))
  .sort((a, b) => b.bn.length - a.bn.length);
const PATTERNS = ENTRIES.map((entry) => ({
  ...entry,
  // The name must not be glued to other Bengali letters on either side. That is what keeps "ভারতীয় মহাসাগর" (Indian Ocean)
  // from being read as India, and "কাতারে" style suffixes working. A following "মহাসাগর" (ocean) is rejected explicitly.
  re: new RegExp(`(?<![${BN}])${escapeRe(entry.bn)}${SUFFIX}(?![${BN}])(?!\\s*মহাসাগর)`, 'gu'),
}));

/**
 * Places named in a Bengali text, most relevant first. A mention in the title counts triple; the result is bounded by `limit`.
 * @returns {{bn:string,en:string,kind:string,score:number}[]}
 */
export function findGeoEntities(title = '', body = '', { limit = 3 } = {}) {
  const t = norm(title); const b = norm(body).slice(0, 2500);
  const found = new Map();
  let consumedTitle = t; let consumedBody = b;
  for (const p of PATTERNS) {
    const inTitle = [...consumedTitle.matchAll(p.re)].length;
    const inBody = [...consumedBody.matchAll(p.re)].length;
    if (!inTitle && !inBody) continue;
    // Blank the matched span so a shorter name inside it ("কোরিয়া" in "দক্ষিণ কোরিয়া") is not counted again.
    consumedTitle = consumedTitle.replace(p.re, ' '); consumedBody = consumedBody.replace(p.re, ' ');
    const score = inTitle * 3 + inBody;
    const prior = found.get(p.en);
    found.set(p.en, { bn: p.bn, en: p.en, kind: p.kind, score: (prior?.score || 0) + score });
  }
  return [...found.values()].sort((a, b) => b.score - a.score).slice(0, limit);
}

/** Stock-footage search phrases per place kind (generic enough to return scenery, specific enough to stay in the right place). */
export function placeQueries({ en, kind }) {
  switch (kind) {
    case 'country': return [`${en} cityscape`, `${en} landscape`, `${en} aerial`];
    case 'city': return [`${en} skyline`, `${en} street`, en];
    case 'landmark': return [en, `${en} architecture`];
    default: return [en, `${en} landscape`];
  }
}

export const GEO_ENTRY_COUNT = ENTRIES.length;
