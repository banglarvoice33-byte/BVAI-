# src/supabase_bridge.py
from __future__ import annotations

import hashlib
import json
import logging
from dataclasses import dataclass
from typing import Any
import httpx
import psycopg
from psycopg.rows import dict_row

from src.config import Settings
from src.schemas import ArchitectJob, RenderResult, ResolvedAsset

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class ClaimedJob:
    article_id: str
    job_id: str
    claim_token: str


def claim_next_job(settings: Settings, article_id: str | None = None) -> ClaimedJob | None:
    if not settings.supabase_db_url:
        raise RuntimeError("SUPABASE_DB_URL is required for Supabase queue mode")
    with psycopg.connect(settings.supabase_db_url, sslmode="require", connect_timeout=10) as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute("SELECT public.recover_expired_video_generation_jobs()")
            cur.execute(
                "SELECT article_id::text, job_id::text, claim_token::text "
                "FROM public.claim_video_generation_job(%s::uuid)",
                (article_id,),
            )
            row = cur.fetchone()
        conn.commit()
    if not row:
        return None
    return ClaimedJob(article_id=row["article_id"], job_id=row["job_id"], claim_token=row["claim_token"])


def fetch_article(article_id: str, settings: Settings) -> dict[str, Any]:
    with psycopg.connect(settings.supabase_db_url, sslmode="require", connect_timeout=10) as conn:
        with conn.cursor(row_factory=dict_row) as cur:
            cur.execute(
                """
                SELECT id::text, status, title_bn, title_en, content_bn, excerpt_bn,
                       category, source_name, source_url, source_published_at,
                       thumbnail_url, image_credit, image_license
                FROM public.articles
                WHERE id = %s::uuid
                """,
                (article_id,),
            )
            row = cur.fetchone()
    if not row or row["status"] != "published":
        raise RuntimeError(f"Article {article_id} not found or not published")
    return dict(row)


def fail_job(job: ClaimedJob, reason: str, settings: Settings) -> bool:
    if not settings.supabase_db_url:
        return False
    with psycopg.connect(settings.supabase_db_url, sslmode="require", connect_timeout=10) as conn:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT public.fail_video_generation_job(%s::uuid, %s::uuid, %s::text)",
                (job.job_id, job.claim_token, reason[:1000]),
            )
            updated = bool(cur.fetchone()[0])
        conn.commit()
    return updated


def upload_and_finalize(job: ClaimedJob, render: RenderResult, settings: Settings) -> dict[str, Any]:
    if not settings.supabase_url or not settings.video_upload_token:
        raise RuntimeError("SUPABASE_URL and VIDEO_UPLOAD_TOKEN are required")

    endpoint = f"{settings.supabase_url}/functions/v1/video-upload-authorize"
    common_headers = {
        "Authorization": f"Bearer {settings.video_upload_token}",
        "x-video-job-id": job.job_id,
        "x-video-article-id": job.article_id,
        "x-video-claim-token": job.claim_token,
    }

    mp4_bytes = render.mp4_path.read_bytes()
    if len(mp4_bytes) < 1024 or len(mp4_bytes) > 104_857_600:
        raise RuntimeError(f"MP4 size {len(mp4_bytes)} outside allowed bounds (1024..104857600)")
    if mp4_bytes[4:8] != b"ftyp":
        raise RuntimeError("Rendered file missing ISO BMFF ftyp header")

    uploaded_path: str | None = None
    with httpx.Client(timeout=httpx.Timeout(180.0, connect=15.0)) as client:
        up_headers = {**common_headers, "Content-Type": "video/mp4", "x-video-sha256": render.sha256}
        up_resp = client.post(f"{endpoint}?action=upload", headers=up_headers, content=mp4_bytes)
        if up_resp.status_code != 200:
            raise RuntimeError(f"video-upload-authorize upload HTTP {up_resp.status_code}: {up_resp.text[:300]}")
        uploaded_path = str(up_resp.json()["path"])

        try:
            fin_payload = {
                "action": "finalize",
                "job_id": job.job_id,
                "article_id": job.article_id,
                "path": uploaded_path,
                "sha256": render.sha256,
                "size_bytes": render.size_bytes,
                "duration_sec": max(1, round(render.duration_sec)),
            }
            fin_resp = client.post(
                endpoint,
                headers={**common_headers, "Content-Type": "application/json"},
                json=fin_payload,
            )
            if fin_resp.status_code != 200:
                raise RuntimeError(f"video-upload-authorize finalize HTTP {fin_resp.status_code}: {fin_resp.text[:300]}")
            return fin_resp.json()
        except Exception:
            if uploaded_path:
                try:
                    client.post(
                        endpoint,
                        headers={**common_headers, "Content-Type": "application/json"},
                        json={
                            "action": "cleanup",
                            "job_id": job.job_id,
                            "article_id": job.article_id,
                            "path": uploaded_path,
                        },
                    )
                except Exception as cleanup_exc:
                    logger.warning("Orphan cleanup call failed for %s: %s", uploaded_path, cleanup_exc)
            raise


def persist_delivery_manifest(
    job: ClaimedJob,
    blueprint: ArchitectJob,
    assets: list[ResolvedAsset],
    render: RenderResult,
    settings: Settings,
) -> None:
    if not settings.supabase_db_url:
        return

    spoken_hash = hashlib.sha256(blueprint.spoken_script_bn.encode("utf-8")).hexdigest()
    manifest = {
        "spoken_script_hash": spoken_hash,
        "render_duration": round(render.duration_sec, 2),
        "production_plan": {
            "title_bn": blueprint.title_bn,
            "display_script": blueprint.display_script_bn,
            "spoken_script": blueprint.spoken_script_bn,
            "pipeline_status": blueprint.pipeline_status,
            "flag_reasons": blueprint.flag_reasons,
            "pronunciation_guide": [p.model_dump() for p in blueprint.pronunciation_guide],
        },
        "media": [
            {
                "segment": a.segment,
                "duration_sec": a.duration_sec,
                "fallback_tier": a.fallback_tier,
                "tasl": a.tasl,
                "license": a.license,
                "license_proof": a.license_proof,
                "on_screen_label": a.on_screen_label,
                "verification_status": a.verification_status,
                "verification_checks": a.verification_checks.model_dump(),
            }
            for a in assets
        ],
        "qc": {
            "width": render.width,
            "height": render.height,
            "integrated_lufs": render.integrated_lufs,
            "true_peak_dbtp": render.true_peak_dbtp,
            "caption_anchored_ratio": render.caption_anchored_ratio,
        },
    }

    try:
        with psycopg.connect(settings.supabase_db_url, sslmode="require", connect_timeout=10) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT to_regclass('public.video_delivery_assets')::text")
                if cur.fetchone()[0]:
                    manifest_json = json.dumps(manifest, ensure_ascii=False)
                    cur.execute(
                        "UPDATE public.video_delivery_assets SET sha256 = %s, manifest = %s::jsonb WHERE job_id = %s::uuid",
                        (render.sha256, manifest_json, job.job_id),
                    )
                    if cur.rowcount == 0:
                        cur.execute(
                            "INSERT INTO public.video_delivery_assets (job_id, sha256, manifest) VALUES (%s::uuid, %s, %s::jsonb)",
                            (job.job_id, render.sha256, manifest_json),
                        )
            conn.commit()
    except Exception as exc:
        logger.warning("Non-fatal manifest write skipped for finalized job %s: %s", job.job_id, exc)


def record_fact_check_handoff(
    article_id: str,
    qc_report: Any,
    settings: Settings,
) -> bool:
    handoff = getattr(qc_report, "fact_check_log_payload", None)
    if not settings.supabase_db_url or handoff is None:
        return False

    try:
        with psycopg.connect(settings.supabase_db_url, sslmode="require", connect_timeout=10) as conn:
            with conn.cursor() as cur:
                cur.execute("SELECT to_regclass('public.fact_check_logs')::text")
                if not cur.fetchone()[0]:
                    return False

                editorial_id = None
                try:
                    cur.execute(
                        "SELECT id::text FROM public.editorial_articles WHERE legacy_article_id = %s::uuid LIMIT 1",
                        (article_id,),
                    )
                    row = cur.fetchone()
                    editorial_id = row[0] if row else None
                except Exception:
                    editorial_id = None

                cur.execute(
                    """
                    INSERT INTO public.fact_check_logs (
                        editorial_article_id, legacy_article_id, claim_text, verdict,
                        confidence_score, evidence_urls, exif_status, c2pa_status,
                        reverse_search_status, notes
                    ) VALUES (
                        %s::uuid, %s::uuid, %s, %s,
                        %s, %s::text[], %s, %s,
                        %s, %s
                    )
                    """,
                    (
                        editorial_id,
                        article_id if "-" in article_id and len(article_id) == 36 else None,
                        handoff.claim_text,
                        handoff.verdict,
                        handoff.confidence_score,
                        handoff.evidence_urls,
                        handoff.exif_status,
                        handoff.c2pa_status,
                        handoff.reverse_search_status,
                        handoff.notes,
                    ),
                )
            conn.commit()
        return True
    except Exception as exc:
        logger.warning("Non-fatal fact_check_logs handoff skipped for %s: %s", article_id, exc)
        return False
