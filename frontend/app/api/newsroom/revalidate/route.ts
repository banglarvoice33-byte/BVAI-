import { createHmac, timingSafeEqual } from 'crypto';
import { revalidatePath, revalidateTag } from 'next/cache';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { categorySlug, isKnownCategorySlug } from '../../../../lib/category';
import { canonicalSiteUrl } from '../../../../lib/site';
import { submitIndexNow } from '../../../../lib/indexnow';
import {
  extractProvidedKey,
  ingestConfigured,
  ingestExpectedKey,
  ingestKeyOk,
} from '../../../../lib/ingest-auth';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

const MAX_WEBHOOK_BYTES = 64 * 1024;
const CLOUDFLARE_BATCH_LIMIT = 30;
const HMAC_MAX_SKEW_SEC = 300;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SITE = canonicalSiteUrl();

const WebhookRecordSchema = z
  .object({
    id: z.string().optional(),
    slug: z.string().optional(),
    status: z.string().optional(),
    category: z.string().optional(),
    category_key: z.string().optional(),
  })
  .passthrough();

const RevalidateWebhookSchema = z
  .object({
    type: z.string().optional(),
    table: z.string().optional(),
    record: WebhookRecordSchema.nullable().optional(),
    old_record: WebhookRecordSchema.nullable().optional(),
  })
  .passthrough();

type WebhookRecord = z.infer<typeof WebhookRecordSchema>;

function json(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function articlePathSegment(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const slug = value.trim();
  if (!slug || slug.length > 200 || /[\/?#\u0000-\u001f]/u.test(slug)) return null;
  return encodeURIComponent(slug);
}

function categoryPath(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const slug = categorySlug(value);
  return isKnownCategorySlug(slug) ? `/category/${slug}` : null;
}

function verifyWebhookHmac(req: Request, rawBody: string): { ok: boolean; reason?: string } {
  const hmacSecret = process.env.BVAI_WEBHOOK_HMAC_SECRET?.trim();
  const sigHeader = req.headers.get('x-bvai-signature')?.trim() || '';
  const tsHeader = req.headers.get('x-bvai-timestamp')?.trim() || '';
  const requireHmac = process.env.BVAI_REQUIRE_WEBHOOK_HMAC === 'true';

  if (!hmacSecret && !sigHeader) {
    return { ok: true };
  }
  if (!hmacSecret && sigHeader) {
    // Signature header sent while HMAC secret unset; still require verified ingest key above
    return requireHmac ? { ok: false, reason: 'hmac_secret_missing' } : { ok: true };
  }
  if (!sigHeader) {
    return requireHmac ? { ok: false, reason: 'missing_signature' } : { ok: true };
  }

  let message = rawBody;
  if (tsHeader) {
    const parsedTs = Number(tsHeader);
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(parsedTs) || Math.abs(nowSec - parsedTs) > HMAC_MAX_SKEW_SEC) {
      return { ok: false, reason: 'timestamp_skew_exceeded' };
    }
    message = `${tsHeader}.${rawBody}`;
  }

  const providedHex = sigHeader.replace(/^sha256=/i, '').toLowerCase();
  if (!/^[a-f0-9]{64}$/.test(providedHex)) {
    return { ok: false, reason: 'malformed_signature' };
  }

  const expectedHex = createHmac('sha256', hmacSecret!).update(message, 'utf8').digest('hex');
  const match = timingSafeEqual(Buffer.from(providedHex, 'hex'), Buffer.from(expectedHex, 'hex'));
  return match ? { ok: true } : { ok: false, reason: 'invalid_signature' };
}

type BatchPurgeReport = {
  attempted: boolean;
  ok: boolean;
  purgedCount: number;
  batches: number;
  failedBatches: Array<{ batchIndex: number; status?: number; error?: string }>;
};

async function purgeCloudflareUrls(paths: string[]): Promise<BatchPurgeReport> {
  const zoneId = process.env.CLOUDFLARE_ZONE_ID?.trim();
  const apiToken = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!zoneId || !apiToken) {
    return { attempted: false, ok: false, purgedCount: 0, batches: 0, failedBatches: [] };
  }

  const base = SITE.replace(/\/+$/, '');
  const uniqueUrls = [...new Set(paths.map((p) => (p.startsWith('http') ? p : `${base}${p}`)))];
  const chunks: string[][] = [];
  for (let i = 0; i < uniqueUrls.length; i += CLOUDFLARE_BATCH_LIMIT) {
    chunks.push(uniqueUrls.slice(i, i + CLOUDFLARE_BATCH_LIMIT));
  }

  const failedBatches: Array<{ batchIndex: number; status?: number; error?: string }> = [];
  let purgedCount = 0;

  for (let idx = 0; idx < chunks.length; idx++) {
    const files = chunks[idx];
    try {
      const resp = await fetch(`https://api.cloudflare.com/client/v4/zones/${zoneId}/purge_cache`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ files }),
        signal: AbortSignal.timeout(5000),
      });
      if (resp.ok) {
        purgedCount += files.length;
      } else {
        failedBatches.push({ batchIndex: idx, status: resp.status, error: `http_${resp.status}` });
        console.error(
          JSON.stringify({
            event: 'cloudflare_purge_partial_failure',
            batchIndex: idx,
            status: resp.status,
            count: files.length,
          }),
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'network_error';
      failedBatches.push({ batchIndex: idx, error: msg });
      console.error(
        JSON.stringify({
          event: 'cloudflare_purge_partial_failure',
          batchIndex: idx,
          error: msg,
          count: files.length,
        }),
      );
    }
  }

  return {
    attempted: true,
    ok: failedBatches.length === 0,
    purgedCount,
    batches: chunks.length,
    failedBatches,
  };
}

export async function POST(req: Request) {
  if (!ingestConfigured()) {
    return json({ error: 'ingest_unconfigured' }, 500);
  }
  const provided = extractProvidedKey(req);
  if (!ingestKeyOk(provided, ingestExpectedKey())) {
    return json({ error: 'unauthorized' }, 401);
  }

  const rawBody = await req.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_WEBHOOK_BYTES) {
    return json({ error: 'payload_too_large' }, 413);
  }

  const hmacCheck = verifyWebhookHmac(req, rawBody);
  if (!hmacCheck.ok) {
    return json({ error: hmacCheck.reason || 'invalid_signature' }, 401);
  }

  let parsedRaw: unknown;
  try {
    parsedRaw = JSON.parse(rawBody);
  } catch {
    return json({ error: 'invalid_json' }, 400);
  }

  const validated = RevalidateWebhookSchema.safeParse(parsedRaw);
  if (!validated.success) {
    return json({ error: 'invalid_payload', details: validated.error.issues.slice(0, 3) }, 400);
  }

  const payload = validated.data;
  const tableName = typeof payload.table === 'string' ? payload.table : '';
  const record: WebhookRecord = payload.record ?? payload;
  const oldRecord: WebhookRecord | null = payload.old_record ?? null;

  // Live ticker / live blog updates purge homepage & live feeds immediately
  if (tableName === 'breaking_tickers' || tableName === 'live_blog_entries') {
    const livePaths = ['/', '/api/public/feed.json', '/api/public/live.json'];
    for (const p of livePaths) revalidatePath(p);
    revalidateTag('articles');
    const cloudflare = await purgeCloudflareUrls(livePaths);
    return json({
      ok: true,
      revalidated: [...livePaths, 'tag:articles'],
      event: tableName,
      cloudflare,
    });
  }

  const newStatus = typeof record.status === 'string' ? record.status : null;
  const oldStatus = typeof oldRecord?.status === 'string' ? oldRecord.status : null;
  const eventType = typeof payload.type === 'string' ? payload.type.toUpperCase() : '';
  const isPublished = newStatus === 'published';
  const wasPublished = oldStatus === 'published';
  const isRemoval = wasPublished && (eventType === 'DELETE' || (newStatus !== null && newStatus !== 'published'));

  if (!isPublished && !isRemoval) {
    if (
      newStatus &&
      [
        'draft',
        'pending',
        'submitted',
        'in_fact_check',
        'fact_check',
        'approved',
        'editor_review',
        'rejected',
        'archived',
      ].includes(newStatus)
    ) {
      return json({ ok: true, skipped: true, reason: 'article_not_published' });
    }
    return json({ error: 'published_status_required' }, 400);
  }

  const records = [record, oldRecord].filter((value): value is WebhookRecord => Boolean(value));
  const articleSegments = new Set<string>();
  for (const item of records) {
    const slug = articlePathSegment(item.slug);
    if (slug) articleSegments.add(slug);
    if (typeof item.id === 'string' && UUID_RE.test(item.id)) articleSegments.add(item.id);
  }
  if (!articleSegments.size) {
    return json({ error: 'article_identifier_required' }, 400);
  }

  const paths = new Set<string>(['/', '/api/public/feed.json', '/news-sitemap.xml', '/rss.xml']);
  for (const segment of articleSegments) paths.add(`/article/${segment}`);
  for (const item of records) {
    const category = categoryPath(item.category_key) || categoryPath(item.category);
    if (category) paths.add(category);
  }

  const pathList = [...paths];
  for (const path of pathList) revalidatePath(path);
  revalidateTag('articles');

  const cloudflare = await purgeCloudflareUrls(pathList);
  const indexNowUrls = [...articleSegments].map((segment) => `${SITE}/article/${segment}`);
  const indexNow = await submitIndexNow(indexNowUrls);

  return json({
    ok: true,
    revalidated: [...pathList, 'tag:articles'],
    event: isPublished ? 'published' : 'unpublished',
    cloudflare,
    indexNow,
  });
}
