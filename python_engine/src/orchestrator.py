# src/orchestrator.py
from __future__ import annotations

import argparse
import concurrent.futures
import contextvars
import functools
import json
import logging
import os
import random
import shutil
import signal
import sys
import threading
import time
import uuid
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Callable, TypeVar
import psycopg

from src.asset_manager import resolve_all_assets
from src.brain_architect import generate_blueprint
from src.broadcast_renderer import render_broadcast_video
from src.caption_bridge import generate_karaoke_ass
from src.config import Settings, load_settings
from src.editorial_qc import (
    EditorialQcReport,
    build_timeout_fallback_qc_report,
    evaluate_editorial_quality,
    write_editorial_sidecar,
)
from src.notifier import notify_job_result, send_telegram_alert
from src.schemas import ArchitectJob, PublishOutcome, RenderResult, ResolvedAsset, VerificationChecks
from src.supabase_bridge import (
    ClaimedJob,
    claim_next_job,
    fail_job,
    fetch_article,
    persist_delivery_manifest,
    record_fact_check_handoff,
    upload_and_finalize,
)
from src.tts_engine import resample_to_48k_wav, synthesize_speech
from src.youtube_publisher import upload_to_youtube, youtube_credentials_ready

_CORRELATION_ID: contextvars.ContextVar[str] = contextvars.ContextVar("bvai_correlation_id", default="-")
_F = TypeVar("_F", bound=Callable[..., Any])


class _JsonLogFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        payload: dict[str, Any] = {
            "ts": datetime.now(timezone.utc).isoformat(),
            "level": record.levelname,
            "logger": record.name,
            "correlation_id": _CORRELATION_ID.get(),
            "message": record.getMessage(),
        }
        if record.exc_info:
            payload["exception"] = self.formatException(record.exc_info)
        return json.dumps(payload, ensure_ascii=False)


def _configure_logging() -> None:
    root = logging.getLogger()
    handler = logging.StreamHandler(sys.stdout)
    handler.setFormatter(_JsonLogFormatter())
    root.handlers = [handler]
    root.setLevel(logging.INFO)


_configure_logging()
logger = logging.getLogger("bvai.orchestrator")


def retry_with_backoff(
    max_attempts: int = 3,
    base_delay: float = 1.0,
    max_delay: float = 12.0,
    retry_on: tuple[type[BaseException], ...] = (Exception,),
) -> Callable[[_F], _F]:
    def decorator(fn: _F) -> _F:
        @functools.wraps(fn)
        def wrapper(*args: Any, **kwargs: Any) -> Any:
            last_exc: BaseException | None = None
            for attempt in range(1, max_attempts + 1):
                try:
                    return fn(*args, **kwargs)
                except retry_on as exc:
                    last_exc = exc
                    if attempt >= max_attempts:
                        raise
                    exp = min(max_delay, base_delay * (2 ** (attempt - 1)))
                    sleep_sec = exp * (0.8 + random.random() * 0.4)
                    logger.warning(
                        "Retrying %s (attempt %d/%d) in %.2fs: %s",
                        fn.__name__,
                        attempt,
                        max_attempts,
                        sleep_sec,
                        exc,
                    )
                    time.sleep(sleep_sec)
            if last_exc is not None:
                raise last_exc
            raise RuntimeError(f"{fn.__name__} failed without exception")

        return wrapper  # type: ignore[return-value]

    return decorator


_STOP_REQUESTED = False
_HEALTH_STATE = {
    "ok": True,
    "started_at": datetime.now(timezone.utc).isoformat(),
    "last_job_at": None,
    "jobs_completed": 0,
    "jobs_failed": 0,
}


def _handle_signal(signum: int, _frame: Any) -> None:
    global _STOP_REQUESTED
    logger.info("Received signal %d; finishing current job then exiting", signum)
    _STOP_REQUESTED = True


def _acquire_lock(lock_path: Path) -> Any:
    fh = lock_path.open("w")
    try:
        import fcntl
        fcntl.flock(fh.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
    except ImportError:
        return fh
    except BlockingIOError:
        fh.close()
        raise RuntimeError(f"Another BVAI render worker already holds {lock_path}")
    return fh


def _start_health_server(port: int) -> None:
    if port <= 0:
        return

    class _Handler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:
            body = json.dumps(_HEALTH_STATE).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args: Any) -> None:
            pass

    srv = ThreadingHTTPServer(("127.0.0.1", port), _Handler)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    logger.info("Health endpoint listening on http://127.0.0.1:%d/health", port)


def _utc_date() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%d")


def _append_log(log_path: Path, line: str) -> None:
    log_path.parent.mkdir(parents=True, exist_ok=True)
    with log_path.open("a", encoding="utf-8") as fh:
        fh.write(line.rstrip("\n") + "\n")


def _cleanup_stale_files(settings: Settings) -> None:
    cutoff = time.time() - (settings.retention_days * 86400)
    for sub in ("ready", "review_queue"):
        folder = settings.output_dir / sub
        if folder.is_dir():
            for p in folder.iterdir():
                if p.is_file() and p.stat().st_mtime < cutoff:
                    p.unlink(missing_ok=True)
    temp_cutoff = time.time() - 6 * 3600
    for item in settings.work_dir.iterdir():
        if item.is_dir() and item.stat().st_mtime < temp_cutoff:
            shutil.rmtree(item, ignore_errors=True)


def run_doctor(settings: Settings) -> int:
    from PIL import features

    checks: list[tuple[str, bool, str]] = []
    for bin_name in ("ffmpeg", "ffprobe"):
        path = shutil.which(bin_name)
        checks.append((f"binary:{bin_name}", bool(path), path or "NOT FOUND"))
    for opt_bin in ("exiftool", "c2patool", "node"):
        path = shutil.which(opt_bin)
        checks.append((f"binary:{opt_bin}(optional)", True, path or "not installed"))

    checks.append(("pil:raqm", features.check("raqm"), "Bengali shaping engine"))
    checks.append(("font:bengali", settings.font_path.is_file(), str(settings.font_path)))

    free_gb = shutil.disk_usage(settings.work_dir).free / (1024 ** 3)
    checks.append(("disk:work_dir>=2GB", free_gb >= 2.0, f"{free_gb:.2f} GiB free"))
    checks.append(("env:AI_API_KEY", bool(settings.ai_api_key), f"provider={settings.ai_provider} model={settings.ai_model}"))
    checks.append(("tts:providers", bool(settings.tts_provider_order), ",".join(settings.tts_provider_order)))

    if settings.spec.youtube_auto_publish:
        checks.append(("youtube:oauth", youtube_credentials_ready(settings), f"privacy={settings.spec.youtube_default_privacy}"))

    if settings.supabase_db_url:
        db_ok, db_msg = False, ""
        try:
            with psycopg.connect(settings.supabase_db_url, sslmode="require", connect_timeout=8) as conn:
                with conn.cursor() as cur:
                    cur.execute("SELECT to_regprocedure('public.claim_video_generation_job(uuid)')::text")
                    fn = cur.fetchone()[0]
                    db_ok = bool(fn)
                    db_msg = fn or "claim_video_generation_job RPC missing"
        except Exception as exc:
            db_msg = str(exc)
        checks.append(("db:supabase_rpc", db_ok, db_msg))
    else:
        checks.append(("db:supabase_rpc(optional)", True, "folder-watcher standalone mode"))

    failed = 0
    for name, ok, detail in checks:
        status = "PASS" if ok else "FAIL"
        if not ok:
            failed += 1
        print(f"[{status}] {name}: {detail}")
    return 1 if failed else 0


def _run_qc_with_fallback(
    article: dict[str, Any],
    blueprint: ArchitectJob,
    assets: list[ResolvedAsset],
    timeout_sec: float | None = None,
) -> EditorialQcReport:
    effective_timeout = timeout_sec if timeout_sec is not None else float(os.environ.get("BVAI_QC_TIMEOUT_SEC", "8.0"))
    executor = concurrent.futures.ThreadPoolExecutor(max_workers=1)
    future = executor.submit(evaluate_editorial_quality, article, blueprint, assets)
    try:
        return future.result(timeout=effective_timeout)
    except concurrent.futures.TimeoutError:
        logger.warning("Editorial QC timed out after %.1fs; routing job to flagged review_queue", effective_timeout)
        return build_timeout_fallback_qc_report(article, blueprint, reason=f"QC stage exceeded {effective_timeout:.1f}s")
    except Exception as exc:
        logger.warning("Editorial QC raised transient error; falling back to review_queue: %s", exc)
        return build_timeout_fallback_qc_report(article, blueprint, reason=f"QC stage error: {exc}")
    finally:
        executor.shutdown(wait=False)


def _execute_pipeline(
    article: dict[str, Any],
    job_id: str,
    job_dir: Path,
    settings: Settings,
) -> tuple[ArchitectJob, list[ResolvedAsset], RenderResult]:
    cid = _CORRELATION_ID.get()
    blueprint = retry_with_backoff(max_attempts=2, base_delay=1.0)(generate_blueprint)(article, settings)
    (job_dir / "blueprint.json").write_text(blueprint.model_dump_json(indent=2), encoding="utf-8")

    voice_mp3 = job_dir / "voice.mp3"
    voice_wav = job_dir / "voice_48k.wav"
    tts_meta = retry_with_backoff(max_attempts=2, base_delay=1.5)(synthesize_speech)(
        blueprint.spoken_script_bn, voice_mp3, voice_wav, settings
    )
    logger.info("TTS synthesized via %s (%.2fs)", tts_meta["provider"], tts_meta["duration_sec"])

    assets = retry_with_backoff(max_attempts=2, base_delay=1.0)(resolve_all_assets)(
        blueprint, tts_meta["duration_sec"], job_dir, settings
    )
    ass_path, anchor_ratio = generate_karaoke_ass(voice_wav, blueprint.spoken_script_bn, job_dir, settings)

    last_err: Exception | None = None
    render: RenderResult | None = None
    for attempt in (1, 2):
        try:
            render = render_broadcast_video(
                blueprint,
                assets,
                voice_wav,
                ass_path,
                job_dir,
                settings,
                caption_anchor_ratio=anchor_ratio,
            )
            break
        except Exception as exc:
            last_err = exc
            logger.warning("Render attempt %d failed for %s: %s", attempt, job_id, exc)
            if attempt == 2:
                raise RuntimeError(f"Render failed on 2nd attempt: {last_err}") from exc

    assert render is not None
    qc_report = _run_qc_with_fallback(article, blueprint, assets)
    if qc_report.auto_remediated:
        blueprint = blueprint.model_copy(
            update={
                "title_bn": qc_report.remediated_title_bn,
                "display_script_bn": qc_report.remediated_display_script_bn,
                "spoken_script_bn": qc_report.remediated_spoken_script_bn,
            }
        )
    if not qc_report.passed and blueprint.pipeline_status != "FLAGGED":
        blueprint.pipeline_status = "FLAGGED"
        blueprint.flag_reasons = list(dict.fromkeys([*blueprint.flag_reasons, *qc_report.flags]))

    if qc_report.risk_assessment.route_to_fact_check or not qc_report.passed:
        record_fact_check_handoff(str(article.get("id") or job_id), qc_report, settings)

    bucket_dir = settings.output_dir / ("review_queue" if blueprint.pipeline_status == "FLAGGED" else "ready")
    bucket_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(render.mp4_path, bucket_dir / f"{job_id}.mp4")
    (bucket_dir / f"{job_id}.json").write_text(blueprint.model_dump_json(indent=2), encoding="utf-8")
    write_editorial_sidecar(qc_report, render, bucket_dir / f"{job_id}.editorial-qc.json", correlation_id=cid)
    return blueprint, assets, render


def _publish_after_qc(
    blueprint: ArchitectJob,
    assets: list[ResolvedAsset],
    render: RenderResult,
    settings: Settings,
) -> PublishOutcome:
    outcome = PublishOutcome(review_status=settings.spec.publish_mode)
    if settings.spec.youtube_auto_publish and youtube_credentials_ready(settings):
        yt = retry_with_backoff(max_attempts=2, base_delay=2.0)(upload_to_youtube)(blueprint, assets, render, settings)
        outcome.youtube_video_id = yt.get("video_id")
        outcome.youtube_url = yt.get("url")
        outcome.youtube_privacy = yt.get("privacy")
        if yt.get("skipped"):
            outcome.review_status = yt["skipped"]
        elif outcome.youtube_video_id:
            outcome.review_status = f"youtube_{outcome.youtube_privacy}"
    return outcome


def run_single_job(settings: Settings, article_id: str | None = None) -> bool:
    claimed: ClaimedJob | None = claim_next_job(settings, article_id=article_id)
    if not claimed:
        logger.info("No eligible video generation jobs in Supabase queue")
        return False

    token = _CORRELATION_ID.set(f"job-{claimed.job_id[:8]}-{uuid.uuid4().hex[:6]}")
    job_dir = settings.work_dir / claimed.job_id
    job_dir.mkdir(parents=True, exist_ok=True)
    finalized = False

    try:
        logger.info("Claimed job=%s article=%s", claimed.job_id, claimed.article_id)
        article = fetch_article(claimed.article_id, settings)
        blueprint, assets, render = _execute_pipeline(article, claimed.job_id, job_dir, settings)

        outcome = _publish_after_qc(blueprint, assets, render, settings)

        if settings.enable_supabase_sync and settings.supabase_url and settings.video_upload_token:
            fin = retry_with_backoff(max_attempts=2, base_delay=2.0)(upload_and_finalize)(claimed, render, settings)
            finalized = True
            outcome.supabase_video_id = str(fin.get("video_id") or "")
            persist_delivery_manifest(claimed, blueprint, assets, render, settings)
        else:
            finalized = True

        notify_job_result(claimed.job_id, blueprint, assets, render, outcome, settings)
        _HEALTH_STATE["jobs_completed"] += 1
        _HEALTH_STATE["last_job_at"] = datetime.now(timezone.utc).isoformat()
        return True
    except Exception as exc:
        _HEALTH_STATE["jobs_failed"] += 1
        logger.exception("Job %s failed: %s", claimed.job_id, exc)
        if not finalized:
            fail_job(claimed, str(exc), settings)
        send_telegram_alert(
            "BVAI Render Failed",
            [f"Job: {claimed.job_id}", f"Article: {claimed.article_id}", f"Error: {str(exc)[:500]}"],
            settings,
        )
        return False
    finally:
        _CORRELATION_ID.reset(token)
        if finalized and job_dir.exists():
            shutil.rmtree(job_dir, ignore_errors=True)


def _process_folder_json(json_file: Path, settings: Settings) -> None:
    base = json_file.stem
    proc_json = settings.processing_dir / json_file.name
    shutil.move(str(json_file), str(proc_json))
    job_dir = settings.work_dir / f"folder-{base}"
    job_dir.mkdir(parents=True, exist_ok=True)

    try:
        raw = json.loads(proc_json.read_text(encoding="utf-8"))
        article_id = str(raw.get("id") or raw.get("article_id") or base)
        article = {
            "id": article_id,
            "title_bn": raw.get("title_bn") or str(raw.get("script_bn") or "")[:75] or "সংবাদ প্রতিবেদন",
            "content_bn": raw.get("content_bn") or raw.get("script_bn") or "",
            "excerpt_bn": raw.get("excerpt_bn") or "",
            "source_name": raw.get("source_name") or "বাংলার ভয়েস",
            "source_url": raw.get("source_url") or "",
            "source_published_at": raw.get("source_published_at") or "",
        }
        blueprint, assets, render = _execute_pipeline(article, article_id, job_dir, settings)
        outcome = _publish_after_qc(blueprint, assets, render, settings)
        notify_job_result(article_id, blueprint, assets, render, outcome, settings)
        proc_json.unlink(missing_ok=True)
        shutil.rmtree(job_dir, ignore_errors=True)
        _HEALTH_STATE["jobs_completed"] += 1
        _HEALTH_STATE["last_job_at"] = datetime.now(timezone.utc).isoformat()
    except Exception as exc:
        _HEALTH_STATE["jobs_failed"] += 1
        logger.exception("Folder JSON job %s failed: %s", base, exc)
        shutil.move(str(proc_json), str(settings.failed_dir / json_file.name))
        send_telegram_alert("BVAI Folder Job Failed", [f"File: {json_file.name}", f"Error: {str(exc)[:400]}"], settings)


def _process_folder_pair(audio_file: Path, media_file: Path, settings: Settings) -> None:
    base = audio_file.stem
    proc_audio = settings.processing_dir / audio_file.name
    proc_media = settings.processing_dir / media_file.name
    shutil.move(str(audio_file), str(proc_audio))
    shutil.move(str(media_file), str(proc_media))

    job_dir = settings.work_dir / f"pair-{base}"
    job_dir.mkdir(parents=True, exist_ok=True)

    try:
        voice_wav = job_dir / "voice_48k.wav"
        dur = resample_to_48k_wav(proc_audio, voice_wav)
        media_kind = "video" if proc_media.suffix.lower() in {".mp4", ".mov", ".mkv"} else "image"

        meta_file = settings.input_dir / f"{base}.meta.json"
        meta = json.loads(meta_file.read_text(encoding="utf-8")) if meta_file.is_file() else {}
        if meta_file.is_file():
            meta_file.unlink(missing_ok=True)

        title_bn = str(meta.get("title_bn") or base.replace("_", " ").replace("-", " "))[:90]
        label = meta.get("on_screen_label") or "প্রতীকী ছবি"
        source_bn = meta.get("source_credit_bn") or "সূত্র: বাংলার ভয়েস"
        dur_int = max(15, min(90, int(round(dur))))

        blueprint = ArchitectJob(
            news_id=base,
            pipeline_status="READY" if meta.get("verified") else "FLAGGED",
            duration_sec=dur_int,
            word_count=max(30, int(dur_int * settings.spec.target_wpm / 60)),
            title_bn=title_bn if len(title_bn) >= 6 else "বাংলার ভয়েস সংবাদ",
            display_script_bn=str(meta.get("script_bn") or f"{title_bn}। বিস্তারিত দেখুন বাংলার ভয়েস সংবাদ প্রতিবেদনে।"),
            spoken_script_bn=str(meta.get("script_bn") or f"{title_bn}। বিস্তারিত দেখুন বাংলার ভয়েস সংবাদ প্রতিবেদনে।"),
            visual_assets=[
                {
                    "segment": f"00:00-{dur_int // 60:02d}:{dur_int % 60:02d}",
                    "fallback_tier": "Exact" if meta.get("verified") else "Symbolic",
                    "search_query": base,
                    "source": source_bn,
                    "license": str(meta.get("license") or "Operator Provided"),
                    "license_proof": str(meta.get("license_proof") or f"drop:{media_file.name}"),
                    "TASL": str(meta.get("tasl") or f"{title_bn} | Operator | {source_bn} | Provided"),
                    "visual_type": "Video" if media_kind == "video" else "Image",
                    "headline_overlay_bn": title_bn[:80],
                    "on_screen_label": label,
                    "source_credit_bn": source_bn,
                    "verification_status": "VERIFIED" if meta.get("verified") else "FLAGGED",
                    "verification_checks": VerificationChecks(),
                }
            ],
        )
        assets = [
            ResolvedAsset(
                segment=blueprint.visual_assets[0].segment,
                duration_sec=dur,
                local_path=proc_media.resolve(),
                media_kind=media_kind,
                headline_overlay_bn=title_bn[:80],
                on_screen_label=label,
                source_credit_bn=source_bn,
                tasl=blueprint.visual_assets[0].TASL,
                license=blueprint.visual_assets[0].license,
                license_proof=blueprint.visual_assets[0].license_proof,
                fallback_tier=blueprint.visual_assets[0].fallback_tier,
                verification_status=blueprint.visual_assets[0].verification_status,
                verification_checks=VerificationChecks(),
            )
        ]

        ass_path, anchor = generate_karaoke_ass(voice_wav, blueprint.spoken_script_bn, job_dir, settings)
        render = render_broadcast_video(blueprint, assets, voice_wav, ass_path, job_dir, settings, anchor)

        bucket_dir = settings.output_dir / ("review_queue" if blueprint.pipeline_status == "FLAGGED" else "ready")
        shutil.copy2(render.mp4_path, bucket_dir / f"{base}.mp4")
        outcome = _publish_after_qc(blueprint, assets, render, settings)
        notify_job_result(base, blueprint, assets, render, outcome, settings)

        proc_audio.unlink(missing_ok=True)
        proc_media.unlink(missing_ok=True)
        shutil.rmtree(job_dir, ignore_errors=True)
        _HEALTH_STATE["jobs_completed"] += 1
        _HEALTH_STATE["last_job_at"] = datetime.now(timezone.utc).isoformat()
    except Exception as exc:
        _HEALTH_STATE["jobs_failed"] += 1
        logger.exception("Folder pair job %s failed: %s", base, exc)
        shutil.move(str(proc_audio), str(settings.failed_dir / audio_file.name))
        shutil.move(str(proc_media), str(settings.failed_dir / media_file.name))


def scan_input_folder_once(settings: Settings) -> bool:
    worked = False
    for entry in sorted(settings.input_dir.iterdir()):
        if not entry.is_file():
            continue
        if entry.suffix.lower() == ".json" and not entry.name.endswith(".meta.json"):
            _process_folder_json(entry, settings)
            worked = True
        elif entry.suffix.lower() in {".mp3", ".wav", ".m4a"}:
            base = entry.stem
            for ext in (".jpg", ".jpeg", ".png", ".webp", ".mp4"):
                cand = settings.input_dir / f"{base}{ext}"
                if cand.is_file():
                    _process_folder_pair(entry, cand, settings)
                    worked = True
                    break
    return worked


def run_folder_watcher(settings: Settings) -> None:
    signal.signal(signal.SIGTERM, _handle_signal)
    signal.signal(signal.SIGINT, _handle_signal)
    lock_fh = _acquire_lock(settings.work_dir / "watcher.lock")
    try:
        _cleanup_stale_files(settings)
        _start_health_server(settings.health_port + 1)
        logger.info("BVAI Folder Watcher listening on %s", settings.input_dir)
        while not _STOP_REQUESTED:
            try:
                if scan_input_folder_once(settings):
                    continue
            except Exception as exc:
                logger.exception("Folder watcher cycle error: %s", exc)
            time.sleep(5)
    finally:
        lock_fh.close()


def run_daemon(settings: Settings) -> None:
    signal.signal(signal.SIGTERM, _handle_signal)
    signal.signal(signal.SIGINT, _handle_signal)
    lock_fh = _acquire_lock(settings.work_dir / "worker.lock")
    try:
        _cleanup_stale_files(settings)
        _start_health_server(settings.health_port)
        logger.info("BVAI Supabase Daemon started (%dx%d @ %dfps)", settings.spec.width, settings.spec.height, settings.spec.fps)
        cycles = 0
        while not _STOP_REQUESTED:
            try:
                worked = run_single_job(settings)
                cycles += 1
                if cycles % 120 == 0:
                    _cleanup_stale_files(settings)
                if worked:
                    continue
            except Exception as exc:
                logger.exception("Daemon cycle error: %s", exc)
            time.sleep(settings.poll_interval_seconds)
    finally:
        lock_fh.close()


def run_local_article_file(json_path: Path, settings: Settings) -> RenderResult:
    raw = json.loads(json_path.read_text(encoding="utf-8"))
    article_id = str(raw.get("id") or raw.get("article_id") or json_path.stem)
    article = {
        "id": article_id,
        "title_bn": raw.get("title_bn") or str(raw.get("script_bn") or "")[:75] or "সংবাদ প্রতিবেদন",
        "content_bn": raw.get("content_bn") or raw.get("script_bn") or "",
        "excerpt_bn": raw.get("excerpt_bn") or "",
        "source_name": raw.get("source_name") or "বাংলার ভয়েস",
        "source_url": raw.get("source_url") or "",
        "source_published_at": raw.get("source_published_at") or "",
    }
    job_dir = settings.work_dir / f"local-{article_id}"
    job_dir.mkdir(parents=True, exist_ok=True)
    blueprint, _assets, render = _execute_pipeline(article, article_id, job_dir, settings)
    logger.info("Local render complete: %s (%.1fs, %.1f LUFS, status=%s)", render.mp4_path, render.duration_sec, render.integrated_lufs, blueprint.pipeline_status)
    return render


def main() -> int:
    parser = argparse.ArgumentParser(description="BVAI Dual-Mode Broadcast Video Worker")
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument("--doctor", action="store_true", help="Run DevOps pre-flight checks")
    mode.add_argument("--daemon", action="store_true", help="Run Supabase queue worker loop")
    mode.add_argument("--watch-folder", action="store_true", help="Run standalone input->output folder watcher")
    mode.add_argument("--once", action="store_true", help="Claim and process one Supabase job")
    mode.add_argument("--local-json", type=Path, help="Render a local article JSON file without touching DB")
    parser.add_argument("--article-id", help="Optional article UUID for --once")
    args = parser.parse_args()

    settings = load_settings()
    if args.doctor:
        return run_doctor(settings)
    if args.daemon:
        run_daemon(settings)
        return 0
    if args.watch_folder:
        run_folder_watcher(settings)
        return 0
    if args.once:
        return 0 if run_single_job(settings, article_id=args.article_id) else 1
    if args.local_json:
        run_local_article_file(args.local_json, settings)
        return 0
    return 2


if __name__ == "__main__":
    sys.exit(main())
