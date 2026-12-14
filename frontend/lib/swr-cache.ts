'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { z } from 'zod';

export const EDGE_SWR_HEADERS: Record<string, string> = {
  'Cache-Control': 'public, max-age=15, s-maxage=30, stale-while-revalidate=300, stale-if-error=86400',
  'CDN-Cache-Control': 'max-age=30, stale-while-revalidate=300, stale-if-error=86400',
  Vary: 'Accept-Encoding, Accept-Language',
};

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
                `bvai_swr_${cacheKey}`,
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
      const raw = window.sessionStorage.getItem(`bvai_swr_${cacheKey}`);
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
  const base = input.siteUrl.replace(/\/+$/, '');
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
        url: `${base}/banglar-voice-logo.png`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': `${base}/article/${encodeURIComponent(input.slug)}`,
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
  const base = input.siteUrl.replace(/\/+$/, '');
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
