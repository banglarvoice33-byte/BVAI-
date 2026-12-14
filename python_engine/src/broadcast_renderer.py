# src/broadcast_renderer.py
from __future__ import annotations

import hashlib
import json
import re
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, features

from src.config import Settings
from src.schemas import ArchitectJob, RenderResult, ResolvedAsset

BG_NAVY = (10, 17, 34, 236)
ACCENT_GOLD = (212, 175, 55, 255)
ACCENT_RED = (204, 0, 0, 255)
TEXT_WHITE = (245, 247, 250, 255)


def _font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    kwargs = {"layout_engine": ImageFont.Layout.RAQM} if features.check("raqm") else {}
    return ImageFont.truetype(str(path), size=size, **kwargs)


def _wrap(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_w: int) -> list[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        cand = f"{cur} {w}".strip()
        if draw.textlength(cand, font=font) <= max_w:
            cur = cand
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def create_segment_overlay(asset: ResolvedAsset, out_png: Path, settings: Settings) -> Path:
    w, h = settings.spec.width, settings.spec.height
    is_vertical = h > w
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)

    font_sm = _font(settings.font_path, 26 if is_vertical else 28)
    font_head = _font(settings.font_path, 42 if is_vertical else 44)

    draw.rounded_rectangle([44, 48, 280, 102], radius=8, fill=BG_NAVY, outline=ACCENT_RED, width=2)
    draw.text((66, 58), "বাংলার ভয়েস", font=font_sm, fill=TEXT_WHITE)

    if asset.on_screen_label != "None":
        pill_w = max(220, int(draw.textlength(asset.on_screen_label, font=font_sm)) + 44)
        x1 = w - 44
        x0 = x1 - pill_w
        draw.rounded_rectangle([x0, 48, x1, 102], radius=8, fill=BG_NAVY, outline=ACCENT_GOLD, width=2)
        draw.text((x0 + 22, 58), asset.on_screen_label, font=font_sm, fill=ACCENT_GOLD)

    if is_vertical:
        draw.rounded_rectangle([44, 128, w - 44, 312], radius=12, fill=BG_NAVY)
        draw.rectangle([44, 128, 54, 312], fill=ACCENT_GOLD)
        lines = _wrap(draw, asset.headline_overlay_bn, font_head, w - 140)[:2]
        ty = 152 if len(lines) == 2 else 182
        for line in lines:
            draw.text((76, ty), line, font=font_head, fill=TEXT_WHITE)
            ty += 62

        draw.rounded_rectangle([42, 342, w - 42, 1038], radius=14, outline=(212, 175, 55, 160), width=2)

        credit_w = min(w - 88, max(280, int(draw.textlength(asset.source_credit_bn, font=font_sm)) + 44))
        draw.rounded_rectangle([44, 1412, 44 + credit_w, 1464], radius=8, fill=BG_NAVY, outline=(255, 255, 255, 45), width=1)
        draw.text((66, 1422), asset.source_credit_bn, font=font_sm, fill=ACCENT_GOLD)
    else:
        draw.rounded_rectangle([64, h - 240, w - 260, h - 64], radius=12, fill=BG_NAVY)
        draw.rectangle([64, h - 240, 74, h - 64], fill=ACCENT_GOLD)
        lines = _wrap(draw, asset.headline_overlay_bn, font_head, w - 400)[:2]
        ty = h - 216
        for line in lines:
            draw.text((98, ty), line, font=font_head, fill=TEXT_WHITE)
            ty += 58
        draw.text((98, h - 104), asset.source_credit_bn, font=font_sm, fill=ACCENT_GOLD)

    img.save(out_png, "PNG")
    return out_png


def create_end_card_overlay(out_png: Path, settings: Settings) -> Path:
    w, h = settings.spec.width, settings.spec.height
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(img)
    font_title = _font(settings.font_path, 34 if h > w else 38)
    font_sub = _font(settings.font_path, 24 if h > w else 26)

    y0 = 1484 if h > w else h - 180
    x0, x1 = (44, w - 44) if h > w else (w - 620, w - 44)
    draw.rounded_rectangle([x0, y0, x1, y0 + 110], radius=10, fill=(8, 15, 32, 242), outline=ACCENT_GOLD, width=2)
    draw.rectangle([x0, y0, x0 + 8, y0 + 110], fill=ACCENT_RED)
    draw.text((x0 + 28, y0 + 18), "বাংলার ভয়েস · পরবর্তী আপডেট আসছে", font=font_title, fill=TEXT_WHITE)
    draw.text((x0 + 28, y0 + 64), "সঠিক তথ্য · যাচাইকৃত উৎস", font=font_sub, fill=ACCENT_GOLD)
    img.save(out_png, "PNG")
    return out_png


def _measure_loudness(mp4_path: Path) -> tuple[float, float]:
    proc = subprocess.run(
        [
            "ffmpeg", "-hide_banner", "-nostats", "-i", str(mp4_path),
            "-filter_complex", "ebur128=peak=true", "-f", "null", "-",
        ],
        capture_output=True,
        text=True,
        timeout=60,
    )
    lufs_matches = re.findall(r"I:\s*(-?\d+(?:\.\d+)?)\s*LUFS", proc.stderr)
    tp_matches = re.findall(r"Peak:\s*(-?\d+(?:\.\d+)?)\s*dBFS", proc.stderr)
    if not lufs_matches:
        raise RuntimeError("Could not measure integrated LUFS from rendered MP4")
    return float(lufs_matches[-1]), float(tp_matches[-1]) if tp_matches else -1.0


def render_broadcast_video(
    job: ArchitectJob,
    assets: list[ResolvedAsset],
    voice_wav: Path,
    ass_path: Path | None,
    work_dir: Path,
    settings: Settings,
    caption_anchor_ratio: float | None = None,
) -> RenderResult:
    w, h, fps = settings.spec.width, settings.spec.height, settings.spec.fps
    is_vertical = h > w
    work_dir = work_dir.resolve()
    voice_wav = voice_wav.resolve()
    out_mp4 = work_dir / f"{job.news_id}.mp4"

    cmd: list[str] = ["ffmpeg", "-y", "-hide_banner", "-loglevel", "error"]
    filters: list[str] = []
    seg_labels: list[str] = []
    mid_w, mid_h = w - 84, 696

    for idx, asset in enumerate(assets):
        src_path = asset.local_path.resolve()
        fade_out_st = max(0.2, asset.duration_sec - 0.35)
        smooth_fx = f",fade=t=in:st=0:d=0.35,fade=t=out:st={fade_out_st:.3f}:d=0.35"
        if asset.media_kind == "video":
            cmd += ["-stream_loop", "-1", "-t", f"{asset.duration_sec:.3f}", "-i", str(src_path)]
            if is_vertical:
                filters.append(
                    f"[{idx}:v]fps={fps},setpts=PTS-STARTPTS,split=2[bgsrc{idx}][fgsrc{idx}];"
                    f"[bgsrc{idx}]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},"
                    f"gblur=sigma=26,eq=brightness=-0.16:saturation=0.72,format=yuv420p[bg{idx}];"
                    f"[fgsrc{idx}]scale={mid_w}:{mid_h}:force_original_aspect_ratio=increase,crop={mid_w}:{mid_h},"
                    f"eq=contrast=1.05:saturation=0.95,format=yuv420p[fg{idx}];"
                    f"[bg{idx}][fg{idx}]overlay=42:342,setsar=1{smooth_fx}[vseg{idx}]"
                )
            else:
                filters.append(
                    f"[{idx}:v]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},"
                    f"setsar=1,fps={fps},setpts=PTS-STARTPTS,eq=contrast=1.05:saturation=0.92,format=yuv420p{smooth_fx}[vseg{idx}]"
                )
        else:
            frames = max(fps, int(round(asset.duration_sec * fps)))
            cmd += ["-i", str(src_path)]
            if is_vertical:
                filters.append(
                    f"[{idx}:v]split=2[bgsrc{idx}][fgsrc{idx}];"
                    f"[bgsrc{idx}]scale={w}:{h}:force_original_aspect_ratio=increase,crop={w}:{h},"
                    f"gblur=sigma=26,eq=brightness=-0.16:saturation=0.72,loop=loop={frames}:size=1:start=0,"
                    f"setpts=N/({fps}*TB),format=yuv420p[bg{idx}];"
                    f"[fgsrc{idx}]scale={mid_w*2}:{mid_h*2}:force_original_aspect_ratio=increase,crop={mid_w*2}:{mid_h*2},"
                    f"zoompan=z='min(zoom+0.00035,1.07)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
                    f"d={frames}:s={mid_w}x{mid_h}:fps={fps},eq=contrast=1.05:saturation=0.95,format=yuv420p[fg{idx}];"
                    f"[bg{idx}][fg{idx}]overlay=42:342,setsar=1{smooth_fx}[vseg{idx}]"
                )
            else:
                filters.append(
                    f"[{idx}:v]scale={w*2}:{h*2}:force_original_aspect_ratio=increase,crop={w*2}:{h*2},"
                    f"zoompan=z='min(zoom+0.00035,1.07)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':"
                    f"d={frames}:s={w}x{h}:fps={fps},setsar=1,eq=contrast=1.05:saturation=0.92,format=yuv420p{smooth_fx}[vseg{idx}]"
                )
        seg_labels.append(f"[vseg{idx}]")

    filters.append(
        f"{''.join(seg_labels)}concat=n={len(assets)}:v=1:a=0,"
        f"fade=t=in:st=0:d=0.45,tpad=stop_mode=clone:stop_duration=0.4[vbase]"
    )

    cur_v = "[vbase]"
    t_cursor = 0.0
    next_input_idx = len(assets)
    for idx, asset in enumerate(assets):
        ov_png = create_segment_overlay(asset, work_dir / f"overlay_{idx}.png", settings).resolve()
        cmd += ["-i", str(ov_png)]
        t_end = t_cursor + asset.duration_sec + (0.4 if idx == len(assets) - 1 else 0.0)
        out_label = f"[vov{idx}]"
        filters.append(
            f"{cur_v}[{next_input_idx}:v]overlay=0:0:enable='between(t,{t_cursor:.3f},{t_end:.3f})'{out_label}"
        )
        cur_v = out_label
        t_cursor = t_end
        next_input_idx += 1

    end_png = create_end_card_overlay(work_dir / "end_card.png", settings).resolve()
    cmd += ["-i", str(end_png)]
    end_start = max(0.0, t_cursor - 4.0)
    filters.append(
        f"{cur_v}[{next_input_idx}:v]overlay=0:0:enable='between(t,{end_start:.3f},{t_cursor:.3f})'[vend]"
    )
    cur_v = "[vend]"
    next_input_idx += 1

    if ass_path and ass_path.is_file():
        filters.append(f"{cur_v}ass={ass_path.name}[vfinal]")
        cur_v = "[vfinal]"

    voice_idx = next_input_idx
    cmd += ["-i", str(voice_wav)]
    next_input_idx += 1
    filters.append(
        f"[{voice_idx}:a]loudnorm=I={settings.spec.voice_lufs}:TP={settings.spec.true_peak_dbtp}:LRA=7[vnorm]"
    )

    audio_mix_inputs = ["[vnorm]"]
    if settings.music_bed_path:
        bed_idx = next_input_idx
        cmd += ["-stream_loop", "-1", "-i", str(settings.music_bed_path.resolve())]
        next_input_idx += 1
        bed_db = settings.spec.voice_lufs + settings.spec.music_relative_db
        filters.append(f"[{bed_idx}:a]volume={bed_db}dB[bed]")
        audio_mix_inputs.append("[bed]")
    if settings.key_sfx_path:
        sfx_idx = next_input_idx
        cmd += ["-i", str(settings.key_sfx_path.resolve())]
        next_input_idx += 1
        sfx_db = settings.spec.voice_lufs + settings.spec.music_relative_db
        filters.append(f"[{sfx_idx}:a]adelay=1500|1500,volume={sfx_db}dB[keysfx]")
        audio_mix_inputs.append("[keysfx]")

    if len(audio_mix_inputs) > 1:
        filters.append(
            f"{''.join(audio_mix_inputs)}amix=inputs={len(audio_mix_inputs)}:duration=first:dropout_transition=2,alimiter=limit=0.89[afinal]"
        )
        audio_map = "[afinal]"
    else:
        audio_map = "[vnorm]"

    cmd += [
        "-filter_complex", ";".join(filters),
        "-map", cur_v, "-map", audio_map,
        "-c:v", "libx264", "-preset", "medium", "-crf", "20",
        "-pix_fmt", "yuv420p", "-r", str(fps),
        "-c:a", "aac", "-b:a", "128k", "-ar", "48000",
        "-movflags", "+faststart",
        "-shortest", out_mp4.name,
    ]

    subprocess.run(cmd, cwd=work_dir, check=True, timeout=240)

    probe = json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_format", "-show_streams", "-of", "json", str(out_mp4)],
            text=True,
            timeout=20,
        )
    )
    v_stream = next((s for s in probe["streams"] if s["codec_type"] == "video"), None)
    a_stream = next((s for s in probe["streams"] if s["codec_type"] == "audio"), None)
    if not v_stream or not a_stream:
        raise RuntimeError("Rendered MP4 missing video or audio stream")

    duration = float(probe["format"]["duration"])
    if not (5.0 <= duration <= 180.0):
        raise RuntimeError(f"Rendered duration out of bounds: {duration:.2f}s")

    lufs, true_peak = _measure_loudness(out_mp4)
    if settings.fail_on_low_lufs and abs(lufs - settings.spec.voice_lufs) > settings.spec.lufs_tolerance:
        raise RuntimeError(f"Audio loudness QC failed: {lufs:.1f} LUFS (target {settings.spec.voice_lufs})")

    sha256 = hashlib.sha256(out_mp4.read_bytes()).hexdigest()
    return RenderResult(
        mp4_path=out_mp4,
        sha256=sha256,
        size_bytes=out_mp4.stat().st_size,
        duration_sec=duration,
        width=int(v_stream["width"]),
        height=int(v_stream["height"]),
        integrated_lufs=lufs,
        true_peak_dbtp=true_peak,
        caption_anchored_ratio=caption_anchor_ratio,
    )
