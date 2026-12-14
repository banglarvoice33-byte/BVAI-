# src/notifier.py
from __future__ import annotations

import html
import logging
import re
import httpx

from src.config import Settings
from src.schemas import ArchitectJob, PublishOutcome, RenderResult, ResolvedAsset

logger = logging.getLogger(__name__)


def _redact(text: str, settings: Settings) -> str:
    out = text
    for secret in (
        settings.telegram_bot_token,
        settings.ai_api_key,
        settings.supabase_service_role_key,
        settings.video_upload_token,
        settings.groq_api_key,
        settings.sarvam_api_key,
        settings.youtube_client_secret,
        settings.youtube_refresh_token,
    ):
        if secret:
            out = out.replace(secret, "[REDACTED]")
    return re.sub(r"Bearer\s+\S+", "Bearer [REDACTED]", out, flags=re.IGNORECASE)


def send_telegram_alert(title: str, body_lines: list[str], settings: Settings) -> bool:
    if not settings.telegram_bot_token or not settings.telegram_channel_id:
        return False

    safe_title = html.escape(_redact(title, settings))
    safe_body = "\n".join(html.escape(_redact(line, settings)) for line in body_lines)
    message = f"<b>{safe_title}</b>\n{safe_body}"[:4000]

    url = f"https://api.telegram.org/bot{settings.telegram_bot_token}/sendMessage"
    try:
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                url,
                json={
                    "chat_id": settings.telegram_channel_id,
                    "text": message,
                    "parse_mode": "HTML",
                    "disable_web_page_preview": True,
                },
            )
            return resp.status_code == 200 and bool(resp.json().get("ok"))
    except Exception as exc:
        logger.warning("Telegram alert failed: %s", _redact(str(exc), settings))
        return False


def notify_job_result(
    job_id: str,
    blueprint: ArchitectJob,
    assets: list[ResolvedAsset],
    render: RenderResult,
    outcome: PublishOutcome,
    settings: Settings,
) -> None:
    flagged_checks = [
        f"{a.segment}: {a.fallback_tier} ({a.verification_checks.reverse_search})"
        for a in assets
        if a.verification_status == "FLAGGED"
    ]
    lines = [
        f"Job: {job_id}",
        f"Headline: {blueprint.title_bn}",
        f"Architect: {blueprint.pipeline_status} | Queue: {outcome.review_status}",
        f"QC: {render.integrated_lufs:.1f} LUFS (Peak {render.true_peak_dbtp:.1f} dBFS) | {render.duration_sec:.1f}s",
    ]
    if outcome.youtube_url:
        lines.append(f"YouTube ({outcome.youtube_privacy}): {outcome.youtube_url}")
    if blueprint.flag_reasons:
        lines.append("Flags: " + ", ".join(blueprint.flag_reasons))
    if flagged_checks:
        lines.append("Assets needing review: " + " | ".join(flagged_checks[:3]))

    heading = "BVAI Broadcast Video Published" if outcome.youtube_url else (
        "BVAI Broadcast Video Ready" if blueprint.pipeline_status == "READY" else "BVAI Broadcast Video FLAGGED"
    )
    send_telegram_alert(heading, lines, settings)
