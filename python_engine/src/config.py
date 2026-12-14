# src/config.py
from __future__ import annotations

import json
import os
from dataclasses import dataclass
from pathlib import Path


@dataclass(frozen=True)
class ProductionSpec:
    width: int
    height: int
    fps: int
    target_wpm: int
    speed: float
    duration_min_sec: int
    duration_max_sec: int
    voice_lufs: float
    lufs_tolerance: float
    true_peak_dbtp: float
    music_relative_db: float
    caption_margin_v: int
    caption_min_anchor_ratio: float
    publish_mode: str
    youtube_auto_publish: bool
    youtube_default_privacy: str
    flagged_handling: str


@dataclass(frozen=True)
class Settings:
    spec: ProductionSpec
    repo_dir: Path
    work_dir: Path
    output_dir: Path
    input_dir: Path
    processing_dir: Path
    failed_dir: Path
    font_path: Path
    music_bed_path: Path | None
    key_sfx_path: Path | None
    licensed_drop_dir: Path
    supabase_url: str
    supabase_db_url: str
    supabase_service_role_key: str
    video_upload_token: str
    ai_provider: str
    ai_api_key: str
    ai_base_url: str
    ai_model: str
    tts_provider_order: tuple[str, ...]
    sarvam_api_key: str
    sarvam_speaker: str
    google_tts_api_key: str
    google_tts_voice: str
    elevenlabs_api_key: str
    elevenlabs_voice_id: str
    elevenlabs_model_id: str
    edge_tts_voice: str
    edge_tts_rate: str
    groq_api_key: str
    caption_openai_api_key: str
    pexels_api_key: str
    pixabay_api_key: str
    dvids_api_key: str
    google_vision_api_key: str
    tineye_api_key: str
    user_agent: str
    youtube_client_id: str
    youtube_client_secret: str
    youtube_refresh_token: str
    youtube_channel_id: str
    telegram_bot_token: str
    telegram_channel_id: str
    poll_interval_seconds: int
    fail_on_low_lufs: bool
    health_port: int
    retention_days: int
    enable_supabase_sync: bool


def _resolve_font(explicit: str) -> Path:
    candidates = [
        explicit,
        "/usr/share/fonts/truetype/noto/NotoSansBengali-Bold.ttf",
        "/usr/share/fonts/truetype/noto/NotoSansBengali-Regular.ttf",
        "/usr/share/fonts/opentype/noto/NotoSansBengali-Bold.ttf",
        "/usr/share/fonts/truetype/hind-siliguri/HindSiliguri-Bold.ttf",
        "C:/Windows/Fonts/NirmalaB.ttf",
        "C:/Windows/Fonts/NotoSansBengali-Bold.ttf",
    ]
    for item in candidates:
        if item and Path(item).is_file():
            return Path(item).resolve()
    raise FileNotFoundError(
        "No Bengali TTF/OTF font found. Set BVAI_FONT_PATH or install fonts-noto-core/fonts-noto-extra."
    )


def load_settings(spec_override: Path | None = None) -> Settings:
    default_spec = Path(__file__).resolve().parent.parent / "production_spec.json"
    spec_path = (spec_override or Path(os.environ.get("BVAI_SPEC_PATH") or default_spec)).resolve()
    raw_spec = json.loads(spec_path.read_text(encoding="utf-8"))
    spec = ProductionSpec(**raw_spec)

    work_dir = Path(os.environ.get("BVAI_WORK_DIR", "/var/lib/bvai/jobs")).resolve()
    output_dir = Path(os.environ.get("BVAI_OUTPUT_DIR", "/var/lib/bvai/output")).resolve()
    input_dir = Path(os.environ.get("BVAI_INPUT_DIR", "/var/lib/bvai/input")).resolve()
    processing_dir = Path(os.environ.get("BVAI_PROCESSING_DIR", "/var/lib/bvai/processing")).resolve()
    failed_dir = Path(os.environ.get("BVAI_FAILED_DIR", "/var/lib/bvai/failed")).resolve()

    licensed_drop_dir = Path(os.environ.get("BVAI_LICENSED_DROP_DIR", "/var/lib/bvai/licensed")).resolve()

    for d in (work_dir, output_dir, input_dir, processing_dir, failed_dir, licensed_drop_dir, output_dir / "ready", output_dir / "review_queue"):
        d.mkdir(parents=True, exist_ok=True)

    music_env = (os.environ.get("BVAI_MUSIC_BED_PATH") or "").strip()
    music_bed = Path(music_env).resolve() if music_env else None
    if music_bed and not music_bed.is_file():
        music_bed = None

    sfx_env = (os.environ.get("BVAI_KEY_SFX_PATH") or "").strip()
    key_sfx = Path(sfx_env).resolve() if sfx_env else None
    if key_sfx and not key_sfx.is_file():
        key_sfx = None

    order = tuple(
        p.strip().lower()
        for p in os.environ.get("TTS_PROVIDER_ORDER", "sarvam,edge,google,elevenlabs").split(",")
        if p.strip()
    )

    return Settings(
        spec=spec,
        repo_dir=Path(os.environ.get("BVAI_REPO_DIR", "/opt/bvai/repo")).resolve(),
        work_dir=work_dir,
        output_dir=output_dir,
        input_dir=input_dir,
        processing_dir=processing_dir,
        failed_dir=failed_dir,
        font_path=_resolve_font((os.environ.get("BVAI_FONT_PATH") or "").strip()),
        music_bed_path=music_bed,
        key_sfx_path=key_sfx,
        licensed_drop_dir=licensed_drop_dir,
        supabase_url=(os.environ.get("SUPABASE_URL") or os.environ.get("NEXT_PUBLIC_SUPABASE_URL") or "").strip().rstrip("/"),
        supabase_db_url=(os.environ.get("SUPABASE_DB_URL") or "").strip(),
        supabase_service_role_key=(os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or "").strip(),
        video_upload_token=(
            os.environ.get("VIDEO_UPLOAD_TOKEN") or os.environ.get("SUPABASE_SERVICE_ROLE_KEY") or ""
        ).strip(),
        ai_provider=(os.environ.get("AI_PROVIDER") or "gemini").strip().lower(),
        ai_api_key=(os.environ.get("AI_API_KEY") or os.environ.get("GEMINI_API_KEY") or "").strip(),
        ai_base_url=(os.environ.get("AI_BASE_URL") or "https://openrouter.ai/api/v1").strip().rstrip("/"),
        ai_model=(os.environ.get("AI_MODEL") or "gemini-2.5-flash").strip(),
        tts_provider_order=order,
        sarvam_api_key=(os.environ.get("SARVAM_API_KEY") or os.environ.get("SARVAM_TTS_API_KEY") or "").strip(),
        sarvam_speaker=(os.environ.get("SARVAM_SPEAKER") or "arnab_bn_conversation").strip(),
        google_tts_api_key=(os.environ.get("GOOGLE_TTS_API_KEY") or "").strip(),
        google_tts_voice=(os.environ.get("GOOGLE_TTS_VOICE") or "bn-IN-Wavenet-A").strip(),
        elevenlabs_api_key=(os.environ.get("ELEVENLABS_API_KEY") or os.environ.get("TTS_ELEVENLABS_1") or "").strip(),
        elevenlabs_voice_id=(os.environ.get("ELEVENLABS_VOICE_ID") or "").strip(),
        elevenlabs_model_id=(os.environ.get("ELEVENLABS_MODEL_ID") or "eleven_v3").strip(),
        edge_tts_voice=(os.environ.get("EDGE_TTS_VOICE") or "bn-BD-NabanitaNeural").strip(),
        edge_tts_rate=(os.environ.get("EDGE_TTS_RATE") or "-8%").strip(),
        groq_api_key=(os.environ.get("GROQ_API_KEY") or "").strip(),
        caption_openai_api_key=(os.environ.get("CAPTION_OPENAI_API_KEY") or "").strip(),
        pexels_api_key=(os.environ.get("PEXELS_API_KEY") or "").strip(),
        pixabay_api_key=(os.environ.get("PIXABAY_API_KEY") or "").strip(),
        dvids_api_key=(os.environ.get("DVIDS_API_KEY") or "").strip(),
        google_vision_api_key=(os.environ.get("GOOGLE_VISION_API_KEY") or "").strip(),
        tineye_api_key=(os.environ.get("TINEYE_API_KEY") or "").strip(),
        user_agent=(os.environ.get("BVAI_USER_AGENT") or "BanglarVoiceNewsBot/1.0 (+https://banglarvoice24news.com)").strip(),
        youtube_client_id=(os.environ.get("YOUTUBE_CLIENT_ID") or os.environ.get("OAUTH_CLIENT_ID") or "").strip(),
        youtube_client_secret=(os.environ.get("YOUTUBE_CLIENT_SECRET") or os.environ.get("OAUTH_CLIENT_SECRET") or "").strip(),
        youtube_refresh_token=(os.environ.get("YOUTUBE_REFRESH_TOKEN") or "").strip(),
        youtube_channel_id=(os.environ.get("YOUTUBE_CHANNEL_ID") or "").strip(),
        telegram_bot_token=(os.environ.get("TELEGRAM_BOT_TOKEN") or "").strip(),
        telegram_channel_id=(os.environ.get("TELEGRAM_CHANNEL_ID") or "").strip(),
        poll_interval_seconds=max(5, int(os.environ.get("POLL_INTERVAL_SECONDS") or "15")),
        fail_on_low_lufs=(os.environ.get("FAIL_ON_LOW_LUFS", "true").lower() == "true"),
        health_port=int(os.environ.get("BVAI_HEALTH_PORT") or "8088"),
        retention_days=max(1, int(os.environ.get("BVAI_RETENTION_DAYS") or "7")),
        enable_supabase_sync=(os.environ.get("ENABLE_SUPABASE_SYNC", "true").lower() == "true"),
    )
