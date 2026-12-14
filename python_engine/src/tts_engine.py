# src/tts_engine.py
from __future__ import annotations

import asyncio
import base64
import logging
import subprocess
from pathlib import Path
import edge_tts
import httpx

from src.config import Settings

logger = logging.getLogger(__name__)

VALID_SARVAM_SPEAKERS = {
    "arnab_bn_conversation",
    "roopa_bn_conversational",
    "bimal_bn_suspense",
}


def _chunk_text(text: str, max_chars: int = 2200) -> list[str]:
    sentences = [s.strip() for s in text.replace("।", "।\n").splitlines() if s.strip()]
    chunks, buf = [], ""
    for sent in sentences:
        if len(buf) + len(sent) + 1 <= max_chars:
            buf = f"{buf} {sent}".strip()
        else:
            if buf:
                chunks.append(buf)
            buf = sent[:max_chars]
    if buf:
        chunks.append(buf)
    return chunks or [text[:max_chars]]


def _sarvam_tts(text: str, out_mp3: Path, settings: Settings) -> None:
    if not settings.sarvam_api_key:
        raise RuntimeError("sarvam_not_configured")
    if settings.sarvam_speaker not in VALID_SARVAM_SPEAKERS:
        raise RuntimeError(f"sarvam_invalid_speaker:{settings.sarvam_speaker}")
    pace = min(2.0, max(0.5, float(settings.spec.speed)))
    parts: list[bytes] = []
    with httpx.Client(timeout=30.0) as client:
        for chunk in _chunk_text(text, 2200):
            resp = client.post(
                "https://api.sarvam.ai/text-to-speech",
                headers={
                    "api-subscription-key": settings.sarvam_api_key,
                    "Content-Type": "application/json",
                },
                json={
                    "text": chunk,
                    "language_code": "bn-IN",
                    "speaker": settings.sarvam_speaker,
                    "model": "bulbul:v4-flash",
                    "pace": pace,
                    "speech_sample_rate": 22050,
                    "output_audio_codec": "mp3",
                },
            )
            resp.raise_for_status()
            parts.append(base64.b64decode(resp.json()["audios"][0]))
    out_mp3.write_bytes(b"".join(parts))


def _google_tts(text: str, out_mp3: Path, settings: Settings) -> None:
    if not settings.google_tts_api_key:
        raise RuntimeError("google_tts_not_configured")
    voice_name = settings.google_tts_voice
    lang_code = "-".join(voice_name.split("-")[:2]) if "-" in voice_name else "bn-IN"
    parts: list[bytes] = []
    with httpx.Client(timeout=30.0) as client:
        for chunk in _chunk_text(text, 4000):
            resp = client.post(
                f"https://texttospeech.googleapis.com/v1/text:synthesize?key={settings.google_tts_api_key}",
                json={
                    "input": {"text": chunk},
                    "voice": {"languageCode": lang_code, "name": voice_name},
                    "audioConfig": {
                        "audioEncoding": "MP3",
                        "speakingRate": settings.spec.speed,
                        "sampleRateHertz": 24000,
                    },
                },
            )
            resp.raise_for_status()
            parts.append(base64.b64decode(resp.json()["audioContent"]))
    out_mp3.write_bytes(b"".join(parts))


def _elevenlabs_tts(text: str, out_mp3: Path, settings: Settings) -> None:
    if not settings.elevenlabs_api_key or not settings.elevenlabs_voice_id:
        raise RuntimeError("elevenlabs_not_configured")
    url = (
        f"https://api.elevenlabs.io/v1/text-to-speech/{settings.elevenlabs_voice_id}"
        "?output_format=mp3_44100_128"
    )
    with httpx.Client(timeout=45.0) as client:
        resp = client.post(
            url,
            headers={
                "xi-api-key": settings.elevenlabs_api_key,
                "Content-Type": "application/json",
            },
            json={
                "text": text,
                "model_id": settings.elevenlabs_model_id,
                "voice_settings": {"stability": 0.65, "similarity_boost": 0.75},
            },
        )
        resp.raise_for_status()
        out_mp3.write_bytes(resp.content)


async def _edge_tts_async(text: str, out_mp3: Path, settings: Settings) -> None:
    comm = edge_tts.Communicate(
        text=text,
        voice=settings.edge_tts_voice,
        rate=settings.edge_tts_rate,
    )
    await comm.save(str(out_mp3))


def _edge_tts(text: str, out_mp3: Path, settings: Settings) -> None:
    asyncio.run(_edge_tts_async(text, out_mp3, settings))


def resample_to_48k_wav(audio_in: Path, out_wav: Path) -> float:
    subprocess.run(
        [
            "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
            "-i", str(audio_in),
            "-ar", "48000", "-ac", "2", "-c:a", "pcm_s16le",
            str(out_wav),
        ],
        check=True,
        timeout=60,
    )
    dur_raw = subprocess.check_output(
        [
            "ffprobe", "-v", "error", "-show_entries", "format=duration",
            "-of", "default=noprint_wrappers=1:nokey=1", str(out_wav),
        ],
        text=True,
        timeout=15,
    ).strip()
    return float(dur_raw)


def synthesize_speech(text: str, out_mp3: Path, out_wav: Path, settings: Settings) -> dict:
    providers = {
        "sarvam": _sarvam_tts,
        "google": _google_tts,
        "elevenlabs": _elevenlabs_tts,
        "edge": _edge_tts,
    }
    errors: list[str] = []
    chosen = None

    for name in settings.tts_provider_order:
        fn = providers.get(name)
        if not fn:
            continue
        try:
            fn(text, out_mp3, settings)
            if out_mp3.is_file() and out_mp3.stat().st_size >= 1024:
                chosen = name
                break
            raise RuntimeError(f"{name}_empty_audio")
        except Exception as exc:
            errors.append(f"{name}: {exc}")
            logger.warning("TTS provider %s failed: %s", name, exc)

    if chosen is None:
        raise RuntimeError("All TTS providers failed: " + " | ".join(errors))

    duration = resample_to_48k_wav(out_mp3, out_wav)
    return {"provider": chosen, "duration_sec": duration}
