// Canonical public origin. NEXT_PUBLIC_SITE_URL wins when set; otherwise the production domain.
// VERCEL_URL / VERCEL_PROJECT_PRODUCTION_URL are deliberately NOT used: they are *.vercel.app addresses, and putting those
// in canonical links, sitemaps, RSS and Open Graph data splits search ranking between two hosts.
export const CANONICAL_SITE_URL = 'https://banglarvoice24news.com';
export function canonicalSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) {
    try {
      const url = new URL(configured.trim());
      if (url.protocol === 'https:' && !url.username && !url.password && !/\.vercel\.app$/i.test(url.hostname)) return url.origin;
    } catch { /* ignore malformed configuration */ }
  }
  return CANONICAL_SITE_URL;
}
