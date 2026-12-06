// Bounded tempo fit for the narration track.
// Sentence-granular script selection plus ±5 % TTS run-to-run jitter means a correct script can still land a few seconds outside the
// strict 40-45 s window. Instead of throwing the article away (and burning a failed-job slot plus TTS credits), the finished voice
// file is time-stretched by at most ±10 % with ffmpeg's pitch-preserving atempo, and every caption timestamp is rescaled by the
// same factor. No word is added, removed or re-synthesised.
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { timestamp } from './voice-captions.js';

/**
 * @returns {number|null} atempo factor (<1 slows, >1 speeds up) that moves `seconds` inside [min, max], or null when no fit is
 *   needed (already inside) or possible within ±maxStretch.
 */
export function stretchFactor(seconds, { min, max, maxStretch = 0.1 }) {
  if (!Number.isFinite(seconds) || seconds <= 0) return null;
  if (seconds >= min && seconds <= max) return null;
  const target = seconds < min ? min + 0.7 : max - 0.8; // land comfortably inside the window, not on its edge
  const factor = seconds / target;
  return Math.abs(factor - 1) <= maxStretch + 1e-9 ? factor : null;
}

const toSeconds = (v) => { const [h, m, s] = v.split(':'); return Number(h) * 3600 + Number(m) * 60 + Number(s); };

/** Rescale every WEBVTT cue time for audio played `factor` times faster (new time = old time / factor). */
export function scaleVtt(content, factor) {
  if (!(factor > 0)) throw new Error('Invalid tempo factor');
  return content.replace(/(\d{2,}:\d{2}:\d{2}\.\d{3}) --> (\d{2,}:\d{2}:\d{2}\.\d{3})/g,
    (_, a, b) => `${timestamp(toSeconds(a) / factor)} --> ${timestamp(toSeconds(b) / factor)}`);
}

/** Stretch the voice file in place and rescale its VTT; both or neither change (the audio is only replaced after ffmpeg succeeds). */
export function applyTempo(audioPath, subPath, factor, run = execFileSync) {
  if (!(factor > 0.5 && factor < 2)) throw new Error('Tempo factor out of range');
  const tmp = `${audioPath}.tempo.mp3`;
  try {
    run('ffmpeg', ['-y', '-v', 'error', '-i', audioPath, '-vn', '-filter:a', `atempo=${factor.toFixed(5)}`, '-c:a', 'libmp3lame', '-ar', '44100', '-b:a', '128k', tmp], { timeout: 120000 });
    const scaled = scaleVtt(fs.readFileSync(subPath, 'utf8'), factor);
    fs.renameSync(tmp, audioPath);
    fs.writeFileSync(subPath, scaled);
  } finally { fs.rmSync(tmp, { force: true }); }
}
