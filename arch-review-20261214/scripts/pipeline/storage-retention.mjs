// Storage retention: YouTube is the permanent copy, the private `reels` Storage MP4 is only a delivery master.
//
// Why: every render leaves ~8-25 MB in Supabase Storage (free quota 1 GB; ~512 MB were already used and the footprint
// grows by ~80 MB/day). The website plays YouTube-hosted videos from YouTube alone (frontend/lib/supabase/published-videos.ts),
// so a master that has done its job can be deleted without breaking playback.
//
// A master is deleted ONLY when all of these hold (anything uncertain = keep):
//   1. the video is published, older than VIDEO_STORAGE_RETENTION_DAYS (default 3) and not purged yet;
//   2. videos.youtube_id is set (mirrored from a PUBLIC delivery receipt) AND YouTube's oEmbed endpoint answers 200 right now
//      (a deleted/private/non-embeddable video answers 401/404, so we never delete the only copy);
//   3. every delivery-outbox row of the video is succeeded/cancelled (queued, retrying, processing, needs_reconciliation and
//      dead_letter rows still need the master: a re-delivery to Facebook/TikTok downloads it from here);
//   4. each path is a bucket-relative `<uuid>/<name>.mp4` (never a prefix, folder or other file type).
// Order is delete-then-mark, so a crash in between is repaired by the next run (Storage remove is idempotent).
//
// Default is a DRY RUN. Apply with VIDEO_RETENTION_APPLY=true. Env: VIDEO_RETENTION_MAX_PER_RUN (default 25).
import { fileURLToPath } from 'node:url';

export const BUCKET = 'reels';
const SAFE_PATH = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/[A-Za-z0-9._-]{8,}\.mp4$/i;
const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const DONE_STATES = new Set(['succeeded', 'cancelled']);

/** Integer in [min, max]; anything else (unset, "abc", "0.5", out of range) falls back to the default. */
export function boundedInt(raw, fallback, min, max) {
  const n = Number(raw);
  return Number.isInteger(n) && n >= min && n <= max ? n : fallback;
}

/** True only when YouTube itself confirms the video is public and embeddable right now. Network trouble = false (keep the file). */
export async function youtubeIsAlive(id, fetchImpl = fetch) {
  if (!YOUTUBE_ID.test(id || '')) return false;
  try {
    const url = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`;
    const res = await fetchImpl(url, { signal: AbortSignal.timeout(10_000), headers: { 'user-agent': 'BVAI-Retention/1.0' } });
    return res.ok === true;
  } catch { return false; }
}

/** Decide one video. Returns { purge: boolean, reason, paths }. Pure of side effects except reads. */
export async function assess(db, video, fetchImpl) {
  if (!YOUTUBE_ID.test(video.youtube_id || '')) return { purge: false, reason: 'no_youtube_id', paths: [] };
  const { data: jobs, error: jobsError } = await db.from('video_generation_jobs').select('render_path').eq('video_id', video.id).not('render_path', 'is', null);
  if (jobsError) return { purge: false, reason: 'jobs_lookup_failed', paths: [] };
  const paths = [...new Set((jobs || []).map((j) => j.render_path).filter((p) => typeof p === 'string'))];
  if (!paths.length) return { purge: false, reason: 'no_storage_path', paths };
  if (!paths.every((p) => SAFE_PATH.test(p))) return { purge: false, reason: 'unsafe_path', paths: [] };
  const { data: outbox, error: outboxError } = await db.from('video_delivery_outbox').select('platform,status').eq('video_id', video.id);
  if (outboxError) return { purge: false, reason: 'outbox_lookup_failed', paths: [] };
  const open = (outbox || []).filter((row) => !DONE_STATES.has(row.status));
  if (open.length) return { purge: false, reason: `delivery_open:${open.map((r) => `${r.platform}=${r.status}`).join(',')}`, paths: [] };
  if (!(await youtubeIsAlive(video.youtube_id, fetchImpl))) return { purge: false, reason: 'youtube_unavailable', paths: [] };
  return { purge: true, reason: 'eligible', paths };
}

export async function runRetention({ db, fetchImpl = fetch, env = process.env, now = Date.now(), log = console.log } = {}) {
  const days = boundedInt(env.VIDEO_STORAGE_RETENTION_DAYS, 3, 1, 365);
  const max = boundedInt(env.VIDEO_RETENTION_MAX_PER_RUN, 25, 1, 200);
  const apply = env.VIDEO_RETENTION_APPLY === 'true';
  const cutoff = new Date(now - days * 86_400_000).toISOString();
  log(`storage-retention: ${apply ? 'APPLY' : 'DRY RUN (set VIDEO_RETENTION_APPLY=true to delete)'}; keep ${days} day(s); cutoff ${cutoff}; max ${max}`);

  const { data: videos, error } = await db.from('videos')
    .select('id,youtube_id,created_at')
    .eq('status', 'published').not('youtube_id', 'is', null).is('storage_purged_at', null).lt('created_at', cutoff)
    .order('created_at', { ascending: true }).limit(max);
  if (error) throw new Error(`Candidate query failed: ${error.message}`);

  const summary = { candidates: (videos || []).length, purged: 0, would_purge: 0, skipped: 0, failed: 0, files: 0 };
  for (const video of videos || []) {
    const verdict = await assess(db, video, fetchImpl);
    if (!verdict.purge) { summary.skipped++; log(`  keep ${video.id}: ${verdict.reason}`); continue; }
    if (!apply) { summary.would_purge++; summary.files += verdict.paths.length; log(`  would delete ${verdict.paths.length} file(s) of ${video.id} (youtube ${video.youtube_id})`); continue; }
    const { error: removeError } = await db.storage.from(BUCKET).remove(verdict.paths);
    if (removeError) { summary.failed++; log(`  FAILED to delete files of ${video.id}: ${removeError.message}`); continue; }
    // video_url pointed at the deleted file; '' (the column default) keeps every consumer from emitting a dead link.
    const { error: markError } = await db.from('videos').update({ storage_purged_at: new Date(now).toISOString(), video_url: '' }).eq('id', video.id);
    if (markError) { summary.failed++; log(`  files deleted but ${video.id} not marked (next run repairs it): ${markError.message}`); continue; }
    summary.purged++; summary.files += verdict.paths.length;
    log(`  deleted ${verdict.paths.length} file(s) of ${video.id}`);
  }
  log(`storage-retention summary ${JSON.stringify(summary)}`);
  return summary;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const { createClient } = await import('@supabase/supabase-js');
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) { console.error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required'); process.exit(1); }
  const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
  try { const summary = await runRetention({ db }); process.exit(summary.failed ? 1 : 0); }
  catch (error) { console.error(error.message); process.exit(1); }
}
