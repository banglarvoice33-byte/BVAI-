// Offline proof for storage-retention.mjs: a Storage master is deleted only when YouTube is confirmed alive and every delivery
// is finished; dry run is the default; the Nov-2026 masters that have NO YouTube copy can never be touched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { runRetention, assess, boundedInt, youtubeIsAlive, BUCKET } from '../storage-retention.mjs';

const NOW = Date.parse('2026-12-10T12:00:00Z');
const PATH = '0d562de7-3615-4d92-870d-abb0b6e7569d/47c2b92f-867d-409f-97af-f453f0b96456-5539ef6c.mp4';
const quiet = () => {};

/** Fake supabase client: canned rows per table; records every chained call and every write. */
function fakeDb({ videos = [], jobs = [], outbox = [], removeError = null, updateError = null, videosError = null } = {}) {
  const log = { videosCalls: [], removed: [], updates: [] };
  const rowsFor = { video_generation_jobs: jobs, video_delivery_outbox: outbox };
  return {
    log,
    from(table) {
      const state = { table, calls: [] };
      const chain = new Proxy({}, {
        get(_, method) {
          if (method === 'then') {
            const result = table === 'videos' ? { data: videos, error: videosError } : { data: rowsFor[table] ?? [], error: null };
            if (table === 'videos') log.videosCalls = state.calls;
            return (resolve) => Promise.resolve(result).then(resolve);
          }
          if (method === 'update') return (patch) => { state.patch = patch; state.calls.push(['update', patch]); return chain; };
          return (...args) => {
            state.calls.push([method, ...args]);
            if (state.patch && method === 'eq') {
              log.updates.push({ patch: state.patch, where: args });
              return Promise.resolve({ error: updateError });
            }
            return chain;
          };
        },
      });
      return chain;
    },
    storage: { from: (bucket) => ({ remove: async (paths) => { log.removed.push({ bucket, paths }); return { data: [], error: removeError }; } }) },
  };
}
const alive = async () => ({ ok: true });
const gone = async () => ({ ok: false, status: 404 });
const video = (over = {}) => ({ id: 'v1', youtube_id: 'EI70OMjh-DI', created_at: '2026-12-01T00:00:00Z', ...over });
const env = (over = {}) => ({ VIDEO_RETENTION_APPLY: 'true', ...over });

test('dry run is the default: reports what it would delete and changes nothing', async () => {
  const db = fakeDb({ videos: [video()], jobs: [{ render_path: PATH }] });
  const summary = await runRetention({ db, fetchImpl: alive, env: {}, now: NOW, log: quiet });
  assert.deepEqual(summary, { candidates: 1, purged: 0, would_purge: 1, skipped: 0, failed: 0, files: 1 });
  assert.equal(db.log.removed.length, 0);
  assert.equal(db.log.updates.length, 0);
});

test('apply deletes the master from the reels bucket, then marks the row and clears the dead video_url', async () => {
  const db = fakeDb({ videos: [video()], jobs: [{ render_path: PATH }, { render_path: PATH }], outbox: [{ platform: 'youtube', status: 'succeeded' }] });
  const summary = await runRetention({ db, fetchImpl: alive, env: env(), now: NOW, log: quiet });
  assert.equal(summary.purged, 1);
  assert.deepEqual(db.log.removed, [{ bucket: BUCKET, paths: [PATH] }], 'duplicate render_path is deleted once');
  assert.equal(db.log.updates.length, 1);
  assert.equal(db.log.updates[0].patch.video_url, '');
  assert.equal(db.log.updates[0].patch.storage_purged_at, new Date(NOW).toISOString());
  assert.deepEqual(db.log.updates[0].where, ['id', 'v1']);
});

test('candidate query: published, has a YouTube id, not purged, older than the retention window (default 3 days)', async () => {
  const db = fakeDb({ videos: [] });
  await runRetention({ db, fetchImpl: alive, env: env(), now: NOW, log: quiet });
  const calls = db.log.videosCalls.map((c) => JSON.stringify(c));
  assert.ok(calls.includes(JSON.stringify(['eq', 'status', 'published'])));
  assert.ok(calls.includes(JSON.stringify(['not', 'youtube_id', 'is', null])));
  assert.ok(calls.includes(JSON.stringify(['is', 'storage_purged_at', null])));
  assert.ok(calls.includes(JSON.stringify(['lt', 'created_at', new Date(NOW - 3 * 86_400_000).toISOString()])));
});

test('keeps the master while any delivery is unfinished (queued, retrying, processing, needs_reconciliation, dead_letter)', async () => {
  for (const status of ['queued', 'retrying', 'processing', 'needs_reconciliation', 'dead_letter']) {
    const db = fakeDb({ videos: [video()], jobs: [{ render_path: PATH }], outbox: [{ platform: 'youtube', status: 'succeeded' }, { platform: 'facebook', status }] });
    const summary = await runRetention({ db, fetchImpl: alive, env: env(), now: NOW, log: quiet });
    assert.equal(summary.skipped, 1, status);
    assert.equal(db.log.removed.length, 0, status);
  }
});

test('keeps the master when YouTube does not confirm the video (404, 401, network error): never delete the only copy', async () => {
  for (const fetchImpl of [gone, async () => ({ ok: false, status: 401 }), async () => { throw new Error('ECONNRESET'); }]) {
    const db = fakeDb({ videos: [video()], jobs: [{ render_path: PATH }] });
    const summary = await runRetention({ db, fetchImpl, env: env(), now: NOW, log: quiet });
    assert.equal(summary.purged, 0);
    assert.equal(db.log.removed.length, 0);
  }
});

test('a video without a YouTube id (the November masters, 20-27 MB each) is never eligible, even if a query returned it', async () => {
  const db = fakeDb({ videos: [video({ youtube_id: null }), video({ id: 'v2', youtube_id: '' }), video({ id: 'v3', youtube_id: 'short' })], jobs: [{ render_path: PATH }] });
  const summary = await runRetention({ db, fetchImpl: alive, env: env(), now: NOW, log: quiet });
  assert.equal(summary.skipped, 3);
  assert.equal(db.log.removed.length, 0);
});

test('refuses anything that is not a bucket-relative <uuid>/<name>.mp4 path (folders, traversal, other types, empty)', async () => {
  for (const bad of ['', '/', 'reels/', '../secrets.mp4', `${PATH.split('/')[0]}/`, `${PATH.split('/')[0]}/thumb.jpg`, 'plain.mp4', `${PATH}/../../x.mp4`]) {
    const db = fakeDb({ videos: [video()], jobs: [{ render_path: PATH }, { render_path: bad }] });
    const verdict = await assess(db, video(), alive);
    assert.equal(verdict.purge, false, JSON.stringify(bad));
    assert.equal(verdict.reason, 'unsafe_path', JSON.stringify(bad));
  }
  const noPath = await assess(fakeDb({ jobs: [] }), video(), alive);
  assert.equal(noPath.reason, 'no_storage_path');
});

test('a failed delete leaves the row untouched; a failed mark is reported and repaired by the next run (remove is idempotent)', async () => {
  let db = fakeDb({ videos: [video()], jobs: [{ render_path: PATH }], removeError: { message: 'storage down' } });
  let summary = await runRetention({ db, fetchImpl: alive, env: env(), now: NOW, log: quiet });
  assert.equal(summary.failed, 1); assert.equal(db.log.updates.length, 0);
  db = fakeDb({ videos: [video()], jobs: [{ render_path: PATH }], updateError: { message: 'db down' } });
  summary = await runRetention({ db, fetchImpl: alive, env: env(), now: NOW, log: quiet });
  assert.equal(summary.failed, 1); assert.equal(summary.purged, 0);
});

test('a candidate query error is fatal (never guess), and a bad max/days setting falls back to the safe default', async () => {
  await assert.rejects(runRetention({ db: fakeDb({ videosError: { message: 'boom' } }), fetchImpl: alive, env: env(), now: NOW, log: quiet }), /Candidate query failed: boom/);
  assert.equal(boundedInt('abc', 3, 1, 365), 3);
  assert.equal(boundedInt('0', 3, 1, 365), 3, 'zero days would delete today\'s videos');
  assert.equal(boundedInt('2.5', 3, 1, 365), 3);
  assert.equal(boundedInt('-1', 3, 1, 365), 3);
  assert.equal(boundedInt('9999', 3, 1, 365), 3);
  assert.equal(boundedInt('7', 3, 1, 365), 7);
  assert.equal(boundedInt(undefined, 25, 1, 200), 25);
});

test('youtubeIsAlive builds the oEmbed URL from a validated id only', async () => {
  const seen = [];
  assert.equal(await youtubeIsAlive('EI70OMjh-DI', async (url) => { seen.push(url); return { ok: true }; }), true);
  assert.match(seen[0], /^https:\/\/www\.youtube\.com\/oembed\?format=json&url=https%3A%2F%2Fwww\.youtube\.com%2Fwatch%3Fv%3DEI70OMjh-DI$/);
  assert.equal(await youtubeIsAlive('x"; drop', async () => { seen.push('called'); return { ok: true }; }), false);
  assert.equal(seen.length, 1, 'no request for a malformed id');
});
