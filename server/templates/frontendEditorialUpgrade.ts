/**
 * Phase 1 — World-Class Editorial UI/UX & Edge Performance (Zero-CLS · WCAG AAA · Resilient Realtime)
 * Targets inside arch-review-20261214/frontend/:
 *   - lib/json-ld.ts (isomorphic server + client safe)
 *   - lib/swr-cache.ts
 *   - styles/globals.css
 *   - components/breaking-marquee.tsx
 *   - components/hero-bento.tsx
 *   - components/live-blog.tsx
 *   - components/video-hub.tsx
 */

export function buildJsonLdTs(): string {
  return `import { z } from 'zod';

export const EDGE_SWR_HEADERS: Record<string, string> = {
  'Cache-Control': 'public, max-age=15, s-maxage=30, stale-while-revalidate=300, stale-if-error=86400',
  'CDN-Cache-Control': 'max-age=30, stale-while-revalidate=300, stale-if-error=86400',
  Vary: 'Accept-Encoding, Accept-Language',
};

export const NewsArticleJsonLdSchema = z.object({
  '@context': z.literal('https://schema.org'),
  '@type': z.literal('NewsArticle'),
  headline: z.string().min(1).max(200),
  description: z.string().min(1),
  datePublished: z.string().min(1).optional(),
  dateModified: z.string().min(1).optional(),
  inLanguage: z.string().min(2),
  articleSection: z.string().min(1),
  author: z.object({
    '@type': z.enum(['Organization', 'Person']),
    name: z.string().min(1),
  }),
  publisher: z.object({
    '@type': z.literal('NewsMediaOrganization'),
    name: z.string().min(1),
    alternateName: z.string().optional(),
    logo: z.object({
      '@type': z.literal('ImageObject'),
      url: z.string().url(),
    }),
  }),
  mainEntityOfPage: z.object({
    '@type': z.literal('WebPage'),
    '@id': z.string().url(),
  }),
  image: z.array(z.string().url()).optional(),
});

export type NewsArticleJsonLd = z.infer<typeof NewsArticleJsonLdSchema>;

export const BroadcastEventJsonLdSchema = z.object({
  '@context': z.literal('https://schema.org'),
  '@type': z.literal('BroadcastEvent'),
  name: z.string().min(1),
  description: z.string().min(1).optional(),
  isLiveBroadcast: z.boolean(),
  startDate: z.string().min(1).optional(),
  endDate: z.string().min(1).optional(),
  inLanguage: z.string().min(2),
  videoFormat: z.string().min(1).optional(),
  publishedOn: z.object({
    '@type': z.literal('BroadcastService'),
    name: z.string().min(1),
    broadcastDisplayName: z.string().min(1),
    broadcaster: z.object({
      '@type': z.literal('NewsMediaOrganization'),
      name: z.string().min(1),
      url: z.string().url(),
    }),
  }),
  workFeatured: z
    .object({
      '@type': z.literal('VideoObject'),
      name: z.string().min(1),
      embedUrl: z.string().url().optional(),
      contentUrl: z.string().url().optional(),
      thumbnailUrl: z.array(z.string().url()).optional(),
      uploadDate: z.string().min(1).optional(),
    })
    .optional(),
});

export type BroadcastEventJsonLd = z.infer<typeof BroadcastEventJsonLdSchema>;

export function validateNewsArticleJsonLd(doc: unknown) {
  return NewsArticleJsonLdSchema.safeParse(doc);
}

export function validateBroadcastEventJsonLd(doc: unknown) {
  return BroadcastEventJsonLdSchema.safeParse(doc);
}

export function buildNewsArticleJsonLd(input: {
  siteUrl: string;
  slug: string;
  headline: string;
  description?: string;
  datePublished?: string;
  dateModified?: string;
  authorName?: string;
  imageUrl?: string;
  section?: string;
  language?: string;
}): NewsArticleJsonLd {
  const base = input.siteUrl.replace(/\\/+$/, '');
  const candidate: NewsArticleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline: input.headline.trim().slice(0, 200),
    description: (input.description || input.headline).trim(),
    datePublished: input.datePublished || undefined,
    dateModified: input.dateModified || input.datePublished || undefined,
    inLanguage: input.language || 'bn-BD',
    articleSection: input.section || 'News',
    author: {
      '@type': 'Organization',
      name: input.authorName || 'বাংলার ভয়েস ডেস্ক',
    },
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: 'বাংলার ভয়েস',
      alternateName: 'Banglar Voice',
      logo: {
        '@type': 'ImageObject',
        url: \`\${base}/banglar-voice-logo.png\`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': \`\${base}/article/\${encodeURIComponent(input.slug)}\`,
    },
    image: input.imageUrl ? [input.imageUrl] : undefined,
  };
  return NewsArticleJsonLdSchema.parse(candidate);
}

export function buildBroadcastEventJsonLd(input: {
  siteUrl: string;
  name: string;
  description?: string;
  isLiveBroadcast: boolean;
  startDate?: string;
  endDate?: string;
  language?: string;
  embedUrl?: string;
  contentUrl?: string;
  thumbnailUrl?: string;
}): BroadcastEventJsonLd {
  const base = input.siteUrl.replace(/\\/+$/, '');
  const candidate: BroadcastEventJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BroadcastEvent',
    name: input.name.trim(),
    description: input.description?.trim() || undefined,
    isLiveBroadcast: input.isLiveBroadcast,
    startDate: input.startDate || undefined,
    endDate: input.endDate || undefined,
    inLanguage: input.language || 'bn-BD',
    videoFormat: 'HD 1080p',
    publishedOn: {
      '@type': 'BroadcastService',
      name: 'Banglar Voice TV',
      broadcastDisplayName: 'বাংলার ভয়েস লাইভ টিভি',
      broadcaster: {
        '@type': 'NewsMediaOrganization',
        name: 'বাংলার ভয়েস',
        url: base,
      },
    },
    workFeatured:
      input.embedUrl || input.contentUrl
        ? {
            '@type': 'VideoObject',
            name: input.name.trim(),
            embedUrl: input.embedUrl || undefined,
            contentUrl: input.contentUrl || undefined,
            thumbnailUrl: input.thumbnailUrl ? [input.thumbnailUrl] : undefined,
            uploadDate: input.startDate || undefined,
          }
        : undefined,
  };
  return BroadcastEventJsonLdSchema.parse(candidate);
}
`;
}

export function buildSwrCacheTs(): string {
  return `'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
export {
  EDGE_SWR_HEADERS,
  NewsArticleJsonLdSchema,
  BroadcastEventJsonLdSchema,
  validateNewsArticleJsonLd,
  validateBroadcastEventJsonLd,
  buildNewsArticleJsonLd,
  buildBroadcastEventJsonLd,
  type NewsArticleJsonLd,
  type BroadcastEventJsonLd,
} from './json-ld';

type CacheEntry<T> = {
  data: T;
  ts: number;
};

const memoryStore = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export function clearSwrDedupeCache() {
  memoryStore.clear();
  inFlightRequests.clear();
}

export function useSwrFeed<T>(
  cacheKey: string,
  fetcher: (signal: AbortSignal) => Promise<T>,
  initialData: T,
  refreshIntervalMs = 60_000,
) {
  const [data, setData] = useState<T>(() => {
    const cached = memoryStore.get(cacheKey) as CacheEntry<T> | undefined;
    return cached ? cached.data : initialData;
  });
  const [isValidating, setIsValidating] = useState(false);
  const [staleError, setStaleError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const runDeduplicatedFetch = useCallback(
    async (signal?: AbortSignal): Promise<T> => {
      const existing = inFlightRequests.get(cacheKey) as Promise<T> | undefined;
      if (existing) {
        return existing;
      }

      const controller = new AbortController();
      const abortFromParent = () => controller.abort();
      if (signal) {
        if (signal.aborted) {
          controller.abort();
        } else {
          signal.addEventListener('abort', abortFromParent, { once: true });
        }
      }

      const promise = (async () => {
        try {
          const fresh = await fetcherRef.current(controller.signal);
          const ts = Date.now();
          memoryStore.set(cacheKey, { data: fresh, ts });
          try {
            if (typeof window !== 'undefined') {
              window.sessionStorage.setItem(
                \`bvai_swr_\${cacheKey}\`,
                JSON.stringify({ data: fresh, ts }),
              );
            }
          } catch {
            // Ignore sessionStorage quota restrictions
          }
          return fresh;
        } finally {
          inFlightRequests.delete(cacheKey);
          if (signal) {
            signal.removeEventListener('abort', abortFromParent);
          }
        }
      })();

      inFlightRequests.set(cacheKey, promise);
      return promise;
    },
    [cacheKey],
  );

  const revalidate = useCallback(async () => {
    const controller = new AbortController();
    setIsValidating(true);
    try {
      const fresh = await runDeduplicatedFetch(controller.signal);
      if (!controller.signal.aborted) {
        setData(fresh);
        setStaleError(null);
      }
    } catch (err) {
      // Preserve last-known good data under stale-if-error semantics
      if (!controller.signal.aborted) {
        setStaleError(err instanceof Error ? err.message : 'Network validation failed');
      }
    } finally {
      if (!controller.signal.aborted) {
        setIsValidating(false);
      }
    }
    return () => controller.abort();
  }, [runDeduplicatedFetch]);

  useEffect(() => {
    try {
      const raw = window.sessionStorage.getItem(\`bvai_swr_\${cacheKey}\`);
      if (raw) {
        const parsed = JSON.parse(raw) as CacheEntry<T>;
        if (parsed && parsed.data !== undefined && Date.now() - parsed.ts < 86_400_000) {
          setData(parsed.data);
        }
      }
    } catch {
      // Ignore storage errors
    }

    const controller = new AbortController();
    let mounted = true;
    void (async () => {
      try {
        const fresh = await runDeduplicatedFetch(controller.signal);
        if (mounted && !controller.signal.aborted) {
          setData(fresh);
          setStaleError(null);
        }
      } catch (err) {
        if (mounted && !controller.signal.aborted) {
          setStaleError(err instanceof Error ? err.message : 'Serving cached stale data');
        }
      }
    })();

    const id = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void revalidate();
      }
    }, refreshIntervalMs);

    return () => {
      mounted = false;
      controller.abort();
      window.clearInterval(id);
    };
  }, [cacheKey, refreshIntervalMs, revalidate, runDeduplicatedFetch]);

  return { data, isValidating, staleError, revalidate };
}
`;
}

export function buildEditorialGlobalsCss(): string {
  return `@tailwind base;
@tailwind components;
@tailwind utilities;

/* Metric-matched fallback faces eliminate font-swap Cumulative Layout Shift (CLS = 0.00) */
@font-face {
  font-family: 'Noto Serif Bengali Fallback';
  src: local('Noto Sans Bengali'), local('SolaimanLipi'), local('Vrinda'), local('Georgia');
  font-display: swap;
  ascent-override: 96%;
  descent-override: 28%;
  line-gap-override: 0%;
  size-adjust: 102%;
}

@font-face {
  font-family: 'Merriweather Fallback';
  src: local('Georgia'), local('Times New Roman'), local('Liberation Serif');
  font-display: swap;
  ascent-override: 98%;
  descent-override: 27%;
  line-gap-override: 0%;
  size-adjust: 106%;
}

/* ─────────────────────────────────────────────────────────────
   Banglar Voice — Broadsheet Editorial Design System (v3.1)
   WCAG AAA (>=7:1 contrast) · Archival Paper #FAF8F4 · OLED #0A0F1A
   ───────────────────────────────────────────────────────────── */
:root {
  --background: #faf8f4;
  --foreground: #111110;      /* ~17.6:1 contrast on #FAF8F4 (WCAG AAA) */
  --muted-ink: #3f3f3d;       /* ~10.1:1 contrast on #FAF8F4 (WCAG AAA) */
  --surface: #ffffff;
  --surface-elevated: #f3efe6;
  --border-subtle: #dcd6cb;
  --accent: #7f1d1d;          /* ~9.2:1 contrast on #FAF8F4 (WCAG AAA) */
  --accent-solid: #7f1d1d;    /* White #FFF on #7F1D1D = 9.8:1 (WCAG AAA) */
  --accent-gold: #5c410a;     /* ~8.7:1 contrast on #FAF8F4 (WCAG AAA) */
  --accent-soft: rgba(127, 29, 29, 0.08);
  --shadow-sm: 0 1px 2px rgba(17, 17, 16, 0.04);
  --shadow-md: 0 4px 16px -4px rgba(17, 17, 16, 0.08);
  --shadow-lg: 0 14px 36px -12px rgba(17, 17, 16, 0.14);
}

.dark {
  --background: #0a0f1a;
  --foreground: #f8fafc;      /* ~18.3:1 contrast on #0A0F1A (WCAG AAA) */
  --muted-ink: #cbd5e1;       /* ~12.4:1 contrast on #0A0F1A (WCAG AAA) */
  --surface: #111827;
  --surface-elevated: #172033;
  --border-subtle: rgba(255, 255, 255, 0.12);
  --accent: #fca5a5;          /* ~9.5:1 contrast on #0A0F1A (WCAG AAA) */
  --accent-solid: #7f1d1d;
  --accent-gold: #fde047;     /* ~13.9:1 contrast on #0A0F1A (WCAG AAA) */
  --accent-soft: rgba(248, 113, 113, 0.16);
  --shadow-sm: 0 1px 2px rgba(0, 0, 0, 0.45);
  --shadow-md: 0 4px 16px -4px rgba(0, 0, 0, 0.55);
  --shadow-lg: 0 14px 40px -12px rgba(0, 0, 0, 0.65);
}

html {
  scroll-behavior: smooth;
}

body {
  background-color: var(--background);
  color: var(--foreground);
  font-family: var(--font-sans-bn), var(--font-inter), 'Hind Siliguri', 'Noto Serif Bengali Fallback', system-ui, sans-serif;
  line-height: 1.72;
  font-kerning: normal;
  font-feature-settings: 'kern' 1, 'liga' 1, 'calt' 1, 'locl' 1;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-rendering: optimizeLegibility;
}

@keyframes marquee {
  from { transform: translateX(0); }
  to   { transform: translateX(-50%); }
}

.marquee-track {
  animation: marquee 32s linear infinite;
}

.group:hover .marquee-track {
  animation-play-state: paused;
}

@media (prefers-reduced-motion: reduce) {
  .marquee-track { animation: none; }
  html { scroll-behavior: auto; }
  .hover-lift:hover { transform: none; }
}

::selection {
  background: rgba(127, 29, 29, 0.22);
  color: inherit;
}

:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 2px;
  border-radius: 4px;
}

.font-serifbn {
  font-family: var(--font-serif-bn), 'Noto Serif Bengali', 'Noto Serif Bengali Fallback', 'Merriweather', Georgia, serif;
  line-height: 1.25;
  font-kerning: normal;
  font-feature-settings: 'kern' 1, 'liga' 1, 'calt' 1, 'locl' 1;
  text-rendering: optimizeLegibility;
}

.font-bodybn {
  font-family: var(--font-sans-bn), var(--font-inter), 'Hind Siliguri', system-ui, sans-serif;
  line-height: 1.72;
  font-kerning: normal;
  font-feature-settings: 'kern' 1, 'liga' 1, 'calt' 1, 'locl' 1;
}

.font-editorial-en {
  font-family: 'Merriweather', 'Merriweather Fallback', Georgia, var(--font-serif-bn), serif;
  font-kerning: normal;
}

.headline-fluid {
  font-size: clamp(1.65rem, 2.9vw, 2.55rem);
  line-height: 1.25;
  letter-spacing: -0.015em;
  text-wrap: balance;
}

.line-clamp-2 {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.line-clamp-3 {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

@layer components {
  .card-premium {
    @apply relative overflow-hidden rounded-xl border border-border bg-white
           transition-colors duration-200 ease-out
           dark:border-white/15 dark:bg-neutral-900;
    box-shadow: var(--shadow-sm);
  }
  .card-premium:hover {
    border-color: var(--accent);
    box-shadow: var(--shadow-md);
  }
  .card-image-overlay {
    @apply pointer-events-none absolute inset-0 bg-gradient-to-t
           from-black/75 via-black/20 to-transparent opacity-85
           transition-opacity duration-300;
  }
  .group:hover .card-image-overlay {
    opacity: 95;
  }
  .badge-category {
    @apply inline-flex items-center text-[11px] font-bold uppercase tracking-[0.12em];
    color: var(--accent);
  }
  .source-chip {
    @apply inline-flex items-center text-[11px] font-semibold;
    color: var(--foreground);
  }
  .glass-header {
    @apply backdrop-blur-xl bg-paper/95 dark:bg-navy/95
           border-b border-border/80 dark:border-white/15;
  }
  .section-rule {
    @apply h-px w-full bg-border dark:bg-white/15;
  }
  .btn-primary {
    @apply inline-flex items-center justify-center gap-2 rounded-lg
           bg-[#7F1D1D] px-5 py-2.5 text-sm font-bold text-white
           shadow-sm transition-colors duration-200
           hover:bg-[#661414];
  }
  .btn-ghost {
    @apply inline-flex items-center justify-center gap-2 rounded-lg
           border border-border bg-transparent px-5 py-2.5 text-sm font-semibold
           text-[#111110] transition-colors hover:bg-muted
           dark:border-white/20 dark:text-[#F8FAFC] dark:hover:bg-white/10;
  }
}

.img-zoom {
  @apply transition-transform duration-500 ease-out;
}
.group:hover .img-zoom {
  transform: scale(1.03);
}

@keyframes fade-up {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: translateY(0); }
}
.animate-fade-up {
  animation: fade-up 0.45s cubic-bezier(0.16, 1, 0.3, 1) both;
}

.prose-reading {
  line-height: 1.72;
}
.prose-reading p {
  margin-bottom: 1.25em;
  line-height: 1.72;
}
.prose-reading a {
  color: var(--accent);
  text-decoration: underline;
  text-underline-offset: 2px;
}
`;
}

export function buildBreakingMarqueeTsx(): string {
  return `'use client';

import React, { useEffect, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { resolveBreakingTicker, FALLBACK_TICKER_TEXT } from '@/lib/breaking-ticker';
import { t, type Locale } from '@/lib/i18n';

export function BreakingMarquee({ locale = 'bn' as Locale }: { locale?: Locale }) {
  const [texts, setTexts] = useState<string[]>([FALLBACK_TICKER_TEXT[locale]]);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    try {
      setPaused(window.localStorage.getItem('bv_ticker_paused') === '1');
    } catch {
      // Ignore storage errors
    }
  }, []);

  const togglePaused = () => {
    setPaused((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('bv_ticker_paused', next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setTexts([FALLBACK_TICKER_TEXT[locale]]);
      return;
    }

    const sb = createBrowserClient(url, key);
    let disposed = false;

    const load = async () => {
      try {
        const nowIso = new Date().toISOString();
        const priorityRes = await sb
          .from('breaking_tickers')
          .select('text_bn, text_en')
          .eq('is_active', true)
          .or(\`expires_at.is.null,expires_at.gt.\${nowIso}\`)
          .order('priority', { ascending: true })
          .order('updated_at', { ascending: false })
          .limit(5);
        if (!priorityRes.error && priorityRes.data && priorityRes.data.length > 0) {
          const items = priorityRes.data
            .map((r) => (locale === 'en' ? r.text_en || r.text_bn : r.text_bn || r.text_en) || '')
            .map((s) => s.trim())
            .filter(Boolean);
          if (items.length > 0 && !disposed) {
            setTexts(items);
            return;
          }
        }
      } catch {
        // Fallback smoothly to resolveBreakingTicker hierarchy
      }

      const result = await resolveBreakingTicker(
        {
          activeTicker: async () => {
            const { data, error } = await sb
              .from('breaking_ticker')
              .select('text_bn')
              .eq('id', 1)
              .eq('is_active', true);
            return { data, error };
          },
          breakingArticles: async () => {
            const { data, error } = await sb
              .from('articles')
              .select('title_bn, title_en')
              .eq('status', 'published')
              .eq('is_breaking', true)
              .gte('published_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
              .order('published_at', { ascending: false })
              .limit(5);
            return { data, error };
          },
          recentArticles: async () => {
            const { data, error } = await sb
              .from('articles')
              .select('title_bn, title_en')
              .eq('status', 'published')
              .gte('published_at', new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString())
              .order('published_at', { ascending: false })
              .limit(5);
            return { data, error };
          },
        },
        locale,
      );
      if (!disposed) setTexts(result);
    };

    void load();
    const poll = setInterval(load, 60000);
    const channel = sb
      .channel('breaking_ticker_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'breaking_ticker' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'breaking_tickers' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'articles' }, load)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'editorial_articles' }, load)
      .subscribe();

    return () => {
      disposed = true;
      clearInterval(poll);
      void sb.removeChannel(channel);
    };
  }, [locale]);

  const loopTexts = texts.length > 0 ? texts : [FALLBACK_TICKER_TEXT[locale]];

  /* WCAG AAA: #FFFFFF text on #7F1D1D track (9.8:1) and #5C1111 badge (12.6:1) */
  return (
    <div className="relative flex h-9 items-center overflow-hidden border-b border-white/15 bg-[#7F1D1D] text-white">
      <div className="z-20 flex h-full shrink-0 items-center bg-[#5C1111] px-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-white">
        {t(locale, 'breaking_badge')}
      </div>

      <div
        className="group relative flex-1 overflow-hidden h-full"
        aria-live="polite"
        aria-label={t(locale, 'marquee_aria')}
      >
        <p className="sr-only">{loopTexts.join(' • ')}</p>
        <div className="absolute inset-0 flex items-center">
          <div
            className="marquee-track flex items-center whitespace-nowrap will-change-transform animate-[marquee_30s_linear_infinite]"
            style={{ animationPlayState: paused ? 'paused' : 'running' }}
          >
            {[0, 1].map((copy) => (
              <span
                key={copy}
                className="flex items-center whitespace-nowrap text-xs sm:text-sm font-medium text-white"
                aria-hidden
              >
                {loopTexts.map((text, index) => (
                  <span key={\`\${copy}-\${index}\`} className="flex items-center">
                    {text}
                    <span className="mx-6 text-white/75">/</span>
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      </div>

      <button
        type="button"
        aria-pressed={paused}
        aria-label={paused ? 'চালু করুন' : 'থামান'}
        onClick={togglePaused}
        className="z-20 flex h-full shrink-0 items-center bg-[#111110] px-3 text-xs font-bold text-white hover:bg-black transition-colors"
      >
        {paused ? '▶' : '❚❚'}
      </button>
    </div>
  );
}
`;
}

export function buildHeroBentoTsx(): string {
  return `'use client';

import Link from 'next/link';
import React, { useEffect, useState } from 'react';
import { t, translateCategory, type Locale } from '@/lib/i18n';

export type Article = {
  id?: string;
  slug?: string;
  title: string;
  summary?: string;
  category?: string;
  image_url?: string;
  image_alt_bn?: string;
  image_credit?: string;
  image_is_representational?: boolean;
  published_at?: string;
  author?: string;
  source_name?: string;
  read_time?: number;
  origin?: string;
  editorial_tier?: 'lead' | 'secondary' | 'opinion' | 'analysis' | 'brief';
  is_live_developing?: boolean;
};

const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

function fmtNum(n: number | string, locale: Locale): string {
  const s = String(n);
  return locale === 'en' ? s : s.replace(/[0-9]/g, (d) => BN_DIGITS[+d]);
}

function timeAgo(iso: string | undefined, locale: Locale): string {
  if (!iso) return '';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.max(1, Math.floor(diff / 60000));
  if (mins < 60) return \`\${fmtNum(mins, locale)} \${t(locale, 'time_ago_minutes')}\`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return \`\${fmtNum(hrs, locale)} \${t(locale, 'time_ago_hours')}\`;
  return \`\${fmtNum(Math.floor(hrs / 24), locale)} \${t(locale, 'time_ago_days')}\`;
}

function ClientTimeAgo({ iso, locale, className }: { iso?: string; locale: Locale; className?: string }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted || !iso) {
    return (
      <span className={\`inline-block min-w-[3.5rem] \${className ?? ''}\`} aria-hidden>
        ···
      </span>
    );
  }
  return <span className={\`inline-block min-w-[3.5rem] \${className ?? ''}\`}>{timeAgo(iso, locale)}</span>;
}

function ZeroClsImg({
  src,
  alt,
  className,
  overlay = false,
  priority = false,
}: {
  src?: string;
  alt: string;
  className?: string;
  overlay?: boolean;
  priority?: boolean;
}) {
  return (
    <div
      className={\`relative overflow-hidden bg-gradient-to-br from-[#EDE8DF] via-[#F7F4EE] to-[#E2DDD5] dark:from-[#111827] dark:via-[#172033] dark:to-[#0A0F1A] \${className ?? 'aspect-[16/9] w-full'}\`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src || undefined}
        alt={alt}
        width={1600}
        height={900}
        loading={priority ? 'eager' : 'lazy'}
        decoding="async"
        className={\`img-zoom relative z-10 h-full w-full object-cover \${src ? 'opacity-100' : 'opacity-0'}\`}
        onError={(e) => {
          (e.currentTarget as HTMLImageElement).style.display = 'none';
        }}
      />
      {!src && (
        <span
          aria-hidden
          className="absolute inset-0 z-0 grid select-none place-items-center font-serifbn text-4xl font-extrabold text-[#111110]/20 dark:text-[#F8FAFC]/15"
        >
          {(alt || 'বাংলার ভয়েস').slice(0, 1)}
        </span>
      )}
      {overlay && <div className="card-image-overlay z-20" />}
    </div>
  );
}

/** Lead broadsheet story — 60% visual weight, WCAG AAA contrast & zero-pill editorial metadata */
export function LeadCard({ article, href, locale }: { article: Article; href: string; locale: Locale }) {
  return (
    <a href={href} className="card-premium group relative flex h-full flex-col">
      <ZeroClsImg
        src={article.image_url}
        alt={article.image_alt_bn || article.title}
        className="aspect-[16/10] w-full sm:aspect-[16/9]"
        overlay
        priority
      />
      <div className="relative z-10 flex flex-1 flex-col p-5 sm:p-7">
        <div className="mb-2.5 flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.12em]">
          <span className="text-[#7F1D1D] dark:text-[#FCA5A5]">
            {translateCategory(locale, article.category || 'সর্বশেষ')}
          </span>
          {article.is_live_developing && (
            <>
              <span aria-hidden="true" className="text-[#3F3F3D] dark:text-[#CBD5E1]">·</span>
              <span className="text-[#7F1D1D] dark:text-[#FCA5A5]">
                {locale === 'en' ? 'Developing' : 'চলমান আপডেট'}
              </span>
            </>
          )}
          {article.origin === 'original' && (
            <>
              <span aria-hidden="true" className="text-[#3F3F3D] dark:text-[#CBD5E1]">·</span>
              <span className="text-[#065F46] dark:text-[#6EE7B7]">
                {locale === 'bn' ? 'মূল প্রতিবেদন' : 'Original'}
              </span>
            </>
          )}
        </div>

        <h3 className="headline-fluid font-serifbn font-extrabold tracking-tight text-[#111110] transition-colors group-hover:text-[#7F1D1D] dark:text-[#F8FAFC] dark:group-hover:text-[#FDE047]">
          {article.title}
        </h3>

        {article.summary && (
          <p className="font-bodybn mt-3 line-clamp-3 text-[0.98rem] text-[#3F3F3D] dark:text-[#CBD5E1]">
            {article.summary}
          </p>
        )}

        <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-border/80 pt-4 text-xs text-[#3F3F3D] dark:border-white/15 dark:text-[#CBD5E1]">
          <span className="font-semibold text-[#111110] dark:text-[#F8FAFC]">
            {article.source_name || article.author || t(locale, 'source_label')}
          </span>
          {article.read_time ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {fmtNum(article.read_time, locale)} {t(locale, 'min_read')}
              </span>
            </>
          ) : null}
          <span aria-hidden="true">·</span>
          <ClientTimeAgo iso={article.published_at} locale={locale} />
        </div>

        {article.image_is_representational && (
          <p className="pt-1.5 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
            {t(locale, 'representative_image')}
          </p>
        )}
        {article.image_credit && (
          <p className="pt-1 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
            {t(locale, 'image_credit')}: {article.image_credit}
          </p>
        )}
      </div>
    </a>
  );
}

/** Secondary editorial featurette card */
export function ArticleCard({ article, href, locale }: { article: Article; href: string; locale: Locale }) {
  return (
    <a href={href} className="card-premium group flex h-full flex-col">
      <ZeroClsImg
        src={article.image_url}
        alt={article.image_alt_bn || article.title}
        className="aspect-[16/9] w-full"
      />
      <div className="flex flex-1 flex-col p-4">
        <div className="mb-1.5 text-[11px] font-bold uppercase tracking-[0.12em] text-[#7F1D1D] dark:text-[#FCA5A5]">
          {translateCategory(locale, article.category || 'সর্বশেষ')}
        </div>
        <h3 className="font-serifbn text-[1.05rem] font-bold leading-[1.25] text-[#111110] transition-colors group-hover:text-[#7F1D1D] dark:text-[#F8FAFC] dark:group-hover:text-[#FDE047] sm:text-lg">
          {article.title}
        </h3>
        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-3 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
          <span className="font-semibold text-[#111110] dark:text-[#F8FAFC]">
            {article.source_name || article.author || t(locale, 'source_label')}
          </span>
          {article.read_time ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{fmtNum(article.read_time, locale)} {t(locale, 'min_short')}</span>
            </>
          ) : null}
          <span aria-hidden="true">·</span>
          <ClientTimeAgo iso={article.published_at} locale={locale} />
        </div>
        {article.image_is_representational && (
          <p className="pt-1.5 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
            {t(locale, 'representative_image')}
          </p>
        )}
      </div>
    </a>
  );
}

/** Compact ranked / analysis list item for side column */
export function TrendingItem({
  rank,
  article,
  href,
  locale,
}: {
  rank?: number;
  article: Article;
  href: string;
  locale: Locale;
}) {
  return (
    <a
      href={href}
      className="group flex items-start gap-3 border-b border-border/70 px-3 py-3 last:border-b-0 transition-colors hover:bg-[#F3EFE6]/70 dark:border-white/15 dark:hover:bg-white/5"
    >
      {rank !== undefined && (
        <span className="mt-0.5 font-serifbn text-lg font-extrabold leading-none tabular-nums text-[#3F3F3D] dark:text-[#FDE047]">
          {String(rank).padStart(2, '0')}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <h4 className="font-serifbn line-clamp-2 text-[0.92rem] font-bold leading-[1.3] text-[#111110] transition-colors group-hover:text-[#7F1D1D] dark:text-[#F8FAFC] dark:group-hover:text-[#FDE047]">
          {article.title}
        </h4>
        <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[#3F3F3D] dark:text-[#CBD5E1]">
          <span className="font-semibold text-[#111110] dark:text-[#F8FAFC]">
            {article.source_name || article.author || t(locale, 'source_label')}
          </span>
          <span aria-hidden="true">·</span>
          <ClientTimeAgo iso={article.published_at} locale={locale} />
        </div>
      </div>
    </a>
  );
}

export function HeroBentoGrid({ articles, locale }: { articles: Article[]; locale: Locale }) {
  const [tab, setTab] = useState<'latest' | 'trending' | 'opinion'>('latest');
  const lead = articles[0];
  const secondary = articles.slice(1, 3);
  const sortedByTime = [...articles].sort((a, b) => {
    const ta = a.published_at ? new Date(a.published_at).getTime() : 0;
    const tb = b.published_at ? new Date(b.published_at).getTime() : 0;
    return tb - ta;
  });

  const opinionItems = sortedByTime.filter(
    (a) =>
      a.editorial_tier === 'opinion' ||
      a.editorial_tier === 'analysis' ||
      /opinion|analysis|মতামত|বিশ্লেষণ/i.test(a.category || ''),
  );
  const railItems =
    tab === 'opinion'
      ? (opinionItems.length > 0 ? opinionItems : sortedByTime.slice(3, 8)).slice(0, 6)
      : tab === 'trending'
        ? sortedByTime.slice(3, 9)
        : sortedByTime.slice(1, 7);

  if (!lead) {
    return (
      <div className="rounded-xl border border-dashed border-border bg-muted/30 p-12 text-center dark:border-white/15 dark:bg-white/5">
        <p className="font-serifbn text-lg font-semibold text-[#3F3F3D] dark:text-[#CBD5E1]">
          {t(locale, 'no_published_stories')}
        </p>
        <p className="mt-2 text-sm text-[#3F3F3D] dark:text-[#CBD5E1]">
          {locale === 'bn' ? 'শীঘ্রই নতুন সংবাদ প্রকাশিত হবে' : 'New stories coming soon'}
        </p>
      </div>
    );
  }

  return (
    <section className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-7">
      <div className="lg:col-span-7 animate-fade-up">
        <LeadCard
          article={lead}
          locale={locale}
          href={\`/article/\${lead.slug ?? lead.id ?? ''}\`}
        />
      </div>

      <div className="flex flex-col gap-5 lg:col-span-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {secondary.map((a, idx) => (
            <div
              key={a.id ?? a.slug ?? a.title}
              className="animate-fade-up"
              style={{ animationDelay: \`\${(idx + 1) * 70}ms\` }}
            >
              <ArticleCard
                locale={locale}
                article={a}
                href={\`/article/\${a.slug ?? a.id ?? ''}\`}
              />
            </div>
          ))}
        </div>

        <div
          id="trending"
          className="scroll-mt-24 overflow-hidden rounded-xl border border-border bg-white shadow-card dark:border-white/15 dark:bg-[#111827]"
        >
          <div
            role="tablist"
            aria-label={t(locale, 'side_column')}
            className="flex gap-1 border-b border-border/80 bg-[#F3EFE6] p-1.5 dark:border-white/15 dark:bg-[#0A0F1A]"
          >
            {(
              [
                ['latest', t(locale, 'latest_tab')],
                ['trending', t(locale, 'trending_tab')],
                ['opinion', locale === 'en' ? 'Opinion' : 'মতামত'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                onClick={() => setTab(key)}
                className={\`flex-1 rounded-md px-2.5 py-1.5 text-xs font-bold whitespace-nowrap transition-colors \${
                  tab === key
                    ? 'bg-white text-[#111110] shadow-sm dark:bg-[#172033] dark:text-[#FDE047]'
                    : 'text-[#3F3F3D] hover:text-[#111110] dark:text-[#CBD5E1] dark:hover:text-white'
                }\`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-col">
            {railItems.map((a, i) => (
              <TrendingItem
                locale={locale}
                key={a.id ?? a.slug ?? a.title}
                rank={tab === 'trending' ? i + 1 : undefined}
                article={a}
                href={\`/article/\${a.slug ?? a.id ?? ''}\`}
              />
            ))}
          </div>

          <div className="border-t border-border/80 px-4 py-3 text-center dark:border-white/15">
            <Link
              href="/#latest"
              className="text-sm font-bold text-[#7F1D1D] transition-colors hover:text-[#5C1111] dark:text-[#FDE047] dark:hover:text-white"
            >
              {locale === 'bn' ? 'আরও সংবাদ দেখুন →' : 'More stories →'}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
`;
}

export function buildLiveBlogTsx(): string {
  return `'use client';

import React, { useEffect, useRef, useState } from 'react';
import { createBrowserClient } from '@supabase/ssr';
import { t, type Locale } from '@/lib/i18n';

export type LiveEntry = {
  id?: string;
  headline_bn?: string;
  headline_en?: string;
  body_bn?: string;
  body_en?: string;
  metric_label?: string;
  metric_value?: string;
  is_key_event?: boolean;
  author?: string;
  author_name?: string;
  created_at?: string;
  published_at?: string;
};

type ConnectionState = 'live' | 'reconnecting' | 'offline' | 'static';

function timeLabel(iso: string | undefined, locale: Locale): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString(locale === 'en' ? 'en-US' : 'bn-BD', {
    hour: 'numeric',
    minute: '2-digit',
  });
}

/**
 * LiveBlog — Reuters-style live data & real-time event timeline.
 * Includes connection-state awareness, exponential backoff reconnect, and strict unmount cleanup.
 */
export function LiveBlog({ entries, locale = 'bn' as Locale }: { entries: LiveEntry[]; locale?: Locale }) {
  const [liveEntries, setLiveEntries] = useState<LiveEntry[]>(entries || []);
  const [connectionState, setConnectionState] = useState<ConnectionState>('static');
  const backoffAttemptRef = useRef(0);

  useEffect(() => {
    setLiveEntries(entries || []);
  }, [entries]);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setConnectionState('static');
      return;
    }

    const sb = createBrowserClient(url, key);
    let disposed = false;
    let activeChannel: ReturnType<typeof sb.channel> | null = null;
    let reconnectTimer: number | null = null;
    let fetchController: AbortController | null = null;

    const clearReconnectTimer = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const refresh = async () => {
      if (disposed) return;
      fetchController?.abort();
      fetchController = new AbortController();
      try {
        const { data, error } = await sb
          .from('live_blog_entries')
          .select(
            'id, headline_bn, headline_en, body_bn, body_en, metric_label, metric_value, is_key_event, author_name, published_at, created_at',
          )
          .eq('status', 'published')
          .order('published_at', { ascending: false })
          .limit(20);
        if (!error && data && data.length > 0 && !disposed) {
          setLiveEntries(data as LiveEntry[]);
        }
      } catch {
        // Keep initial SSR entries if migration is pending or request aborted
      }
    };

    const scheduleReconnect = () => {
      if (disposed) return;
      clearReconnectTimer();
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setConnectionState('offline');
        return;
      }
      setConnectionState('reconnecting');
      const attempt = Math.min(backoffAttemptRef.current, 5);
      const baseMs = Math.min(30_000, 1000 * Math.pow(2, attempt));
      const jitterMs = Math.floor(baseMs * 0.2 * (Math.random() - 0.5));
      backoffAttemptRef.current = attempt + 1;
      reconnectTimer = window.setTimeout(() => {
        if (!disposed) {
          subscribeChannel();
        }
      }, baseMs + jitterMs);
    };

    const subscribeChannel = () => {
      if (disposed) return;
      if (activeChannel) {
        void sb.removeChannel(activeChannel);
        activeChannel = null;
      }
      const ch = sb
        .channel(\`live_blog_realtime_\${Date.now()}\`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'live_blog_entries' }, refresh)
        .subscribe((status) => {
          if (disposed) return;
          if (status === 'SUBSCRIBED') {
            backoffAttemptRef.current = 0;
            setConnectionState('live');
            void refresh();
          } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
            scheduleReconnect();
          }
        });
      activeChannel = ch;
    };

    const handleOnline = () => {
      if (disposed) return;
      backoffAttemptRef.current = 0;
      setConnectionState('reconnecting');
      void refresh();
      subscribeChannel();
    };

    const handleOffline = () => {
      if (disposed) return;
      clearReconnectTimer();
      setConnectionState('offline');
    };

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setConnectionState('offline');
    } else {
      void refresh();
      subscribeChannel();
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      disposed = true;
      clearReconnectTimer();
      fetchController?.abort();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      if (activeChannel) {
        void sb.removeChannel(activeChannel);
      }
    };
  }, []);

  if (!liveEntries || liveEntries.length === 0) return null;

  const metricCards = liveEntries.filter((e) => e.metric_label && e.metric_value).slice(0, 4);

  const statusText =
    connectionState === 'offline'
      ? locale === 'en'
        ? 'Offline · Showing cached timeline'
        : 'অফলাইন · সংরক্ষিত আপডেট প্রদর্শিত'
      : connectionState === 'reconnecting'
        ? locale === 'en'
          ? 'Reconnecting live stream…'
          : 'লাইভ সংযোগ পুনরায় স্থাপন হচ্ছে…'
        : locale === 'en'
          ? 'Live Desk Feed'
          : 'সরাসরি ডেস্ক আপডেট';

  return (
    <section
      aria-labelledby="liveblog-heading"
      aria-label={t(locale, 'liveblog_aria')}
      aria-live="polite"
      className="my-14 overflow-hidden rounded-xl border border-border bg-white shadow-sm dark:border-white/15 dark:bg-[#111827]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-[#7F1D1D] px-5 py-3 text-white dark:border-white/15">
        <h2 id="liveblog-heading" className="font-serifbn text-lg font-extrabold tracking-tight text-white">
          {t(locale, 'liveblog_heading')}
        </h2>
        <span
          role="status"
          data-connection-state={connectionState}
          className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-white"
        >
          <span
            aria-hidden="true"
            className={\`h-2 w-2 rounded-full \${
              connectionState === 'offline'
                ? 'bg-[#FCA5A5]'
                : connectionState === 'reconnecting'
                  ? 'bg-[#FDE047] animate-pulse'
                  : 'bg-[#86EFAC]'
            }\`}
          />
          {statusText}
        </span>
      </div>

      {connectionState !== 'live' && connectionState !== 'static' && (
        <div
          role="status"
          className="border-b border-border bg-[#F3EFE6] px-5 py-2 text-xs font-semibold text-[#5C410A] dark:border-white/15 dark:bg-[#0A0F1A] dark:text-[#FDE047]"
        >
          {connectionState === 'offline'
            ? locale === 'en'
              ? 'Network connection lost. Timeline will resume automatically when back online.'
              : 'ইন্টারনেট সংযোগ বিচ্ছিন্ন। সংযোগ ফিরলেই সরাসরি আপডেট স্বয়ংক্রিয়ভাবে চালু হবে।'
            : locale === 'en'
              ? 'Temporary stream interruption detected. Retrying with backoff…'
              : 'লাইভ চ্যানেলে সাময়িক বিঘ্ন ঘটেছে। স্বয়ংক্রিয়ভাবে পুনরায় যুক্ত হচ্ছে…'}
        </div>
      )}

      {metricCards.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 border-b border-border bg-[#FAF8F4] dark:border-white/15 dark:bg-[#0A0F1A]">
          {metricCards.map((m, idx) => (
            <div key={m.id ?? \`metric-\${idx}\`} className="px-4 py-3 border-r last:border-r-0 border-border/80 dark:border-white/15">
              <div className="text-[11px] font-bold uppercase tracking-wider text-[#3F3F3D] dark:text-[#CBD5E1]">
                {m.metric_label}
              </div>
              <div className="mt-0.5 text-lg font-extrabold tabular-nums text-[#111110] dark:text-[#F8FAFC]">
                {m.metric_value}
              </div>
            </div>
          ))}
        </div>
      )}

      <ol className="max-h-[560px] space-y-0 overflow-y-auto p-5">
        {liveEntries.map((e, i) => {
          const ts = e.published_at || e.created_at;
          const headline = locale === 'en' ? e.headline_en || e.headline_bn : e.headline_bn || e.headline_en;
          return (
            <li key={e.id ?? \`\${ts}-\${i}\`} className="relative flex gap-4 pb-6 last:pb-0">
              <div className="flex flex-col items-center">
                <span
                  className={\`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full border-2 \${
                    e.is_key_event
                      ? 'border-[#7F1D1D] bg-[#7F1D1D] dark:border-[#FCA5A5] dark:bg-[#FCA5A5]'
                      : 'border-[#7F1D1D] bg-white dark:border-[#FCA5A5] dark:bg-[#0A0F1A]'
                  }\`}
                />
                {i < liveEntries.length - 1 && (
                  <span className="w-px flex-1 bg-border dark:bg-white/15" />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <time className="font-bold tabular-nums text-[#7F1D1D] dark:text-[#FCA5A5]">
                    {timeLabel(ts, locale)}
                  </time>
                  {e.is_key_event && (
                    <span className="font-bold uppercase tracking-wider text-[#5C410A] dark:text-[#FDE047]">
                      · {locale === 'en' ? 'Key Event' : 'মূল ঘটনা'}
                    </span>
                  )}
                </div>
                {headline && (
                  <h3 className="font-serifbn mt-1 text-base font-bold text-[#111110] dark:text-[#F8FAFC]">
                    {headline}
                  </h3>
                )}
                <p className="font-bodybn mt-1 text-sm text-[#3F3F3D] dark:text-[#CBD5E1]">
                  {locale === 'en' ? e.body_en ?? e.body_bn : e.body_bn}
                </p>
                {(e.author_name || e.author) && (
                  <span className="mt-1 inline-block text-[11px] font-semibold text-[#3F3F3D] dark:text-[#CBD5E1]">
                    — {e.author_name || e.author}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
`;
}

export function buildVideoHubTsx(): string {
  return `'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { youtubeHqThumbnail } from '../lib/video-thumbnail';
import { startPolling } from '../lib/polling';
import { videoIdentity, selectedVideo } from '../lib/video-identity';

export type VideoItem = {
  id?: string;
  title_bn?: string;
  title_en?: string;
  description?: string;
  category?: string;
  thumbnail_url?: string;
  video_url?: string;
  embed_url?: string;
  youtube_id?: string;
  vertical?: boolean;
  duration_sec?: number;
  is_live?: boolean;
  view_count?: number;
  published_at?: string;
};

class PlayerErrorBoundary extends React.Component<
  { locale: 'bn' | 'en'; children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { locale: 'bn' | 'en'; children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-white/15 bg-[#0A0F1A] p-6 text-center text-white"
        >
          <p className="text-sm font-semibold text-[#F8FAFC]">
            {this.props.locale === 'en'
              ? 'Video stream could not be initialized.'
              : 'ভিডিও প্লেয়ার চালু করা যায়নি।'}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="mt-3 rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-white hover:bg-white/20"
          >
            {this.props.locale === 'en' ? 'Retry Player' : 'পুনরায় চেষ্টা করুন'}
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function Thumb({
  src,
  fallbackSrc,
  alt,
  vertical = false,
  lazyObserve = false,
}: {
  src?: string;
  fallbackSrc?: string;
  alt: string;
  vertical?: boolean;
  lazyObserve?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(!lazyObserve);
  const [current, setCurrent] = useState(src || fallbackSrc);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setCurrent(src || fallbackSrc);
    setFailed(false);
  }, [src, fallbackSrc]);

  useEffect(() => {
    if (!lazyObserve || inView) return;
    if (typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const el = containerRef.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          obs.disconnect();
        }
      },
      { rootMargin: '120px' },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [lazyObserve, inView]);

  const visible = inView && Boolean(current) && !failed;
  return (
    <div
      ref={containerRef}
      className={\`relative \${vertical ? 'aspect-[9/16]' : 'aspect-video'} w-full overflow-hidden bg-gradient-to-br from-[#172033] via-[#111827] to-[#0A0F1A]\`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={visible ? current : undefined}
        alt={alt}
        loading="lazy"
        decoding="async"
        className={\`h-full w-full object-cover \${visible ? 'opacity-100' : 'opacity-0'}\`}
        onError={() => {
          if (fallbackSrc && current !== fallbackSrc) setCurrent(fallbackSrc);
          else setFailed(true);
        }}
      />
      {!visible && (
        <span className="absolute inset-0 grid place-items-center text-3xl text-white/75" aria-hidden>
          ▶
        </span>
      )}
    </div>
  );
}

function Player({ video, locale = 'bn', compact = false }: { video?: VideoItem; locale?: 'bn' | 'en'; compact?: boolean }) {
  const title = locale === 'en' ? video?.title_en || video?.title_bn : video?.title_bn || video?.title_en;
  const playLabel = locale === 'en' ? 'Play video' : 'ভিডিও চালান';
  const [playing, setPlaying] = useState(compact);
  const [muted, setMuted] = useState(compact);
  const [playbackSrc, setPlaybackSrc] = useState<string | undefined>(video?.video_url);
  const [playbackFailed, setPlaybackFailed] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    if (playing) {
      void videoRef.current?.play().catch(() => {});
    }
  }, [playing, playbackSrc]);

  if (!video) {
    return <div className="relative aspect-video w-full overflow-hidden rounded-xl border border-white/15 bg-[#111827]" />;
  }

  const src = video.youtube_id
    ? \`https://www.youtube-nocookie.com/embed/\${encodeURIComponent(video.youtube_id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1\${muted ? '&mute=1' : ''}\`
    : video.embed_url || null;
  const hasDirectVideo = Boolean(video.video_url) && !src;
  const isVertical = !compact && (video.vertical ?? (hasDirectVideo && !video.youtube_id));
  const poster = video.thumbnail_url || youtubeHqThumbnail(video.youtube_id);
  const posterFallback = youtubeHqThumbnail(video.youtube_id);
  const frameClass = \`relative w-full overflow-hidden rounded-xl border border-white/15 bg-black \${isVertical ? 'aspect-[9/16] max-w-[420px] mx-auto' : 'aspect-video'}\`;

  if (!src && !hasDirectVideo) {
    return (
      <div className="relative overflow-hidden rounded-xl border border-white/15">
        <Thumb src={poster} fallbackSrc={posterFallback} alt={title || (locale === 'en' ? 'Video' : 'ভিডিও')} />
      </div>
    );
  }

  if (!playing) {
    return (
      <div>
        <button
          type="button"
          onClick={() => {
            setPlaybackFailed(false);
            setPlaybackSrc(video.video_url);
            setPlaying(true);
          }}
          aria-label={title ? \`\${title} — \${playLabel}\` : playLabel}
          className={\`group block \${frameClass}\`}
        >
          <Thumb src={poster} fallbackSrc={posterFallback} vertical={isVertical} alt={title || (locale === 'en' ? 'Video' : 'ভিডিও')} />
          <span className="absolute inset-0 grid place-items-center bg-black/30 transition-colors group-hover:bg-black/45">
            <span className="grid h-14 w-14 place-items-center rounded-full bg-black/80 text-white shadow-lg ring-2 ring-white/85 transition-transform group-hover:scale-105 group-hover:bg-[#7F1D1D]">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                <path d="M8 5v14l11-7z" />
              </svg>
            </span>
          </span>
        </button>
        {playbackFailed && (
          <p role="status" className="mt-2 text-sm text-[#FCA5A5]">
            {locale === 'en'
              ? 'Playback failed. Try again after the connection recovers.'
              : 'ভিডিও চালানো যায়নি। সংযোগ ফিরে এলে আবার চেষ্টা করুন।'}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className={frameClass}>
      {hasDirectVideo ? (
        <video
          ref={videoRef}
          key={video.id || playbackSrc}
          src={playbackSrc || video.video_url}
          poster={poster || undefined}
          muted={muted}
          onError={() => {
            setPlaybackFailed(true);
            setPlaying(false);
          }}
          controls
          autoPlay
          playsInline
          preload="metadata"
          className="h-full w-full object-contain"
        />
      ) : (
        <iframe
          key={video.id || src}
          src={src || undefined}
          title={title || (locale === 'en' ? 'Video' : 'ভিডিও')}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          loading="lazy"
          className="h-full w-full"
        />
      )}
      {compact && (
        <button
          type="button"
          onClick={() => setMuted((m) => !m)}
          aria-pressed={muted}
          aria-label={muted ? (locale === 'en' ? 'Unmute stream' : 'শব্দ চালু করুন') : (locale === 'en' ? 'Mute stream' : 'নিঃশব্দ করুন')}
          className="absolute bottom-2 left-2 z-20 rounded bg-black/80 px-2 py-1 text-[11px] font-bold text-white hover:bg-black"
        >
          {muted ? (locale === 'en' ? 'Unmute' : 'শব্দ') : (locale === 'en' ? 'Mute' : 'নিঃশব্দ')}
        </button>
      )}
    </div>
  );
}

/**
 * VideoHub — Broadcast Multimedia Hub with Floating Picture-in-Picture (PiP)
 * Live TV Player (tv_app stream compatible) + Vertical News Shorts Carousel with IntersectionObserver.
 */
export function VideoHub({ videos, locale = 'bn' }: { videos: VideoItem[]; locale?: 'bn' | 'en' }) {
  const videoTitle = (v: VideoItem) => (locale === 'en' ? v.title_en || v.title_bn : v.title_bn || v.title_en);
  const liveLabel = locale === 'en' ? 'Live' : 'লাইভ';
  const [freshVideos, setFreshVideos] = useState<VideoItem[]>(videos);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const [liveVideo, setLiveVideo] = useState<VideoItem | null>(null);
  const [resolvedFallback, setResolvedFallback] = useState<VideoItem | null>(null);
  const [pipOpen, setPipOpen] = useState(false);
  const shortsRailRef = useRef<HTMLDivElement | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);

  const ordered = useMemo(() => {
    const list = [...freshVideos];
    list.sort((a, b) => Number(b?.is_live ?? false) - Number(a?.is_live ?? false));
    return list.slice(0, 8);
  }, [freshVideos]);

  const verticalShorts = useMemo(
    () =>
      freshVideos
        .filter((v) => Boolean(v.vertical) || (Boolean(v.duration_sec) && (v.duration_sec ?? 0) <= 75 && !v.youtube_id && !v.is_live))
        .slice(0, 8),
    [freshVideos],
  );

  useEffect(() => {
    setFreshVideos(videos);
  }, [videos]);

  useEffect(() => {
    if (!pipOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setPipOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [pipOpen]);

  useEffect(
    () =>
      startPolling(async (signal) => {
        const response = await fetch('/api/public/videos?limit=8', { cache: 'no-store', signal });
        if (!response.ok) return;
        const payload = (await response.json()) as { videos?: VideoItem[] };
        if (!signal.aborted && Array.isArray(payload.videos)) setFreshVideos(payload.videos);
      }, 60_000),
    [],
  );

  useEffect(
    () =>
      startPolling(async (signal) => {
        const result = await fetch('/api/youtube/live', { cache: 'no-store', signal });
        if (!result.ok) return;
        const payload = (await result.json()) as {
          isLive?: boolean;
          video?: VideoItem | null;
          fallback?: VideoItem | null;
        };
        if (signal.aborted) return;
        setLiveVideo(payload.isLive && payload.video ? payload.video : null);
        setResolvedFallback(payload.fallback ?? null);
      }, 120_000),
    [],
  );

  const playlist = useMemo(() => {
    const rows = liveVideo
      ? [liveVideo, ...ordered.filter((video) => video.youtube_id !== liveVideo.youtube_id)]
      : [...ordered];
    if (!rows.length && resolvedFallback) rows.push(resolvedFallback);
    return rows.slice(0, 5);
  }, [liveVideo, ordered, resolvedFallback]);

  const feature = selectedVideo(playlist, activeKey) ?? liveVideo ?? ordered[0] ?? resolvedFallback;
  const pipSource = liveVideo ?? feature;

  const scrollShortsBy = (deltaPx: number) => {
    shortsRailRef.current?.scrollBy({ left: deltaPx, behavior: 'smooth' });
  };

  if (!feature) {
    return (
      <section className="my-14 rounded-xl bg-[#0A0F1A] p-8 text-[#F8FAFC]" aria-live="polite">
        {locale === 'en' ? 'No videos are available right now.' : 'এই মুহূর্তে কোনো ভিডিও উপলভ্য নেই।'}
      </section>
    );
  }

  return (
    <>
      <section
        ref={sectionRef}
        id="live"
        aria-labelledby="videohub-heading"
        className="my-14 overflow-hidden rounded-xl border border-white/15 bg-[#0A0F1A] p-5 text-[#F8FAFC] md:p-8"
      >
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
          <div>
            <h2 id="videohub-heading" className="font-serifbn text-2xl font-extrabold tracking-tight text-[#F8FAFC]">
              {locale === 'en' ? 'Banglar Voice Live & Multimedia' : 'বাংলার ভয়েস লাইভ ও মাল্টিমিডিয়া'}
            </h2>
            <p className="mt-0.5 text-xs text-[#CBD5E1]">
              {locale === 'en'
                ? 'Broadcast feed synced with Studio & TV apps'
                : 'স্টুডিও ও টিভি অ্যাপের সাথে সরাসরি সংযুক্ত সম্প্রচার'}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {pipSource && (
              <button
                type="button"
                aria-pressed={pipOpen}
                onClick={() => setPipOpen((v) => !v)}
                className="rounded-md border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-bold text-[#F8FAFC] hover:bg-white/20 whitespace-nowrap"
              >
                {pipOpen
                  ? locale === 'en'
                    ? 'Close PiP'
                    : 'মিনি প্লেয়ার বন্ধ'
                  : locale === 'en'
                    ? 'Float Live TV (PiP)'
                    : 'ভাসমান লাইভ টিভি (PiP)'}
              </button>
            )}
            <span className="bg-[#7F1D1D] px-3 py-1.5 rounded-md text-[11px] font-extrabold uppercase tracking-widest text-white whitespace-nowrap">
              {locale === 'en' ? 'Live Hub' : 'লাইভ হাব'}
            </span>
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3">
            <div className="relative">
              <PlayerErrorBoundary locale={locale}>
                <Player key={videoIdentity(feature)} video={feature} locale={locale} />
              </PlayerErrorBoundary>
              {feature?.is_live && (
                <span className="absolute left-3 top-3 z-10 rounded bg-[#7F1D1D] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-white">
                  {liveLabel}
                </span>
              )}
            </div>
            <h3 className="mt-3 font-serifbn text-lg font-bold leading-[1.25] text-[#F8FAFC] md:text-xl">
              {videoTitle(feature) || (locale === 'en' ? 'Live broadcast' : 'লাইভ সম্প্রচার')}
            </h3>
            {locale === 'bn' && feature?.title_en && (
              <p className="mt-1 text-xs uppercase tracking-widest text-[#CBD5E1]">{feature.title_en}</p>
            )}
          </div>

          <div className="flex flex-col gap-2 lg:col-span-2">
            {playlist.map((v) => {
              const isActive = videoIdentity(feature) === videoIdentity(v);
              return (
                <button
                  key={videoIdentity(v)}
                  type="button"
                  onClick={() => setActiveKey(videoIdentity(v))}
                  aria-pressed={isActive}
                  className={\`flex gap-3 rounded-lg p-2 text-left transition-colors \${
                    isActive ? 'bg-white/15 ring-1 ring-[#FDE047]/60' : 'hover:bg-white/5'
                  }\`}
                >
                  <div className="w-28 shrink-0 overflow-hidden rounded-md">
                    <Thumb
                      key={videoIdentity(v)}
                      src={v.thumbnail_url}
                      fallbackSrc={youtubeHqThumbnail(v.youtube_id)}
                      alt={videoTitle(v) || ''}
                    />
                  </div>
                  <div className="min-w-0">
                    {v.is_live && (
                      <span className="mb-1 inline-block rounded bg-[#7F1D1D] px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-widest text-white">
                        {liveLabel}
                      </span>
                    )}
                    <h4 className="line-clamp-2 text-sm font-semibold leading-snug text-[#F8FAFC]">
                      {videoTitle(v)}
                    </h4>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Vertical News Shorts (9:16 Carousel with Snap Physics & IntersectionObserver Lazy-Load) */}
        {verticalShorts.length > 0 && (
          <div className="mt-8 border-t border-white/15 pt-5">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h3 className="font-serifbn text-base font-bold text-[#F8FAFC]">
                  {locale === 'en' ? 'Vertical News Shorts (9:16)' : 'সংবাদ শর্টস (৯:১৬)'}
                </h3>
                <span className="text-xs text-[#CBD5E1] tabular-nums">
                  {verticalShorts.length} {locale === 'en' ? 'clips' : 'ক্লিপ'}
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => scrollShortsBy(-240)}
                  aria-label={locale === 'en' ? 'Scroll shorts left' : 'আগের শর্টস'}
                  className="rounded border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-bold text-[#F8FAFC] hover:bg-white/20"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={() => scrollShortsBy(240)}
                  aria-label={locale === 'en' ? 'Scroll shorts right' : 'পরের শর্টস'}
                  className="rounded border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-bold text-[#F8FAFC] hover:bg-white/20"
                >
                  →
                </button>
              </div>
            </div>
            <div
              ref={shortsRailRef}
              tabIndex={0}
              aria-label={locale === 'en' ? 'Vertical News Shorts Carousel' : 'সংবাদ শর্টস ক্যারোসেল'}
              className="flex gap-3 overflow-x-auto pb-2 snap-x snap-mandatory scroll-smooth"
            >
              {verticalShorts.map((shortItem) => (
                <button
                  key={\`short-\${videoIdentity(shortItem)}\`}
                  type="button"
                  onClick={() => setActiveKey(videoIdentity(shortItem))}
                  className="group w-36 shrink-0 snap-start overflow-hidden rounded-lg border border-white/15 bg-white/[0.04] text-left transition-colors hover:border-[#FDE047]"
                >
                  <Thumb
                    src={shortItem.thumbnail_url}
                    fallbackSrc={youtubeHqThumbnail(shortItem.youtube_id)}
                    alt={videoTitle(shortItem) || ''}
                    vertical
                    lazyObserve
                  />
                  <div className="p-2">
                    <p className="line-clamp-2 text-xs font-semibold text-[#F8FAFC] group-hover:text-[#FDE047]">
                      {videoTitle(shortItem)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Floating Picture-in-Picture (PiP) Live TV Dock — WCAG AAA + Keyboard Escape */}
      {pipOpen && pipSource && (
        <aside
          role="region"
          aria-label={locale === 'en' ? 'Floating Live TV Player' : 'ভাসমান লাইভ টিভি প্লেয়ার'}
          className="fixed bottom-24 right-4 z-50 w-72 sm:w-80 overflow-hidden rounded-xl border border-white/20 bg-[#0A0F1A] text-[#F8FAFC] shadow-2xl"
        >
          <div className="flex items-center justify-between gap-2 border-b border-white/15 bg-[#111827] px-3 py-2 text-xs">
            <span className="font-bold text-[#FDE047] truncate">
              {liveLabel} · {videoTitle(pipSource) || 'Banglar Voice TV'}
            </span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setActiveKey(videoIdentity(pipSource));
                  setPipOpen(false);
                  sectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                aria-label={locale === 'en' ? 'Expand to main player' : 'বড় স্ক্রিনে দেখুন'}
                className="rounded px-1.5 py-0.5 text-[11px] font-bold text-[#CBD5E1] hover:bg-white/15 hover:text-white"
              >
                ⤢
              </button>
              <button
                type="button"
                onClick={() => setPipOpen(false)}
                aria-keyshortcuts="Escape"
                className="rounded px-1.5 py-0.5 text-[#CBD5E1] hover:bg-white/15 hover:text-white"
                aria-label={locale === 'en' ? 'Close floating player' : 'বন্ধ করুন'}
              >
                ✕
              </button>
            </div>
          </div>
          <div className="p-2">
            <PlayerErrorBoundary locale={locale}>
              <Player video={pipSource} locale={locale} compact />
            </PlayerErrorBoundary>
          </div>
        </aside>
      )}
    </>
  );
}

export function ArticleVideoPlayer({ video }: { video: VideoItem }) {
  return (
    <section className="my-8 rounded-xl bg-[#0A0F1A] p-4 text-[#F8FAFC] md:p-6">
      <h2 className="mb-3 font-serifbn text-xl font-extrabold">এই সংবাদের ভিডিও</h2>
      <PlayerErrorBoundary locale="bn">
        <Player video={video} />
      </PlayerErrorBoundary>
    </section>
  );
}
`;
}
