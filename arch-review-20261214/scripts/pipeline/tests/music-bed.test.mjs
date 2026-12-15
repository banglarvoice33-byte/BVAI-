// Offline proof for the optional music bed: dormant without a track, ducks under speech, runs the full length, never fails a render.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { findMusicBed, buildMasterAudio } from '../video-compose.mjs';

const ff = (...args) => execFileSync('ffmpeg', ['-y', '-v', 'error', ...args]);
const seconds = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', f], { encoding: 'utf8' }));
import { spawnSync } from 'node:child_process';
/** Mean volume (dB) of a time slice, via volumedetect. */
function meanDb(file, from, to, pre = '') {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-ss', String(from), '-t', String(to - from), '-i', file, '-af', `${pre}volumedetect`, '-f', 'null', '-'], { encoding: 'utf8' });
  return Number(/mean_volume: (-?[\d.]+) dB/.exec(r.stderr)?.[1]);
}

test('findMusicBed: dormant by default, rotates by day, honours off / pinned file / missing dir', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bgm-'));
  try {
    assert.equal(findMusicBed({}, dir), null, 'empty directory -> no bed');
    assert.equal(findMusicBed({}, path.join(dir, 'missing')), null);
    fs.writeFileSync(path.join(dir, 'b.mp3'), 'x'); fs.writeFileSync(path.join(dir, 'a.wav'), 'x'); fs.writeFileSync(path.join(dir, 'notes.txt'), 'x');
    const d0 = new Date(0); const d1 = new Date(86400000);
    assert.equal(path.basename(findMusicBed({}, dir, d0)), 'a.wav');
    assert.equal(path.basename(findMusicBed({}, dir, d1)), 'b.mp3');
    assert.equal(findMusicBed({ VIDEO_BGM: 'off' }, dir, d0), null);
    assert.equal(findMusicBed({ VIDEO_BGM_FILE: path.join(dir, 'b.mp3') }, dir, d0), path.join(dir, 'b.mp3'));
    assert.equal(findMusicBed({ VIDEO_BGM_FILE: path.join(dir, 'nope.mp3') }, dir, d0), null);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('music bed: ducks under speech, spans the whole video, and a corrupt track falls back to the plain voice', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bgm-'));
  try {
    // 0-4 s speech-like burst, 4-8 s silence (so the bed's un-ducked level can be read), voice file is shorter than the video.
    const voice = path.join(dir, 'voice.wav'); const music = path.join(dir, 'music.wav'); const out = path.join(dir, 'out.wav');
    ff('-f', 'lavfi', '-i', 'anoisesrc=d=4:c=white:a=0.9:r=48000,bandpass=f=1400:w=1500:t=h,volume=3dB,tremolo=f=4.5:d=0.5', '-ac', '1', voice);
    ff('-f', 'lavfi', '-i', 'sine=frequency=220:duration=3:sample_rate=48000,volume=12dB', music); // shorter than the video: must be looped
    const info = await buildMasterAudio({ audioPath: voice, stereo: out, total: 8, bgmFile: music, level: -20 });
    assert.equal(info.bgm, 'music.wav');
    assert.ok(Math.abs(seconds(out) - 8) < 0.15, `bed spans the video: ${seconds(out)}`);
    const channels = execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=channels,sample_rate', '-of', 'csv=p=0', out], { encoding: 'utf8' }).trim();
    assert.equal(channels, '48000,2');
    // The bed is a 220 Hz tone and the voice has no energy there, so a narrow band isolates the bed in both regions.
    const underVoice = meanDb(out, 2.0, 3.5, 'bandpass=f=220:w=30,');
    const alone = meanDb(out, 4.8, 5.4, 'bandpass=f=220:w=30,'); // after the voice ends (fade-out starts at 5.5 s)
    assert.ok(alone > -45, `bed audible after the voice ends: ${alone} dB`);
    assert.ok(alone - underVoice >= 5, `bed ducked by ${(alone - underVoice).toFixed(1)} dB under speech`);
    assert.ok(alone - underVoice <= 20, `duck is musical, not a gate: ${(alone - underVoice).toFixed(1)} dB`);

    // Fallback: a corrupt track must not throw; the voice is still produced.
    fs.writeFileSync(path.join(dir, 'bad.mp3'), 'not audio');
    const out2 = path.join(dir, 'out2.wav');
    const warn = console.warn; let warned = '';
    console.warn = (m) => { warned += m; };
    try { const r = await buildMasterAudio({ audioPath: voice, stereo: out2, total: 8, bgmFile: path.join(dir, 'bad.mp3') }); assert.equal(r.bgm, null); } finally { console.warn = warn; }
    assert.match(warned, /music bed skipped/);
    assert.ok(fs.statSync(out2).size > 1000);
    // No track at all -> identical behaviour to before (voice polish only).
    const out3 = path.join(dir, 'out3.wav');
    assert.equal((await buildMasterAudio({ audioPath: voice, stereo: out3, total: 8, bgmFile: null })).bgm, null);
    assert.ok(seconds(out3) > 3.5);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});
