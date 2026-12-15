// One licence policy for every automated media source (Wikimedia Commons, stock APIs, NASA).
//
// Default is the conservative subset: CC0, public domain, plain CC BY. ShareAlike (CC BY-SA) is OFF by default: the video's own
// licence would arguably have to follow the photo's, which an automated newsroom cannot guarantee. Wikipedia portraits are often
// CC BY-SA, so VIDEO_ALLOW_CC_BY_SA=1 widens person-portrait supply once the operator has accepted that risk; the credit strip
// printed on screen always names author and licence either way.
//
// Never allowed: NC, ND, GFDL, "fair use" (the usual Wikipedia infobox portrait), anything flagged NonFree, trademarked/insignia.

export const shareAlikeAllowed = (env = process.env) => /^(1|on|true|yes)$/i.test(String(env.VIDEO_ALLOW_CC_BY_SA ?? '').trim());

/** @param {string} name licence short name as published by the provider ("CC BY 4.0", "Public domain (NASA)", ...) */
export function licenseOk(name, env = process.env) {
  const n = String(name || '').trim();
  if (!n) return false;
  if (/^CC0(?:\s*1\.0)?$/i.test(n)) return true;
  if (/^PDM(?:\s*1\.0)?$/i.test(n)) return true;
  if (/public domain/i.test(n)) return true;
  const plain = n.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^CC BY(?: \d\.\d)?$/i.test(plain)) return true;
  if (shareAlikeAllowed(env) && /^CC BY SA(?: \d\.\d)?$/i.test(plain)) return true;
  return false;
}

export const stripHtml = (value) => String(value ?? '')
  .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'")
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+/g, ' ').trim();

/**
 * Rights decision for one Wikimedia Commons `extmetadata` object.
 * @returns {{ok:boolean, license:string, license_url:string, author:string, reason?:string}}
 */
export function commonsRights(meta = {}, env = process.env) {
  const license = stripHtml(meta.LicenseShortName?.value);
  const license_url = String(meta.LicenseUrl?.value || '').trim().replace(/^http:/, 'https:');
  const author = stripHtml(meta.Artist?.value).slice(0, 120);
  const fail = (reason) => ({ ok: false, license, license_url, author, reason });
  if (String(meta.NonFree?.value || '').toLowerCase() === 'true') return fail('non_free');
  if (/trademark|insignia/i.test(stripHtml(meta.Restrictions?.value))) return fail('restricted');
  if (!licenseOk(license, env)) return fail('licence_not_allowed');
  if (!author) return fail('no_author'); // attribution is a legal requirement for CC BY and a courtesy for the rest
  return { ok: true, license, license_url, author };
}

const https = (value) => { try { return new URL(String(value)).protocol === 'https:'; } catch { return false; } };

/** An asset may be used on screen only with a named author, a licence, and https links to both the source and the licence. */
export function hasAttribution(asset) {
  return Boolean(asset?.author?.trim() && asset?.license?.trim() && https(asset?.source_url) && https(asset?.license_url || asset?.source_url));
}
