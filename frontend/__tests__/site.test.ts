import { describe, expect, it } from 'vitest';
import { CANONICAL_SITE_URL, canonicalSiteUrl } from '../lib/site';

describe('canonicalSiteUrl', () => {
  const restore = (prev: string | undefined) => { if (prev === undefined) delete process.env.NEXT_PUBLIC_SITE_URL; else process.env.NEXT_PUBLIC_SITE_URL = prev; };

  it('falls back to the production domain', () => {
    const prev = process.env.NEXT_PUBLIC_SITE_URL;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    expect(canonicalSiteUrl()).toBe('https://banglarvoice24news.com');
    expect(CANONICAL_SITE_URL).toBe('https://banglarvoice24news.com');
    restore(prev);
  });

  it('honours an https NEXT_PUBLIC_SITE_URL but never a vercel.app address', () => {
    const prev = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = 'https://staging.example.org/path';
    expect(canonicalSiteUrl()).toBe('https://staging.example.org');
    process.env.NEXT_PUBLIC_SITE_URL = 'https://bvai-chi.vercel.app';
    expect(canonicalSiteUrl()).toBe('https://banglarvoice24news.com');
    process.env.NEXT_PUBLIC_SITE_URL = 'http://insecure.example.org';
    expect(canonicalSiteUrl()).toBe('https://banglarvoice24news.com');
    restore(prev);
  });
});
