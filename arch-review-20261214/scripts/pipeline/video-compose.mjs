// Vertical 1080×1920 / 30 fps / H.264 + AAC 48 kHz composition for Bengali news shorts.
// Pure ffmpeg + rsvg-convert (Bengali shaping via HarfBuzz). Fonts are shipped with the repo, so the
// renderer does not depend on what the CI image or Termux happens to have installed.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { loudnormFilter, measureAudioAsync, voiceChain } from './audio-qc.mjs';
import { CTA } from './video-script.mjs';
import { MASTER_VIDEO_FILTER, MASTER_COLOR_ARGS } from './video-contract.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const REPO_FONTS = path.resolve(HERE, '../../frontend/public/fonts');
export const FONT_FAMILY = 'Hind Siliguri';
export const W = 1080; export const H = 1920; export const FPS = 30;
export const END_CARD_SECONDS = 5.2;
const SYMBOLIC_LABEL = 'প্রতীকী ভিজ্যুয়াল';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
const segmenter = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter('bn', { granularity: 'grapheme' }) : null;
const graphemeParts = (value) => segmenter
  ? Array.from(segmenter.segment(String(value).normalize('NFC')), (part) => part.segment)
  : Array.from(String(value).normalize('NFC'));

/** Bound every line, including an unbroken URL/word, without splitting Bengali grapheme clusters. */
export function wrapLines(text, maxLen, maxLines) {
  if (!Number.isInteger(maxLen) || maxLen < 2 || !Number.isInteger(maxLines) || maxLines < 1) throw new Error('Invalid headline line budget');
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean).flatMap((token) => {
    const chars = graphemeParts(token); const chunks = [];
    for (let i = 0; i < chars.length; i += maxLen) chunks.push(chars.slice(i, i + maxLen).join(''));
    return chunks;
  });
  const lines = []; let line = ''; let truncated = false;
  for (const token of tokens) {
    const candidate = line ? `${line} ${token}` : token;
    if (line && graphemeParts(candidate).length > maxLen) {
      lines.push(line); line = '';
      if (lines.length === maxLines) { truncated = true; break; }
    }
    line = line ? `${line} ${token}` : token;
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (truncated) lines[maxLines - 1] = graphemeParts(lines[maxLines - 1]).slice(0, maxLen - 1).join('').trimEnd() + '…';
  return lines.length ? lines : [''];
}

/** fontconfig profile: repo fonts + system fonts, with a private cache, so rsvg/libass always find Bengali glyphs. */
export function prepareFonts(jobDir) {
  const fontsDir = path.join(jobDir, 'fonts');
  fs.mkdirSync(fontsDir, { recursive: true });
  for (const file of fs.existsSync(REPO_FONTS) ? fs.readdirSync(REPO_FONTS).filter((f) => /^HindSiliguri-.*\.ttf$/.test(f)) : []) fs.copyFileSync(path.join(REPO_FONTS, file), path.join(fontsDir, file));
  if (!fs.readdirSync(fontsDir).length) throw new Error('Bundled Bengali fonts missing (frontend/public/fonts/HindSiliguri-*.ttf)');
  const conf = path.join(jobDir, 'fonts.conf');
  fs.writeFileSync(conf, `<?xml version="1.0"?><!DOCTYPE fontconfig SYSTEM "fonts.dtd"><fontconfig>
<include ignore_missing="yes">/etc/fonts/fonts.conf</include>
<include ignore_missing="yes">/data/data/com.termux/files/usr/etc/fonts/fonts.conf</include>
<dir>${esc(fontsDir)}</dir><cachedir>${esc(path.join(jobDir, 'fc-cache'))}</cachedir></fontconfig>`);
  return { fontsDir, env: { ...process.env, FONTCONFIG_FILE: conf } };
}

const FONT = `'${FONT_FAMILY}','Noto Sans Bengali','Lohit Bengali',sans-serif`;
function svgToPng(svg, outFile, env) {
  if (!outFile.endsWith('.png')) throw new Error('Overlay output must be a PNG');
  const svgFile = outFile.replace(/\.png$/, '.svg');
  fs.writeFileSync(svgFile, svg, 'utf8');
  try {
    execFileSync('rsvg-convert', ['-f', 'png', '-w', String(W), '-h', String(H), '-o', outFile, svgFile], { timeout: 60000, env });
  } finally { fs.rmSync(svgFile, { force: true }); }
}
// --- Visual identity: a deep-navy "LED news screen" palette (red = brand, amber = emphasis, cool white = text). -------------
const NAVY = '#0B1F44'; const NAVY_DEEP = '#06112A'; const RED = '#E5173F'; const RED_DEEP = '#A8001F';
const AMBER = '#FFC83D'; const WHITE = '#F4F8FF'; const MUTED = '#C9D6EE';
const svg = (inner) => `<?xml version="1.0" encoding="UTF-8"?><svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg"><defs>
<linearGradient id="top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NAVY_DEEP}" stop-opacity=".78"/><stop offset=".55" stop-color="${NAVY_DEEP}" stop-opacity=".30"/><stop offset="1" stop-color="${NAVY_DEEP}" stop-opacity="0"/></linearGradient>
<linearGradient id="bot" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${NAVY_DEEP}" stop-opacity=".86"/><stop offset=".45" stop-color="${NAVY_DEEP}" stop-opacity=".42"/><stop offset=".8" stop-color="${NAVY_DEEP}" stop-opacity=".10"/><stop offset="1" stop-color="${NAVY_DEEP}" stop-opacity="0"/></linearGradient>
<linearGradient id="panel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NAVY}" stop-opacity=".93"/><stop offset="1" stop-color="${NAVY_DEEP}" stop-opacity=".93"/></linearGradient>
<linearGradient id="brand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${RED}"/><stop offset="1" stop-color="${RED_DEEP}"/></linearGradient>
<linearGradient id="accent" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${RED}"/><stop offset="1" stop-color="${AMBER}"/></linearGradient>
<linearGradient id="endbg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0A1B40" stop-opacity=".95"/><stop offset="1" stop-color="#030816" stop-opacity=".97"/></linearGradient></defs>${inner}</svg>`;
const text = (x, y, size, fill, content, { weight = 'normal', anchor = 'start', opacity = 1 } = {}) =>
  `<text x="${x}" y="${y}" font-family="${FONT}" font-size="${size}" font-weight="${weight}" fill="${fill}" fill-opacity="${opacity}" text-anchor="${anchor}">${esc(content)}</text>`;
/** Bold text with a 2 px dark drop shadow underneath (one extra node, no SVG filter: cheap on the free-tier CPU). */
const shadowed = (x, y, size, fill, content, opts = {}) => text(x + 2, y + 3, size, '#000', content, { ...opts, opacity: .45 }) + text(x, y, size, fill, content, opts);

/**
 * Badge width from the code-point count (Hind Siliguri Bold measures ~0.42 em per Bengali code point, conjunct pieces and vowel
 * signs included; 0.46 leaves a safety margin), bounded so a long label can never leave the frame.
 */
export function badgeWidth(label, size, pad = 24, extra = 0) {
  return Math.min(460, Math.max(150, Math.round([...String(label).normalize('NFC')].length * size * 0.46 + pad * 2 + extra)));
}

/** Persistent layer: brand, honest visual-origin label, and the credited source. */
export function renderBrandOverlay(outFile, { sourceName, visualLabel = SYMBOLIC_LABEL }, env) {
  const labelSize = 26; const lw = badgeWidth(visualLabel, labelSize, 20, 14); const lx = W - 40 - lw;
  const source = sourceName
    ? `<text x="48" y="${H - 52}" font-family="${FONT}" font-size="32" font-weight="bold" fill="${WHITE}"><tspan fill="${AMBER}">সূত্র:</tspan> ${esc(sourceName)}</text>` : '';
  svgToPng(svg(
    `<rect x="0" y="0" width="${W}" height="360" fill="url(#top)"/><rect x="0" y="${H - 820}" width="${W}" height="820" fill="url(#bot)"/>`
    // Brand: red enamel pill with a fine amber under-line.
    + `<rect x="40" y="62" rx="12" width="300" height="66" fill="url(#brand)"/><rect x="52" y="124" width="276" height="3" rx="1.5" fill="${AMBER}"/>`
    + shadowed(190, 108, 36, '#fff', 'বাংলার ভয়েস', { weight: 'bold', anchor: 'middle' })
    // Origin label: smaller than before and deep navy glass with an amber hairline, so it informs without competing with the story.
    + `<rect x="${lx}" y="72" rx="10" width="${lw}" height="46" fill="${NAVY_DEEP}" fill-opacity=".9" stroke="${AMBER}" stroke-opacity=".75" stroke-width="1.6"/>`
    + `<circle cx="${lx + 24}" cy="95" r="5.5" fill="${AMBER}"/>`
    + text(lx + 38 + (lw - 38) / 2, 105, labelSize, AMBER, visualLabel, { weight: 'bold', anchor: 'middle' })
    + source,
  ), outFile, env);
}
export function renderHeadlineBig(outFile, title, env) {
  const lines = wrapLines(title, 23, 4); const top = 200; const height = 56 + lines.length * 72;
  svgToPng(svg(`<rect x="36" y="${top}" rx="20" width="1008" height="${height}" fill="url(#panel)"/>`
    + `<rect x="37" y="${top + 1}" rx="19" width="1006" height="${height - 2}" fill="none" stroke="#fff" stroke-opacity=".14" stroke-width="1.5"/>`
    + `<rect x="36" y="${top}" width="14" height="${height}" rx="6" fill="url(#accent)"/>`
    + lines.map((l, i) => shadowed(78, top + 78 + i * 72, 56, WHITE, l, { weight: 'bold' })).join('')), outFile, env);
}
export function renderHeadlineSmall(outFile, title, env) {
  const lines = wrapLines(title, 36, 2); const top = 168; const height = 34 + lines.length * 52;
  svgToPng(svg(`<rect x="36" y="${top}" rx="14" width="1008" height="${height}" fill="url(#panel)" fill-opacity=".85"/>`
    + `<rect x="36" y="${top}" width="9" height="${height}" rx="4" fill="url(#accent)"/>`
    + lines.map((l, i) => shadowed(66, top + 56 + i * 52, 40, WHITE, l, { weight: 'bold' })).join('')), outFile, env);
}

/** Public web address shown on the end card. */
export const CANONICAL_HOST = 'banglarvoice24news.com';
const HOST_RE = /^(?=.{4,253}$)([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;
/**
 * The end card always names the production domain. VIDEO_END_CARD_HOST overrides it (e.g. a future rebrand); anything that is not a
 * plain public host name - a URL, a typo, localhost, a *.vercel.app preview address - is ignored rather than printed on air.
 * SITE_URL is deliberately NOT consulted: it is also the Vercel deployment address and used to leak onto the screen.
 */
export function publicHost(env = process.env) {
  const raw = String(env.VIDEO_END_CARD_HOST || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').replace(/^www\./, '');
  return HOST_RE.test(raw) && !/(^|\.)vercel\.app$/.test(raw) ? raw : CANONICAL_HOST;
}

export function renderEndCard(outFile, { host }, env) {
  const [a, b] = CTA.replace(/।$/, '').split(' বাংলার ভয়েস ');
  const label = host ? esc(host) : '';
  const pillW = Math.min(980, Math.round([...String(host || '')].length * 29 + 96));
  svgToPng(svg(`<rect x="0" y="0" width="${W}" height="${H}" fill="url(#endbg)"/>`
    + `<rect x="${W / 2 - 60}" y="470" width="120" height="5" rx="2.5" fill="url(#accent)"/>`
    + shadowed(W / 2, 640, 70, WHITE, a, { weight: 'bold', anchor: 'middle' })
    + shadowed(W / 2, 782, 112, '#FF4560', 'বাংলার ভয়েস', { weight: 'bold', anchor: 'middle' })
    + shadowed(W / 2, 900, 62, WHITE, b, { weight: 'bold', anchor: 'middle' })
    + (host ? `<rect x="${(W - pillW) / 2}" y="968" rx="38" width="${pillW}" height="86" fill="${NAVY_DEEP}" fill-opacity=".9" stroke="${AMBER}" stroke-width="3"/>`
      + text(W / 2, 1028, 50, AMBER, label, { weight: 'bold', anchor: 'middle' }) : '')), outFile, env);
}
export function renderCreditStrip(outFile, creditLine, env) {
  const line = [...creditLine].slice(0, 78).join('');
  svgToPng(svg(`<rect x="36" y="${H - 168}" rx="12" width="1008" height="52" fill="${NAVY_DEEP}" fill-opacity=".66"/>${text(54, H - 131, 26, MUTED, line)}`), outFile, env);
}

function threads() {
  const value = Number(process.env.VIDEO_THREADS || 2);
  if (!Number.isInteger(value) || value < 1 || value > 16) throw new Error('VIDEO_THREADS must be an integer from 1 to 16');
  return String(value);
}
export function encoderArgs() {
  const preset = process.env.VIDEO_X264_PRESET || process.env.VIDEO_ENCODER_PRESET || process.env.VIDEO_PRESET || 'veryfast';
  if (!['ultrafast', 'superfast', 'veryfast', 'faster', 'fast', 'medium', 'slow', 'slower', 'veryslow'].includes(preset)) throw new Error('Invalid x264 preset');
  // Optional low-memory/size profile (unset = unchanged behaviour). Lookahead and B-frame buffers are whole 1080x1920 frames,
  // which is what pushes a 512 MB instance over its limit; a VBV cap keeps the master far below the 100 MiB upload bound.
  const crf = Number(process.env.VIDEO_CRF || 21);
  if (!Number.isInteger(crf) || crf < 16 || crf > 32) throw new Error('VIDEO_CRF must be an integer from 16 to 32');
  const extra = [];
  const params = String(process.env.VIDEO_X264_PARAMS || '').trim();
  if (params) {
    if (!/^[a-z0-9_.-]+=[a-z0-9_.-]+(:[a-z0-9_.-]+=[a-z0-9_.-]+)*$/i.test(params)) throw new Error('VIDEO_X264_PARAMS must be colon-separated key=value pairs');
    extra.push('-x264-params', params);
  }
  if (process.env.VIDEO_MAXRATE_KBPS) {
    const kbps = Number(process.env.VIDEO_MAXRATE_KBPS);
    if (!Number.isInteger(kbps) || kbps < 500 || kbps > 50000) throw new Error('VIDEO_MAXRATE_KBPS must be an integer from 500 to 50000');
    extra.push('-maxrate', `${kbps}k`, '-bufsize', `${kbps * 2}k`);
  }
  return ['-c:v', 'libx264', '-preset', preset, '-crf', String(crf), ...extra, '-threads', threads(), '-r', String(FPS), ...MASTER_COLOR_ARGS];
}
/** `-af <voice polish>` for the narration pre-pass (empty when VIDEO_VOICE_POLISH=off); measured and shipped signal stay identical. */
const voiceFilterArgs = () => { const chain = voiceChain(); return chain ? ['-af', chain] : []; };
/**
 * House look for every B-roll clip, so footage from Wikimedia, Pixabay, Pexels... reads as one channel instead of a collage:
 * a touch more contrast and colour (stock clips are usually flat) and a gentle vignette that pulls the eye to the centre.
 * Both are per-pixel multiplies with the vignette gain computed once (eval=init), so the CPU cost is negligible.
 * VIDEO_GRADE=off removes them (instant rollback).
 */
const gradeOn = () => !/^(0|off|false|no)$/i.test(String(process.env.VIDEO_GRADE ?? '').trim());
export const gradeFilter = () => (gradeOn() ? ',eq=contrast=1.06:saturation=1.14:gamma=0.97' : '');
export const vignetteFilter = () => (gradeOn() ? ',vignette=angle=PI/7:eval=init' : '');
/** Optional music bed: VIDEO_BGM=off disables; VIDEO_BGM_FILE pins a track; otherwise one file from assets/bgm/ (rotating by day). */
export const BGM_DIR = path.resolve(HERE, '../../assets/bgm');
export function findMusicBed(env = process.env, dir = BGM_DIR, now = new Date()) {
  if (/^(0|off|false|no)$/i.test(String(env.VIDEO_BGM ?? '').trim())) return null;
  const pinned = String(env.VIDEO_BGM_FILE || '').trim();
  if (pinned) return fs.existsSync(pinned) ? path.resolve(pinned) : null;
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => /\.(mp3|m4a|wav|ogg|flac)$/i.test(f)).sort(); } catch { return null; }
  if (!files.length) return null;
  const day = Math.floor(now.getTime() / 86400000);
  return path.join(dir, files[day % files.length]);
}

/**
 * Narration → the exact stereo/48 kHz signal that is measured AND shipped: voice polish chain, then (when a licensed track is
 * available) a music bed ducked under the speech by a side-chain compressor, fading in/out, running to the very end of the video.
 * Measuring after the mix keeps loudnorm's linear second pass exact. Any bed failure falls back to the plain voice: a missing or
 * corrupt track must never fail a render.
 */
export async function buildMasterAudio({ audioPath, stereo, total, env, signal, bgmFile = findMusicBed(), level = Number(process.env.VIDEO_BGM_DB ?? -25) }) {
  const chain = voiceChain();
  const voice = `[0:a]${chain ? `${chain},` : ''}aresample=48000,aformat=channel_layouts=stereo,apad=whole_dur=${Number(total).toFixed(3)}`;
  if (bgmFile && Number.isFinite(level) && level <= -12 && level >= -45) {
    const t = Number(total); const fadeOutAt = Math.max(0, t - 2.5).toFixed(3);
    const graph = `${voice},asplit=2[v1][v2];`
      + `[1:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=110,lowpass=f=9500,volume=${level}dB,afade=t=in:d=1.5,afade=t=out:st=${fadeOutAt}:d=2.5[bg];`
      + `[bg][v2]sidechaincompress=threshold=0.04:ratio=3:attack=20:release=600:makeup=1[duck];`
      + `[v1][duck]amix=inputs=2:duration=first:dropout_transition=0:normalize=0[mix]`;
    try {
      await run(['-i', audioPath, '-stream_loop', '-1', '-i', bgmFile, '-filter_complex', graph, '-map', '[mix]', '-t', t.toFixed(3), '-ar', '48000', '-ac', '2', stereo], { env, signal });
      return { bgm: path.basename(bgmFile) };
    } catch (error) {
      if (signal?.aborted) throw error;
      console.warn(`   ⚠️ music bed skipped (${String(error.message || error).slice(0, 120)}); using the voice alone`);
    }
  }
  await run(['-i', audioPath, '-vn', ...voiceFilterArgs(), '-ac', '2', '-ar', '48000', stereo], { env, signal });
  return { bgm: null };
}
const execFileAsync = promisify(execFile);
const run = (args, opts = {}) => execFileAsync('ffmpeg', ['-nostdin', '-y', '-hide_banner', '-v', 'error',
  '-filter_threads', threads(), '-filter_complex_threads', threads(), ...args], { timeout: 900000, maxBuffer: 8 * 1024 * 1024, stdio: 'pipe', ...opts });
function validDuration(value) {
  if (!Number.isFinite(value) || value <= 0 || value > 120) throw new Error('Render duration must be finite and within (0, 120] seconds');
  return value.toFixed(3);
}

/** One B-roll slot → 1080×1920 silent segment: blurred full-bleed backdrop + fitted foreground with slow push-in. */
export async function renderSegment({ kind, file, duration, creditPng, outFile, env, signal }) {
  const d = validDuration(duration);
  if (duration < 1 / FPS) throw new Error('Segment must contain at least one frame');
  if (!['image', 'video', 'brand'].includes(kind)) throw new Error('Unsupported segment kind');
  const input = kind === 'image' ? ['-loop', '1', '-framerate', String(FPS), '-t', d, '-i', file]
    : kind === 'video' ? ['-stream_loop', '-1', '-t', d, '-i', file]
      : ['-f', 'lavfi', '-t', d, '-i', `gradients=s=${W}x${H}:c0=0x0b1f3a:c1=0x6e0f2b:x0=0:y0=0:x1=${W}:y1=${H}:speed=0.015:rate=${FPS}`];
  const base = kind === 'brand'
    ? `[0:v]${MASTER_VIDEO_FILTER}[m0]`
    : `[0:v]fps=${FPS},setpts=PTS-STARTPTS,scale=w='max(2,trunc(iw*sar/2)*2)':h=ih,setsar=1,${MASTER_VIDEO_FILTER},split=2[bgsrc][fgsrc];`
    + `[bgsrc]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},boxblur=34:4,eq=brightness=-0.16:saturation=0.9[bg];`
    + `[fgsrc]scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1${gradeFilter()},`
    + `scale=w='max(2,trunc(iw*(0.94+0.06*t/${d})/2)*2)':h='max(2,trunc(ih*(0.94+0.06*t/${d})/2)*2)':eval=frame[fg];`
    + `[bg][fg]overlay=x='(W-w)/2':y='(H-h)/2':shortest=1${vignetteFilter()}[m0]`;
  const filter = `${base};[m0][1:v]overlay=0:0:format=auto,fps=${FPS},${MASTER_VIDEO_FILTER}[out]`;
  await run([...input, '-loop', '1', '-framerate', String(FPS), '-i', creditPng, '-filter_complex', filter, '-map', '[out]', '-t', d,
    ...encoderArgs(), '-an', outFile], { env, signal });
}

let shapingSupport;
/**
 * Bengali needs libass' COMPLEX (HarfBuzz) shaper. The `subtitles` filter has no switch and defaults to simple shaping, which
 * mis-orders pre-base vowel signs (দেশের renders as দশেরে). The `ass` filter exposes `shaping=complex`.
 */
export function assComplexShapingSupported() {
  if (shapingSupport === undefined) {
    try { shapingSupport = /\bshaping\b/.test(execFileSync('ffmpeg', ['-hide_banner', '-h', 'filter=ass'], { encoding: 'utf8', timeout: 20000 })); }
    catch { shapingSupport = false; }
  }
  return shapingSupport;
}

/** Final pass: concat → overlays → burned karaoke captions → two-pass loudness-normalised AAC. */
export async function composeFinal({ jobDir, segments, audioPath, assFile, overlays, total, outFile, env, fontsDir, signal }) {
  validDuration(total);
  if (path.extname(outFile) !== '.mp4') throw new Error('Final output must be an MP4');
  if (!Array.isArray(segments) || !segments.length) throw new Error('At least one rendered segment required');
  for (const file of [...segments, audioPath, assFile, ...Object.values(overlays), outFile]) {
    if (path.dirname(path.resolve(file)) !== path.resolve(jobDir)) throw new Error('Composition inputs and output must be inside the job directory');
    // These local basenames are embedded in concat/filter syntax, not shell syntax.
    if (!/^[a-zA-Z0-9_.-]+$/.test(path.basename(file))) throw new Error('Unsafe composition filename');
  }
  if (path.dirname(path.resolve(fontsDir)) !== path.resolve(jobDir) || !/^[a-zA-Z0-9_.-]+$/.test(path.basename(fontsDir))) throw new Error('Unsafe fonts directory');
  const list = path.join(jobDir, 'segments.txt');
  fs.writeFileSync(list, segments.map((s) => `file '${path.basename(s).replace(/'/g, "'\\''")}'`).join('\n'));
  // Measure on the exact channel layout/sample rate that ships: mono→stereo adds ~3 LU.
  const stereo = path.join(jobDir, 'voice_stereo.wav');
  await buildMasterAudio({ audioPath, stereo, total, env, signal });
  const measured = await measureAudioAsync(stereo, undefined, { signal });
  const endStart = Math.max(0, total - END_CARD_SECONDS).toFixed(3);
  // Only the MP4 is uploaded today: a local sidecar is not a delivered caption track.
  // Refuse a silent degradation to captionless publication when complex shaping is unavailable.
  const burnCaptions = assComplexShapingSupported();
  if (!burnCaptions) throw new Error('Bengali captions require FFmpeg with libass shaping=complex; upgrade FFmpeg before rendering');
  const filter = `[0:v][2:v]overlay=0:0:format=auto[a];[a][3:v]overlay=0:0:format=auto:enable='lt(t,5)'[b];`
    + `[b][4:v]overlay=0:0:format=auto:enable='gte(t,5)'[c];[c][5:v]overlay=0:0:format=auto:enable='gte(t,${endStart})'[d];`
    + `[d]ass=filename=${path.basename(assFile)}:fontsdir=${path.basename(fontsDir)}:shaping=complex[e];`
    + `[e]${MASTER_VIDEO_FILTER}[v];`
    + `[1:a]${loudnormFilter(measured)},aresample=48000,apad=whole_dur=${total.toFixed(3)}[a]`;
  const png = (f) => ['-loop', '1', '-framerate', String(FPS), '-t', total.toFixed(3), '-i', f];
  // Commit the final filename only after the encoder exits successfully. Never expose a partial master.
  const pending = path.join(jobDir, `${path.basename(outFile, '.mp4')}.partial.mp4`);
  try {
    await run(['-f', 'concat', '-safe', '0', '-i', path.basename(list), '-i', path.basename(stereo),
      ...png(overlays.brand), ...png(overlays.headBig), ...png(overlays.headSmall), ...png(overlays.endCard),
      '-filter_complex', filter, '-map', '[v]', '-map', '[a]', '-t', total.toFixed(3),
      ...encoderArgs(),
      '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', path.basename(pending)], { env, cwd: jobDir, signal });
    fs.renameSync(pending, outFile);
  } finally { fs.rmSync(pending, { force: true }); }
  return { measured, burnCaptions };
}

/* ---------------------------------------------------------------------------------------------------------------
 * Scene-once rendering: draw everything into each scene a single time, then join with a stream copy.
 *
 * The legacy path (renderSegment + composeFinal) encodes every frame twice (scene, then the whole master with overlays and
 * captions) and, in the master pass, decodes four full-frame PNGs again for every output frame (`-loop 1`). On the 512 MB /
 * 0.15 CPU Render instance that is both the memory peak and most of the CPU. Here each scene is encoded ONCE at the final
 * encoder settings with its overlays and burned captions drawn in (timestamps are shifted to the master timeline so the one
 * ASS file and the overlay windows stay valid), the master is `concat -c copy`, and only the audio is encoded at the end.
 * Same scene sizes, frame rate and encoder settings everywhere is what makes the stream copy safe.
 * ------------------------------------------------------------------------------------------------------------- */
export const HEADLINE_BIG_SECONDS = 5;
const SAFE_NAME = /^[a-zA-Z0-9_.-]+$/;
const BACKDROP_DIV = 4; // blurred backdrop drawn at 1/4 size, then scaled up: same look, a fraction of the memory and CPU

/** Whole-frame scene boundaries. Rounding each cut (not each duration) keeps captions locked to the narration. */
export function planScenes(durations, total) {
  validDuration(total);
  if (!Array.isArray(durations) || !durations.length || durations.some((d) => !Number.isFinite(d) || d <= 0)) throw new Error('Scene durations must be positive numbers');
  const totalFrames = Math.round(total * FPS);
  if (totalFrames < durations.length) throw new Error('Fewer frames than scenes');
  const scenes = []; let prev = 0; let acc = 0;
  durations.forEach((duration, index) => {
    acc += duration;
    const remaining = durations.length - 1 - index;
    const end = remaining === 0 ? totalFrames : Math.min(totalFrames - remaining, Math.max(prev + 1, Math.round(acc * FPS)));
    scenes.push({ index, startFrame: prev, frames: end - prev, start: prev / FPS, end: end / FPS });
    prev = end;
  });
  return scenes;
}

/** Time slices of the master with the layer stack the legacy final pass drew in each (brand, headline, end card). */
export function overlayWindows(total) {
  validDuration(total);
  const endStart = Math.max(0, total - END_CARD_SECONDS);
  const cuts = [...new Set([0, HEADLINE_BIG_SECONDS, endStart, total].filter((t) => t >= 0 && t <= total))].sort((a, b) => a - b);
  const windows = [];
  for (let i = 0; i < cuts.length - 1; i++) {
    const from = cuts[i]; const to = cuts[i + 1];
    if (to - from <= 1e-9) continue;
    const layers = ['brand', from < HEADLINE_BIG_SECONDS ? 'headBig' : 'headSmall'];
    if (from >= endStart - 1e-9) layers.push('endCard');
    windows.push({ from, to, layers });
  }
  return windows;
}

function insideJobDir(jobDir, ...files) {
  for (const file of files) {
    if (path.dirname(path.resolve(file)) !== path.resolve(jobDir)) throw new Error('Composition inputs and output must be inside the job directory');
    // These local basenames are embedded in concat/filter syntax, not shell syntax.
    if (!SAFE_NAME.test(path.basename(file))) throw new Error('Unsafe composition filename');
  }
}

/** Flatten a stack of full-frame RGBA layers into one PNG, once, so the encoder blends one overlay per frame instead of four. */
async function compositeLayers(files, outFile, { env, signal }) {
  if (files.length === 1) { fs.copyFileSync(files[0], outFile); return; }
  let label = '[0:v]'; const parts = [];
  for (let i = 1; i < files.length; i++) {
    const next = i === files.length - 1 ? '[out]' : `[o${i}]`;
    parts.push(`${label}[${i}:v]overlay=0:0:format=auto${next}`);
    label = next;
  }
  await run([...files.flatMap((f) => ['-i', f]), '-filter_complex', parts.join(';'), '-map', '[out]', '-frames:v', '1', '-update', '1', '-pix_fmt', 'rgba', outFile], { env, signal });
}

/** The overlay PNGs a scene needs: credit strip under brand/headline/end card, one flattened PNG per window the scene touches. */
export async function prepareSceneOverlays({ jobDir, scene, creditPng, overlays, total, env, signal }) {
  const windows = overlayWindows(total);
  const out = [];
  for (const [w, win] of windows.entries()) {
    if (win.to <= scene.start + 1e-9 || win.from >= scene.end - 1e-9) continue;
    const file = path.join(jobDir, `ov-${scene.index}-${w}.png`);
    insideJobDir(jobDir, creditPng, file, ...win.layers.map((name) => overlays[name]));
    await compositeLayers([creditPng, ...win.layers.map((name) => overlays[name])], file, { env, signal });
    // The last window must outlive the final frame even when the frame grid rounds past `total`.
    out.push({ file, from: win.from, to: w === windows.length - 1 ? total + 1 : win.to });
  }
  return out;
}

/** One scene -> one finished MP4 at the master settings: backdrop, push-in, overlays and burned captions drawn once. */
export async function renderScene({ kind, file, scene, overlays, assFile, fontsDir, jobDir, outFile, env, signal }) {
  if (!['image', 'video', 'brand'].includes(kind)) throw new Error('Unsupported segment kind');
  if (!scene || !Number.isInteger(scene.frames) || scene.frames < 1 || !Number.isInteger(scene.startFrame) || scene.startFrame < 0) throw new Error('Scene must contain at least one whole frame');
  if (path.extname(outFile) !== '.mp4') throw new Error('Scene output must be an MP4');
  if (!Array.isArray(overlays)) throw new Error('Scene overlays required');
  insideJobDir(jobDir, assFile, outFile, ...overlays.map((o) => o.file));
  if (path.dirname(path.resolve(fontsDir)) !== path.resolve(jobDir) || !SAFE_NAME.test(path.basename(fontsDir))) throw new Error('Unsafe fonts directory');
  if (kind !== 'brand' && !file) throw new Error('Scene media file required');
  // Refuse a silent degradation to captionless publication when complex shaping is unavailable.
  if (!assComplexShapingSupported()) throw new Error('Bengali captions require FFmpeg with libass shaping=complex; upgrade FFmpeg before rendering');
  const d = (scene.frames / FPS).toFixed(6);
  const qw = W / BACKDROP_DIV; const qh = H / BACKDROP_DIV;
  // Stills are decoded once and held with `loop` (the skill-recommended way); `-loop 1` would decode the picture for every frame.
  const input = kind === 'image' ? ['-framerate', String(FPS), '-i', file]
    : kind === 'video' ? ['-threads', '1', '-stream_loop', '-1', '-i', file]
      // A smooth gradient is drawn at 1/4 size and scaled up: indistinguishable, and ~40% less memory/CPU than full size.
      : ['-f', 'lavfi', '-i', `gradients=s=${qw}x${qh}:c0=0x0b1f3a:c1=0x6e0f2b:x0=0:y0=0:x1=${qw}:y1=${qh}:speed=0.015:rate=${FPS}`];
  const hold = kind === 'image' ? ',loop=-1:1' : '';
  const sar = `scale=w='max(2,trunc(iw*sar/2)*2)':h=ih,setsar=1,${MASTER_VIDEO_FILTER},split=2[bgsrc][fgsrc];`;
  const base = kind === 'brand'
    ? `[0:v]scale=${W}:${H}:flags=bilinear,${MASTER_VIDEO_FILTER}[m0];`
    : `[0:v]${kind === 'video' ? `fps=${FPS},` : ''}setpts=PTS-STARTPTS,${sar}`
    + `[bgsrc]scale=${qw}:${qh}:force_original_aspect_ratio=increase,crop=${qw}:${qh},boxblur=10:3,eq=brightness=-0.16:saturation=0.9,scale=${W}:${H}:flags=bilinear${hold}[bg];`
    + `[fgsrc]scale=${W}:${H}:force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1${hold}${gradeFilter()},`
    + `scale=w='max(2,trunc(iw*(0.94+0.06*t/${d})/2)*2)':h='max(2,trunc(ih*(0.94+0.06*t/${d})/2)*2)':eval=frame[fg];`
    + `[bg][fg]overlay=x='(W-w)/2':y='(H-h)/2':shortest=1${vignetteFilter()}[m0];`;
  // Shift to master time so the overlay windows and the single ASS file apply unchanged, then restart at zero for the encoder.
  let chain = `${base}[m0]setpts=PTS+${scene.start.toFixed(6)}/TB[a0]`;
  overlays.forEach((o, i) => {
    chain += `;[a${i}][${i + 1}:v]overlay=0:0:format=auto:enable='gte(t,${o.from.toFixed(3)})*lt(t,${o.to.toFixed(3)})'[a${i + 1}]`;
  });
  chain += `;[a${overlays.length}]ass=filename=${path.basename(assFile)}:fontsdir=${path.basename(fontsDir)}:shaping=complex,setpts=PTS-STARTPTS,${MASTER_VIDEO_FILTER}[out]`;
  const pending = path.join(jobDir, `${path.basename(outFile, '.mp4')}.partial.mp4`);
  try {
    await run([...input, ...overlays.flatMap((o) => ['-i', path.basename(o.file)]),
      '-filter_complex', chain, '-map', '[out]', '-frames:v', String(scene.frames),
      ...encoderArgs(), '-an', path.basename(pending)], { env, cwd: jobDir, signal });
    fs.renameSync(pending, outFile); // never expose a short file left by a stopped encoder
  } finally { fs.rmSync(pending, { force: true }); }
}

/** Master = stream-copy concat of the finished scenes + the two-pass loudness-normalised AAC track. No video re-encode. */
export async function joinScenes({ jobDir, segments, audioPath, total, outFile, env, signal }) {
  validDuration(total);
  if (path.extname(outFile) !== '.mp4') throw new Error('Final output must be an MP4');
  if (!Array.isArray(segments) || !segments.length) throw new Error('At least one rendered segment required');
  insideJobDir(jobDir, ...segments, audioPath, outFile);
  const list = path.join(jobDir, 'segments.txt');
  fs.writeFileSync(list, segments.map((s) => `file '${path.basename(s).replace(/'/g, "'\\''")}'`).join('\n'));
  // Measure on the exact channel layout/sample rate that ships: mono->stereo adds ~3 LU.
  const stereo = path.join(jobDir, 'voice_stereo.wav');
  await buildMasterAudio({ audioPath, stereo, total, env, signal });
  const measured = await measureAudioAsync(stereo, undefined, { signal });
  const pending = path.join(jobDir, `${path.basename(outFile, '.mp4')}.partial.mp4`);
  try {
    await run(['-f', 'concat', '-safe', '0', '-i', path.basename(list), '-i', path.basename(stereo),
      '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy',
      '-filter:a', `${loudnormFilter(measured)},aresample=48000,apad=whole_dur=${total.toFixed(3)}`,
      '-t', total.toFixed(3), '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2', path.basename(pending)], { env, cwd: jobDir, signal });
    fs.renameSync(pending, outFile);
  } finally { fs.rmSync(pending, { force: true }); }
  return { measured, burnCaptions: true, mode: 'scene' };
}

export function probeDuration(file) {
  const value = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file], { encoding: 'utf8', timeout: 20000 }).trim());
  if (!Number.isFinite(value) || value <= 0) throw new Error('Invalid media duration');
  return value;
}
