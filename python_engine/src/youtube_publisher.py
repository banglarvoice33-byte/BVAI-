# src/youtube_publisher.py
from __future__ import annotations

import logging
from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from googleapiclient.http import MediaFileUpload

from src.config import Settings
from src.schemas import ArchitectJob, RenderResult, ResolvedAsset

logger = logging.getLogger(__name__)


def youtube_credentials_ready(settings: Settings) -> bool:
    return bool(
        settings.youtube_client_id
        and settings.youtube_client_secret
        and settings.youtube_refresh_token
    )


def upload_to_youtube(
    blueprint: ArchitectJob,
    assets: list[ResolvedAsset],
    render: RenderResult,
    settings: Settings,
) -> dict[str, str]:
    if not youtube_credentials_ready(settings):
        raise RuntimeError("YouTube OAuth credentials (YOUTUBE_CLIENT_ID/SECRET/REFRESH_TOKEN) are not set")

    is_flagged = blueprint.pipeline_status == "FLAGGED"
    if is_flagged and settings.spec.flagged_handling == "hold_review":
        return {"skipped": "flagged_held_for_review"}

    privacy = "unlisted" if is_flagged else settings.spec.youtube_default_privacy
    is_shorts = render.height > render.width
    raw_title = blueprint.title_bn.strip()
    suffix = " #Shorts" if is_shorts and "#Shorts" not in raw_title else ""
    max_len = 100 - len(suffix)
    title = f"{raw_title[:max_len].strip()}{suffix}"

    credits = "\n".join(f"- {a.segment}: {a.tasl} [{a.on_screen_label}]" for a in assets)
    flag_note = (
        f"\n[AUTO-FLAGGED FOR HUMAN VERIFICATION: {', '.join(blueprint.flag_reasons)}]\n"
        if is_flagged
        else ""
    )
    description = (
        f"{blueprint.display_script_bn}\n{flag_note}\n"
        f"Audio QC: {render.integrated_lufs:.1f} LUFS | SHA-256: {render.sha256[:16]}\n"
        f"Visual Credits (TASL):\n{credits}"
    )[:4800]

    creds = Credentials(
        token=None,
        refresh_token=settings.youtube_refresh_token,
        token_uri="https://oauth2.googleapis.com/token",
        client_id=settings.youtube_client_id,
        client_secret=settings.youtube_client_secret,
        scopes=["https://www.googleapis.com/auth/youtube.upload", "https://www.googleapis.com/auth/youtube.readonly"],
    )
    creds.refresh(Request())
    youtube = build("youtube", "v3", credentials=creds, cache_discovery=False)

    if settings.youtube_channel_id:
        ch_resp = youtube.channels().list(part="id", mine=True).execute()
        items = ch_resp.get("items") or []
        actual_id = items[0]["id"] if items else ""
        if actual_id != settings.youtube_channel_id:
            raise RuntimeError(
                f"YouTube channel mismatch: token owns {actual_id!r}, expected {settings.youtube_channel_id!r}"
            )

    body = {
        "snippet": {
            "title": title,
            "description": description,
            "tags": ["BanglarVoice", "BanglaNews", "NewsShorts" if is_shorts else "BroadcastNews"],
            "categoryId": "25",
            "defaultLanguage": "bn",
            "defaultAudioLanguage": "bn",
        },
        "status": {
            "privacyStatus": privacy,
            "selfDeclaredMadeForKids": False,
        },
    }

    media = MediaFileUpload(str(render.mp4_path), mimetype="video/mp4", chunksize=8 * 1024 * 1024, resumable=True)
    request = youtube.videos().insert(part="snippet,status", body=body, media_body=media)

    response = None
    while response is None:
        status, response = request.next_chunk()
        if status:
            logger.info("YouTube upload progress: %d%%", int(status.progress() * 100))

    video_id = str(response["id"])
    url = f"https://youtube.com/shorts/{video_id}" if is_shorts else f"https://www.youtube.com/watch?v={video_id}"
    return {"video_id": video_id, "url": url, "privacy": privacy}
