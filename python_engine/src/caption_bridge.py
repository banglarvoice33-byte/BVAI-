# src/caption_bridge.py
from __future__ import annotations

import logging
import os
import re
import subprocess
import sys
from pathlib import Path
import httpx

from src.config import Settings

logger = logging.getLogger(__name__)


def _fmt_ass_time(sec: float) -> str:
    sec = max(0.0, sec)
    h = int(sec // 3600)
    m = int((sec % 3600) // 60)
    s = int(sec % 60)
    cs = int(round((sec - int(sec)) * 100))
    if cs >= 100:
        s += 1
        cs = 0
    return f"{h}:{m:02d}:{s:02d}.{cs:02d}"


def _write_standalone_ass(words_timed: list[tuple[str, float, float]], ass_file: Path, settings: Settings) -> None:
    w, h = settings.spec.width, settings.spec.height
    margin_v = settings.spec.caption_margin_v if h > w else 90
    header = (
        "[Script Info]\n"
        "ScriptType: v4.00+\n"
        f"PlayResX: {w}\n"
        f"PlayResY: {h}\n"
        "WrapStyle: 2\n"
        "ScaledBorderAndShadow: yes\n\n"
        "[V4+ Styles]\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
        "Alignment, MarginL, MarginR, MarginV, Encoding\n"
        f"Style: Default,Noto Sans Bengali,48,&H00FFFFFF,&H0037AFD4,&H000A1122,&H80000000,"
        f"-1,0,0,0,100,100,0,0,1,3,1,2,48,48,{margin_v},1\n\n"
        "[Events]\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
    )
    events: list[str] = []
    chunk_size = 5
    for i in range(0, len(words_timed), chunk_size):
        group = words_timed[i : i + chunk_size]
        if not group:
            continue
        start_t = group[0][1]
        end_t = max(group[-1][2], start_t + 0.35)
        karaoke_parts = []
        for word, ws, we in group:
            dur_cs = max(8, int(round((we - ws) * 100)))
            karaoke_parts.append(f"{{\\k{dur_cs}}}{word}")
        events.append(f"Dialogue: 0,{_fmt_ass_time(start_t)},{_fmt_ass_time(end_t)},Default,,0,0,0,,{' '.join(karaoke_parts)}")
    ass_file.write_text(header + "\n".join(events) + "\n", encoding="utf-8")


def _standalone_whisper_ass(whisper_mp3: Path, script_text: str, ass_file: Path, settings: Settings) -> tuple[Path | None, float | None]:
    if settings.groq_api_key:
        endpoint = "https://api.groq.com/openai/v1/audio/transcriptions"
        api_key = settings.groq_api_key
        model = "whisper-large-v3"
    else:
        endpoint = "https://api.openai.com/v1/audio/transcriptions"
        api_key = settings.caption_openai_api_key
        model = "whisper-1"

    try:
        with httpx.Client(timeout=120.0) as client:
            with whisper_mp3.open("rb") as audio_fh:
                resp = client.post(
                    endpoint,
                    headers={"Authorization": f"Bearer {api_key}"},
                    data={"model": model, "language": "bn", "response_format": "verbose_json", "timestamp_granularities[]": "word"},
                    files={"file": (whisper_mp3.name, audio_fh, "audio/mpeg")},
                )
            resp.raise_for_status()
            asr_words = resp.json().get("words") or []
    except Exception as exc:
        logger.warning("Standalone Whisper API failed (non-blocking): %s", exc)
        return None, None

    script_words = [w for w in re.split(r"\s+", script_text.strip()) if w]
    if not script_words or not asr_words:
        return None, None

    total_audio = float(asr_words[-1].get("end") or 35.0)
    mapped: list[tuple[str, float, float]] = []
    n_s, n_a = len(script_words), len(asr_words)
    for idx, sw in enumerate(script_words):
        a_idx = min(n_a - 1, int(idx * n_a / n_s))
        ws = float(asr_words[a_idx].get("start") or (idx * total_audio / n_s))
        we = float(asr_words[a_idx].get("end") or (ws + total_audio / n_s))
        mapped.append((sw, ws, max(ws + 0.12, we)))

    _write_standalone_ass(mapped, ass_file, settings)
    ratio = min(1.0, n_a / max(1, n_s))
    return ass_file, ratio


def generate_karaoke_ass(
    voice_wav: Path,
    script_text: str,
    work_dir: Path,
    settings: Settings,
) -> tuple[Path | None, float | None]:
    if not (settings.groq_api_key or settings.caption_openai_api_key):
        logger.info("No GROQ_API_KEY / CAPTION_OPENAI_API_KEY set; skipping Whisper ASS captions")
        return None, None

    whisper_mp3 = work_dir / "whisper_input.mp3"
    subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(voice_wav), "-b:a", "96k", str(whisper_mp3),
        ],
        check=True,
        timeout=30,
    )

    ass_file = work_dir / "captions.ass"
    candidate_roots = [
        settings.repo_dir,
        settings.repo_dir / "arch-review-20261214",
        Path(__file__).resolve().parent.parent.parent / "arch-review-20261214",
        Path(__file__).resolve().parent.parent.parent,
    ]
    whisper_script = next(
        (r / "scripts" / "pipeline" / "whisper-caption.py" for r in candidate_roots if (r / "scripts" / "pipeline" / "whisper-caption.py").is_file()),
        settings.repo_dir / "scripts" / "pipeline" / "whisper-caption.py",
    )
    karaoke_script = whisper_script.parent / "vtt-to-karaoke.py"

    if whisper_script.is_file() and karaoke_script.is_file():
        script_file = work_dir / "caption_script.txt"
        vtt_file = work_dir / "captions.vtt"
        script_file.write_text(script_text, encoding="utf-8")

        env = os.environ.copy()
        if settings.groq_api_key:
            env["GROQ_API_KEY"] = settings.groq_api_key
        if settings.caption_openai_api_key:
            env["CAPTION_OPENAI_API_KEY"] = settings.caption_openai_api_key
        env["VIDEO_CAPTION_MARGIN_V"] = str(settings.spec.caption_margin_v)

        proc = subprocess.run(
            [sys.executable, str(whisper_script), str(whisper_mp3), str(vtt_file), "--script-file", str(script_file)],
            env=env,
            capture_output=True,
            text=True,
            timeout=150,
        )
        if proc.returncode == 0 and vtt_file.is_file():
            anchor_ratio = None
            m = re.search(r"\((\d+)%\s+of words anchored\)", proc.stdout)
            if m:
                anchor_ratio = int(m.group(1)) / 100.0
            subprocess.run(
                [sys.executable, str(karaoke_script), str(vtt_file), str(ass_file), "Noto Sans Bengali", str(settings.spec.caption_margin_v)],
                env=env,
                check=True,
                timeout=30,
            )
            return ass_file, anchor_ratio
        logger.warning("Repo whisper-caption.py failed, falling back to built-in Whisper aligner: %s", proc.stderr.strip())

    return _standalone_whisper_ass(whisper_mp3, script_text, ass_file, settings)
