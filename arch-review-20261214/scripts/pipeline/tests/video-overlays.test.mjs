// Offline proof for the on-screen identity: end card names the production domain (never *.vercel.app), the origin badge stays
// inside the frame, captions sit lower than before yet pass the (configurable) safe-zone QC.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { publicHost, badgeWidth, CANONICAL_HOST, prepareFonts, renderBrandOverlay, renderEndCard, W, H } from '../video-compose.mjs';
import { checkCaptions, SAFE } from '../caption-qc.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const karaoke = path.resolve(here, '../vtt-to-karaoke.py');
const has = (cmd, args = ['--version']) => { try { execFileSync(cmd, args, { stdio: 'pipe' }); return true; } catch { return false; } };

test('end card host: production domain by default, never a vercel.app address, override only with a clean host name', () => {
  assert.equal(CANONICAL_HOST, 'banglarvoice24news.com');
  assert.equal(publicHost({}), 'banglarvoice24news.com');
  // SITE_URL (the Vercel deployment address) must never leak onto the screen.
  assert.equal(publicHost({ SITE_URL: 'https://bvai-chi.vercel.app' }), 'banglarvoice24news.com');
  assert.equal(publicHost({ VIDEO_END_CARD_HOST: 'bvai-chi.vercel.app' }), 'banglarvoice24news.com');
  assert.equal(publicHost({ VIDEO_END_CARD_HOST: 'preview-1.vercel.app' }), 'banglarvoice24news.com');
  for (const junk of ['localhost', '127.0.0.1', 'not a host', 'a', '<script>', 'x..com', '-bad.com']) assert.equal(publicHost({ VIDEO_END_CARD_HOST: junk }), 'banglarvoice24news.com', junk);
  assert.equal(publicHost({ VIDEO_END_CARD_HOST: 'https://www.Example.org/path?q=1' }), 'example.org');
});

test('origin badge width is bounded so a long label cannot leave the frame', () => {
  assert.ok(badgeWidth('প্রতীকী ভিজ্যুয়াল', 26, 20, 14) < 300);
  assert.equal(badgeWidth('ক'.repeat(400), 26), 460);
  assert.equal(badgeWidth('', 26, 0, 0), 150);
});

test('karaoke caption sits lower than the old 720 margin, is bounded, and passes the default safe-zone QC', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ovl-'));
  try {
    const vtt = path.join(dir, 'v.vtt');
    fs.writeFileSync(vtt, 'WEBVTT\n\n00:00:00.000 --> 00:00:00.800\nপ্রধানমন্ত্রী\n\n00:00:00.800 --> 00:00:01.500\nআজ\n');
    const run = (env, arg) => { const out = path.join(dir, 'o.ass'); execFileSync('python3', ['-I', karaoke, vtt, out, 'Hind Siliguri', ...(arg ? [arg] : [])], { env: { ...process.env, ...env } }); return fs.readFileSync(out, 'utf8'); };
    const margin = (ass) => Number(ass.split('\n').find((l) => l.startsWith('Style: Karaoke')).split(',')[21]);
    assert.equal(margin(run({})), 590);
    assert.equal(margin(run({ VIDEO_CAPTION_MARGIN_V: '650' })), 650);
    assert.equal(margin(run({ VIDEO_CAPTION_MARGIN_V: 'oops' })), 590);
    assert.equal(margin(run({ VIDEO_CAPTION_MARGIN_V: '99999' })), 900);
    assert.equal(margin(run({ VIDEO_CAPTION_MARGIN_V: '-5' })), 200);
    assert.equal(margin(run({}, '640')), 640, 'explicit CLI argument wins');
    assert.deepEqual(checkCaptions(run({})), [], 'default geometry satisfies the QC');
    assert.equal(SAFE.bottom, 0.3);
    assert.ok(checkCaptions(run({ VIDEO_CAPTION_MARGIN_V: '300' })).some((p) => /bottom \d+% UI zone/.test(p)), 'a caption pushed into the UI zone is still flagged');
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('overlay PNGs render at 1080x1920 with the bundled fonts', { skip: !has('rsvg-convert') }, () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ovl-'));
  try {
    const { env } = prepareFonts(dir);
    renderBrandOverlay(path.join(dir, 'b.png'), { sourceName: 'প্রথম আলো' }, env);
    renderEndCard(path.join(dir, 'e.png'), { host: publicHost({}) }, env);
    for (const f of ['b.png', 'e.png']) {
      const buf = fs.readFileSync(path.join(dir, f));
      assert.equal(buf.readUInt32BE(16), W); assert.equal(buf.readUInt32BE(20), H);
    }
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
