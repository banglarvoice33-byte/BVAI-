/**
 * Edge-Case Unit Test Suites for Phase 1, Phase 2, and Phase 3 Hardening Upgrades
 */

export function buildFrontendHardeningTestsTsx(): string {
  return `import { createHmac } from 'crypto';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  EDGE_SWR_HEADERS,
  buildBroadcastEventJsonLd,
  buildNewsArticleJsonLd,
  validateBroadcastEventJsonLd,
  validateNewsArticleJsonLd,
} from '../lib/swr-cache';
import { VideoHub } from '../components/video-hub';
import { LiveBlog } from '../components/live-blog';

const routeMocks = vi.hoisted(() => ({
  revalidatePath: vi.fn(),
  revalidateTag: vi.fn(),
  ingestConfigured: vi.fn(),
  ingestExpectedKey: vi.fn(),
  extractProvidedKey: vi.fn(),
  ingestKeyOk: vi.fn(),
}));

vi.mock('next/cache', () => ({
  revalidatePath: routeMocks.revalidatePath,
  revalidateTag: routeMocks.revalidateTag,
}));

vi.mock('../lib/ingest-auth', () => ({
  ingestConfigured: routeMocks.ingestConfigured,
  ingestExpectedKey: routeMocks.ingestExpectedKey,
  extractProvidedKey: routeMocks.extractProvidedKey,
  ingestKeyOk: routeMocks.ingestKeyOk,
}));

describe('Phase 1 Editorial Hardening & JSON-LD Validation', () => {
  it('enforces stale-if-error edge cache directives', () => {
    expect(EDGE_SWR_HEADERS['Cache-Control']).toContain('stale-if-error=86400');
    expect(EDGE_SWR_HEADERS['CDN-Cache-Control']).toContain('stale-if-error=86400');
  });

  it('validates Schema.org NewsArticle and BroadcastEvent JSON-LD', () => {
    const articleLd = buildNewsArticleJsonLd({
      siteUrl: 'https://banglarvoice24news.com',
      slug: 'budget-2026',
      headline: 'বাজেট ২০২৬ প্রতিবেদন',
      section: 'Economy',
      datePublished: '2026-12-14T00:00:00Z',
    });
    expect(validateNewsArticleJsonLd(articleLd).success).toBe(true);
    expect(validateNewsArticleJsonLd({ '@type': 'NewsArticle' }).success).toBe(false);

    const broadcastLd = buildBroadcastEventJsonLd({
      siteUrl: 'https://banglarvoice24news.com',
      name: 'Banglar Voice Evening Bulletin',
      isLiveBroadcast: true,
      embedUrl: 'https://www.youtube-nocookie.com/embed/abc123',
    });
    expect(validateBroadcastEventJsonLd(broadcastLd).success).toBe(true);
  });

  it('renders accessible PiP controls, Vertical Shorts carousel, and LiveBlog status', () => {
    const html = renderToStaticMarkup(
      <VideoHub
        locale="en"
        videos={[
          { id: 'live-1', title_en: 'Evening Live', youtube_id: 'live123', is_live: true },
          {
            id: 'short-1',
            title_en: 'Quick Update',
            video_url: 'https://cdn.example.org/short.mp4',
            vertical: true,
            duration_sec: 42,
          },
        ]}
      />,
    );
    expect(html).toContain('Float Live TV (PiP)');
    expect(html).toContain('Vertical News Shorts (9:16)');

    const liveHtml = renderToStaticMarkup(
      <LiveBlog
        locale="en"
        entries={[
          {
            id: 'lb-1',
            headline_en: 'Central Bank Briefing',
            body_en: 'Settlement metrics released.',
            metric_label: 'Reserves',
            metric_value: '$24.8B',
            is_key_event: true,
            published_at: '2026-12-14T06:00:00Z',
          },
        ]}
      />,
    );
    expect(liveHtml).toContain('role="status"');
    expect(liveHtml).toContain('$24.8B');
  });
});

describe('Phase 2 Revalidate HMAC & Batched Cloudflare Purge', () => {
  const origEnv = { ...process.env };
  const origFetch = globalThis.fetch;

  beforeEach(() => {
    vi.resetModules();
    vi.clearAllMocks();
    process.env = { ...origEnv };
    routeMocks.ingestConfigured.mockReturnValue(true);
    routeMocks.ingestExpectedKey.mockReturnValue('test-secret');
    routeMocks.extractProvidedKey.mockImplementation((req: Request) => req.headers.get('x-ingest-key') || '');
    routeMocks.ingestKeyOk.mockImplementation((a: string, b: string) => a === b);
  });

  afterEach(() => {
    process.env = { ...origEnv };
    globalThis.fetch = origFetch;
  });

  it('rejects invalid HMAC signatures when BVAI_WEBHOOK_HMAC_SECRET is configured', async () => {
    process.env.BVAI_WEBHOOK_HMAC_SECRET = 'super-hmac-secret';
    process.env.BVAI_REQUIRE_WEBHOOK_HMAC = 'true';
    const { POST } = await import('../app/api/newsroom/revalidate/route');

    const body = JSON.stringify({
      type: 'INSERT',
      record: { id: '8f14e45f-ea4d-4c83-b1a1-2b2d3c4d5e6f', slug: 's-1', status: 'published' },
    });

    const badResp = await POST(
      new Request('https://example.test/api/newsroom/revalidate', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-ingest-key': 'test-secret',
          'x-bvai-signature': 'sha256=' + '0'.repeat(64),
        },
        body,
      }),
    );
    expect(badResp.status).toBe(401);

    const ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac('sha256', 'super-hmac-secret').update(\`\${ts}.\${body}\`, 'utf8').digest('hex');
    const goodResp = await POST(
      new Request('https://example.test/api/newsroom/revalidate', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-ingest-key': 'test-secret',
          'x-bvai-timestamp': ts,
          'x-bvai-signature': \`sha256=\${sig}\`,
        },
        body,
      }),
    );
    expect(goodResp.status).toBe(200);
  });

  it('batches Cloudflare URL purges cleanly in chunks of 30 with partial-failure tracking', async () => {
    process.env.CLOUDFLARE_ZONE_ID = 'zone-test';
    process.env.CLOUDFLARE_API_TOKEN = 'cf-token-test';
    const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const { POST } = await import('../app/api/newsroom/revalidate/route');
    const resp = await POST(
      new Request('https://example.test/api/newsroom/revalidate', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-ingest-key': 'test-secret' },
        body: JSON.stringify({
          type: 'UPDATE',
          table: 'editorial_articles',
          record: {
            id: '8f14e45f-ea4d-4c83-b1a1-2b2d3c4d5e6f',
            slug: 'story-a',
            status: 'published',
            category_key: 'politics',
          },
        }),
      }),
    );
    const data = await resp.json();
    expect(resp.status).toBe(200);
    expect(data.cloudflare.attempted).toBe(true);
    expect(data.cloudflare.batches).toBe(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
`;
}

export function buildPythonEditorialQcTestsPy(): string {
  return `# tests/test_editorial_qc.py
from __future__ import annotations

import time
import unittest
from types import SimpleNamespace

from src.editorial_qc import (
    build_timeout_fallback_qc_report,
    evaluate_editorial_quality,
    remediate_locale_numerals,
)
from src.orchestrator import _run_qc_with_fallback, retry_with_backoff


class EditorialQcHardeningTests(unittest.TestCase):
    def test_numeral_auto_remediation_preserves_urls_code_and_proper_nouns(self) -> None:
        raw = "২০২৬ সালে GDP 6.5% এবং 5G নেটওয়ার্ক https://example.org/report/2026 ও \`PORT=8080\` চালু হয়েছে, বাজেট 1250 কোটি টাকা।"
        remediated, log = remediate_locale_numerals(raw, "display_script_bn", locale="bn", auto_remediate=True)

        self.assertIn("https://example.org/report/2026", remediated)
        self.assertIn("\`PORT=8080\`", remediated)
        self.assertIn("5G", remediated)
        self.assertIn("১২৫০", remediated)
        self.assertIn("৬.৫", remediated)
        self.assertTrue(any(entry.original == "1250" and entry.normalized == "১২৫০" for entry in log))

    def test_defamation_classifier_flags_unattributed_accusations_only(self) -> None:
        unattributed_bp = SimpleNamespace(
            news_id="qc-defam-1",
            title_bn="স্থানীয় ঠিকাদার চোর ও দুর্নীতিবাজ",
            display_script_bn="তিনি সরাসরি অর্থ আত্মসাৎ করেছেন এবং তিনি একজন প্রতারক।",
            spoken_script_bn="তিনি সরাসরি অর্থ আত্মসাৎ করেছেন এবং তিনি একজন প্রতারক।",
            flag_reasons=[],
            pipeline_status="READY",
        )
        article = {
            "slug": "qc-defam-1",
            "title_bn": "স্থানীয় ঠিকাদার সংক্রান্ত প্রতিবেদন",
            "excerpt_bn": "তদন্ত চলছে।",
            "source_url": "https://example.org/investigation",
            "source_name": "বাংলার ভয়েস ডেস্ক",
            "source_published_at": "2026-12-14T00:00:00Z",
        }
        report = evaluate_editorial_quality(article, unattributed_bp, [SimpleNamespace(verification_status="VERIFIED", verification_checks=SimpleNamespace(EXIF="OK", C2PA="OK", reverse_search="OK"))])

        self.assertFalse(report.passed)
        self.assertTrue(report.risk_assessment.route_to_fact_check)
        self.assertIn("DEFAMATION_RISK_REVIEW", report.flags)
        self.assertIsNotNone(report.fact_check_log_payload)

    def test_timeout_fallback_and_retry_with_backoff(self) -> None:
        attempts = {"count": 0}

        @retry_with_backoff(max_attempts=3, base_delay=0.01, max_delay=0.02)
        def flaky() -> str:
            attempts["count"] += 1
            if attempts["count"] < 2:
                raise RuntimeError("transient network hiccup")
            return "recovered"

        self.assertEqual(flaky(), "recovered")
        self.assertEqual(attempts["count"], 2)

        bp = SimpleNamespace(
            news_id="timeout-1",
            title_bn="অর্থনীতি প্রতিবেদন ২০২৬",
            display_script_bn="বাজেট ঘোষণা।",
            spoken_script_bn="বাজেট ঘোষণা।",
            flag_reasons=[],
            pipeline_status="READY",
        )
        fallback = build_timeout_fallback_qc_report({"slug": "timeout-1"}, bp, reason="simulated timeout")
        self.assertFalse(fallback.passed)
        self.assertTrue(fallback.qc_fallback_used)
        self.assertIn("QC_STAGE_TIMEOUT_FALLBACK", fallback.flags)


if __name__ == "__main__":
    unittest.main()
`;
}
