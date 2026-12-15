export function buildAssetManagerPy(): string {
  return `# src/asset_manager.py
from __future__ import annotations

import base64
import json
import logging
import os
import re
import shutil
import subprocess
from pathlib import Path
from typing import Any
import httpx
from PIL import Image, ImageDraw, ImageFont, ImageOps, features

from src.config import Settings
from src.schemas import ArchitectJob, ResolvedAsset, VerificationChecks, VisualAsset

logger = logging.getLogger(__name__)

NAVY_DARK = (8, 15, 32)
NAVY_GLASS = (12, 22, 46, 238)
ACCENT_GOLD = (212, 175, 55, 255)
ACCENT_RED = (204, 0, 0, 255)
TEXT_WHITE = (245, 247, 250, 255)


ALLOWED_OPEN_LICENSE_RE = re.compile(
    r"(public\\s*domain|\\bpd\\b|\\bpdm\\b|cc0|cc[-\\s]?by(?:[-\\s]?sa)?|usgov|us\\s*gov|government\\s*work|no\\s*known\\s*copyright|pexels\\s*license|pixabay\\s*license)",
    re.IGNORECASE,
)
DISALLOWED_LICENSE_RE = re.compile(
    r"(all\\s*rights\\s*reserved|fair\\s*use|non[-\\s]?commercial|\\bnc\\b|\\bnd\\b|editorial\\s*only|unknown|copyrighted)",
    re.IGNORECASE,
)


def _is_license_verified(lic: str) -> bool:
    cleaned = (lic or "").strip()
    if not cleaned or DISALLOWED_LICENSE_RE.search(cleaned):
        return False
    return bool(ALLOWED_OPEN_LICENSE_RE.search(cleaned))


def _load_font(path: Path, size: int) -> ImageFont.FreeTypeFont:
    kwargs: dict[str, Any] = {}
    if features.check("raqm"):
        kwargs["layout_engine"] = ImageFont.Layout.RAQM
    return ImageFont.truetype(str(path), size=size, **kwargs)


def _wrap_text(draw: ImageDraw.ImageDraw, text: str, font: ImageFont.FreeTypeFont, max_width: int) -> list[str]:
    words, lines, cur = text.split(), [], ""
    for w in words:
        candidate = f"{cur} {w}".strip()
        if draw.textlength(candidate, font=font) <= max_width:
            cur = candidate
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def _run_exiftool(path: Path) -> str:
    if not shutil.which("exiftool"):
        return "Unavailable (exiftool not installed)"
    try:
        out = subprocess.check_output(["exiftool", "-j", str(path)], text=True, timeout=10)
        data = json.loads(out)[0]
        parts = [
            f"Make={data['Make']}" if data.get("Make") else "",
            f"Date={data['DateTimeOriginal']}" if data.get("DateTimeOriginal") else "",
            f"GPS={'Yes' if data.get('GPSLatitude') else 'No'}",
        ]
        return "; ".join(p for p in parts if p) or "Checked (stripped/no camera EXIF)"
    except Exception as exc:
        return f"Checked (error: {exc})"


def _run_c2patool(path: Path) -> str:
    c2pa_bin = os.environ.get("BVAI_C2PA_BIN", "c2patool").strip()
    if not shutil.which(c2pa_bin):
        return "Unavailable (c2patool not installed)"
    try:
        proc = subprocess.run([c2pa_bin, str(path)], capture_output=True, text=True, timeout=10)
        if proc.returncode == 0 and proc.stdout.strip():
            data = json.loads(proc.stdout)
            active = data.get("active_manifest") or "present"
            return f"C2PA_VERIFIED:{active}"
        return "NO_MANIFEST"
    except Exception as exc:
        return f"C2PA_CHECK_ERROR:{str(exc)[:60]}"


def _compute_dhash_hex(img_path: Path) -> str:
    with Image.open(img_path) as im:
        gray = ImageOps.exif_transpose(im).convert("L").resize((9, 8), Image.Resampling.LANCZOS)
        px = list(gray.getdata())
    bits = 0
    for row in range(8):
        for col in range(8):
            bits = (bits << 1) | (1 if px[row * 9 + col] > px[row * 9 + col + 1] else 0)
    return f"{bits:016x}"


def _extract_video_keyframes(video_path: Path, out_dir: Path, idx: int) -> list[tuple[Path, str]]:
    results: list[tuple[Path, str]] = []
    pattern = out_dir / f"seg_{idx}_kf_%02d.png"
    try:
        subprocess.run(
            [
                "ffmpeg", "-y", "-hide_banner", "-loglevel", "error",
                "-i", str(video_path),
                "-vf", "select=eq(pict_type\\\\,I)", "-vsync", "vfr",
                "-frames:v", "4", str(pattern),
            ],
            check=True,
            timeout=20,
        )
        for kf in sorted(out_dir.glob(f"seg_{idx}_kf_*.png"))[:4]:
            results.append((kf, _compute_dhash_hex(kf)))
    except Exception:
        pass
    return results


def _tineye_search(img_path: Path, settings: Settings) -> str | None:
    if not settings.tineye_api_key:
        return None
    try:
        with httpx.Client(timeout=15.0) as client:
            with img_path.open("rb") as fh:
                resp = client.post(
                    "https://api.tineye.com/rest/search/",
                    headers={"X-API-Key": settings.tineye_api_key},
                    files={"image_upload": (img_path.name, fh, "application/octet-stream")},
                )
            if resp.status_code != 200:
                return f"TinEye HTTP {resp.status_code}"
            matches = (resp.json().get("results") or {}).get("matches") or []
            dates = sorted(
                {str(m.get("crawl_date"))[:10] for m in matches if m.get("crawl_date")}
            )
            earliest = dates[0] if dates else "none"
            return f"TinEye({len(matches)} matches, earliest={earliest})"
    except Exception as exc:
        return f"TinEyeErr:{str(exc)[:40]}"


def _reverse_search_check(path: Path, media_kind: str, out_dir: Path, idx: int, settings: Settings) -> str:
    if media_kind == "video":
        keyframes = _extract_video_keyframes(path, out_dir, idx)
        hashes = ",".join(h for _, h in keyframes) or "unavailable"
        probe_img = keyframes[0][0] if keyframes else None
    else:
        hashes = _compute_dhash_hex(path)
        probe_img = path

    engine_notes: list[str] = []
    if probe_img and settings.google_vision_api_key:
        try:
            raw_bytes = probe_img.read_bytes()
            if len(raw_bytes) <= 4_000_000:
                payload = {
                    "requests": [
                        {
                            "image": {"content": base64.b64encode(raw_bytes).decode("ascii")},
                            "features": [{"type": "WEB_DETECTION", "maxResults": 5}],
                        }
                    ]
                }
                with httpx.Client(timeout=15.0) as client:
                    resp = client.post(
                        f"https://vision.googleapis.com/v1/images:annotate?key={settings.google_vision_api_key}",
                        json=payload,
                    )
                    resp.raise_for_status()
                    web = resp.json()["responses"][0].get("webDetection") or {}
                    pages = web.get("pagesWithMatchingImages") or []
                    urls = [p.get("url", "") for p in pages[:2] if p.get("url")]
                    engine_notes.append(f"GoogleVision({len(pages)}): {'; '.join(urls)}")
        except Exception as exc:
            engine_notes.append(f"GoogleVisionErr:{str(exc)[:40]}")

    if probe_img and settings.tineye_api_key:
        te = _tineye_search(probe_img, settings)
        if te:
            engine_notes.append(te)

    if engine_notes:
        return f"{' | '.join(engine_notes)} | InVID/Yandex/Bing:MANUAL_CHECK | dhash={hashes}"
    return f"MANUAL_REQUIRED (engines=GoogleLens+Yandex+Bing+TinEye, dhash={hashes})"


def generate_fallback_card(asset: VisualAsset, out_png: Path, settings: Settings) -> None:
    w, h = settings.spec.width, settings.spec.height
    img = Image.new("RGBA", (w, h), (*NAVY_DARK, 255))
    draw = ImageDraw.Draw(img)

    for x in range(0, w, 90):
        draw.line([(x, 0), (x, h)], fill=(255, 255, 255, 10), width=1)
    for y in range(0, h, 90):
        draw.line([(0, y), (w, y)], fill=(255, 255, 255, 10), width=1)

    draw.rectangle([0, 0, w, 8], fill=ACCENT_RED)
    box_x0, box_y0, box_x1, box_y1 = int(w * 0.08), int(h * 0.22), int(w * 0.92), int(h * 0.56)
    draw.rounded_rectangle([box_x0, box_y0, box_x1, box_y1], radius=14, fill=NAVY_GLASS, outline=(212, 175, 55, 130), width=2)
    draw.rectangle([box_x0, box_y0, box_x0 + 10, box_y1], fill=ACCENT_GOLD)

    font_tag = _load_font(settings.font_path, 30)
    font_head = _load_font(settings.font_path, 46)
    draw.text((box_x0 + 36, box_y0 + 32), "বাংলার ভয়েস · সংবাদ তথ্যচিত্র", font=font_tag, fill=ACCENT_GOLD)

    lines = _wrap_text(draw, asset.headline_overlay_bn, font_head, (box_x1 - box_x0) - 72)[:3]
    ty = box_y0 + 96
    for line in lines:
        draw.text((box_x0 + 36, ty), line, font=font_head, fill=TEXT_WHITE)
        ty += 66

    img.convert("RGB").save(out_png, "PNG")


def _search_licensed_drop(news_id: str, idx: int, settings: Settings) -> tuple[Path, str, str, str, str, str] | None:
    drop_dir = settings.licensed_drop_dir
    if not drop_dir.is_dir():
        return None
    for ext in (".mp4", ".mov", ".jpg", ".jpeg", ".png", ".webp"):
        cand = drop_dir / f"{news_id}_{idx}{ext}"
        if not cand.is_file():
            cand = drop_dir / f"{news_id}{ext}"
        if not cand.is_file():
            continue
        meta_path = cand.with_suffix(".meta.json")
        if not meta_path.is_file():
            logger.warning("Skipping licensed drop %s: missing .meta.json license proof", cand.name)
            continue
        meta = json.loads(meta_path.read_text(encoding="utf-8"))
        lic = str(meta.get("license") or "").strip()
        proof = str(meta.get("license_proof") or "").strip()
        if not lic or not proof:
            continue
        kind = "video" if ext in {".mp4", ".mov"} else "image"
        tasl = str(meta.get("tasl") or f"{cand.stem} | {meta.get('author', 'Agency')} | {meta.get('source', 'Licensed Desk')} | {lic}")
        tier = str(meta.get("tier") or ("Exact" if meta.get("exact_match") else "Paid"))
        return cand, kind, tasl, lic, proof, tier
    return None


def _search_loc(query: str, out_dir: Path, idx: int, settings: Settings) -> tuple[Path, str, str, str] | None:
    try:
        with httpx.Client(timeout=12.0, headers={"User-Agent": settings.user_agent}) as client:
            resp = client.get("https://www.loc.gov/photos/", params={"q": query, "fo": "json", "c": 5})
            if resp.status_code != 200:
                return None
            for item in resp.json().get("results") or []:
                rights = str(item.get("rights") or "No known copyright restrictions (LoC)")[:80]
                if DISALLOWED_LICENSE_RE.search(rights):
                    continue
                urls = [u for u in (item.get("image_url") or []) if isinstance(u, str) and u.startswith("http")]
                if not urls:
                    continue
                img_url = urls[-1]
                dl = client.get(img_url)
                if dl.status_code != 200 or len(dl.content) < 20_000:
                    continue
                ct = dl.headers.get("content-type", "").lower()
                if "pdf" in ct or "html" in ct:
                    continue
                dest = out_dir / f"seg_{idx}_loc.jpg"
                dest.write_bytes(dl.content)
                title = str(item.get("title") or "Library of Congress Photo")[:60]
                proof = str(item.get("id") or img_url)
                return dest, f"{title} | LoC Archive | Library of Congress | {rights}", rights, proof
    except Exception as exc:
        logger.debug("LoC search skipped: %s", exc)
    return None


def _search_internet_archive(query: str, out_dir: Path, idx: int, settings: Settings) -> tuple[Path, str, str, str] | None:
    try:
        with httpx.Client(timeout=12.0, headers={"User-Agent": settings.user_agent}) as client:
            resp = client.get(
                "https://archive.org/advancedsearch.php",
                params={
                    "q": f"({query}) AND mediatype:(image) AND licenseurl:*",
                    "fl[]": ["identifier", "title", "creator", "licenseurl"],
                    "rows": 4,
                    "output": "json",
                },
            )
            if resp.status_code != 200:
                return None
            for doc in ((resp.json().get("response") or {}).get("docs") or []):
                ident = doc.get("identifier")
                lic_url = str(doc.get("licenseurl") or "")
                if not ident or not ("creativecommons.org" in lic_url or "publicdomain" in lic_url):
                    continue
                thumb_url = f"https://archive.org/services/img/{ident}"
                dl = client.get(thumb_url, follow_redirects=True)
                if dl.status_code != 200 or len(dl.content) < 15_000:
                    continue
                dest = out_dir / f"seg_{idx}_ia.jpg"
                dest.write_bytes(dl.content)
                title = str(doc.get("title") or ident)[:55]
                creator = str(doc.get("creator") or "Internet Archive Contributor")[:45]
                lic = "Public Domain / CC (Internet Archive)"
                return dest, f"{title} | {creator} | Internet Archive | {lic}", lic, lic_url
    except Exception as exc:
        logger.debug("Internet Archive search skipped: %s", exc)
    return None


def _search_wikimedia(query: str, out_dir: Path, idx: int, settings: Settings) -> tuple[Path, str, str, str] | None:
    url = (
        "https://commons.wikimedia.org/w/api.php"
        "?action=query&generator=search&gsrnamespace=6&gsrlimit=6"
        "&prop=imageinfo&iiprop=url|size|mime|extmetadata&format=json"
    )
    try:
        with httpx.Client(timeout=12.0, headers={"User-Agent": settings.user_agent}) as client:
            resp = client.get(url, params={"gsrsearch": query})
            if resp.status_code != 200:
                return None
            pages = (resp.json().get("query") or {}).get("pages") or {}
            for page in pages.values():
                info = (page.get("imageinfo") or [{}])[0]
                mime = str(info.get("mime") or "").lower()
                if mime not in {"image/jpeg", "image/png", "image/webp"}:
                    continue
                if int(info.get("width") or 0) < 720 or int(info.get("height") or 0) < 480:
                    continue
                meta = info.get("extmetadata") or {}
                lic = (meta.get("LicenseShortName") or {}).get("value") or ""
                if not _is_license_verified(lic):
                    continue
                img_url = info.get("url")
                if not img_url:
                    continue
                dl = client.get(img_url)
                if dl.status_code != 200 or len(dl.content) < 20_000:
                    continue
                ext = ".png" if "png" in mime else ".webp" if "webp" in mime else ".jpg"
                dest = out_dir / f"seg_{idx}_wiki{ext}"
                dest.write_bytes(dl.content)
                artist = (meta.get("Artist") or {}).get("value") or "Wikimedia Contributor"
                artist = re.sub(r"<[^>]+>", " ", artist).strip()[:50]
                title = str(page.get("title") or "Wikimedia Media")[:55]
                return dest, f"{title} | {artist} | Wikimedia Commons | {lic}", lic, img_url
    except Exception as exc:
        logger.debug("Wikimedia search skipped: %s", exc)
    return None


def _search_dvids(query: str, out_dir: Path, idx: int, settings: Settings) -> tuple[Path, str, str, str] | None:
    if not settings.dvids_api_key:
        return None
    try:
        with httpx.Client(timeout=12.0, headers={"User-Agent": settings.user_agent}) as client:
            resp = client.get(
                "https://api.dvidshub.net/search",
                params={"q": query, "type": "image", "max_results": 3, "api_key": settings.dvids_api_key},
            )
            if resp.status_code != 200:
                return None
            for item in resp.json().get("results") or []:
                img_url = item.get("thumbnail") or item.get("url")
                if not img_url:
                    continue
                dl = client.get(img_url)
                if dl.status_code != 200 or len(dl.content) < 20_000:
                    continue
                dest = out_dir / f"seg_{idx}_dvids.jpg"
                dest.write_bytes(dl.content)
                title = str(item.get("title") or "DVIDS Public Domain")[:55]
                credit = str(item.get("credit") or "US DoD")[:40]
                proof = str(item.get("url") or img_url)
                return dest, f"{title} | {credit} | DVIDS | Public Domain (USGov)", "Public Domain (USGov)", proof
    except Exception as exc:
        logger.debug("DVIDS search skipped: %s", exc)
    return None


def _search_pexels(query: str, out_dir: Path, idx: int, settings: Settings) -> tuple[Path, str, str, str, str] | None:
    if not settings.pexels_api_key:
        return None
    orient = "portrait" if settings.spec.height > settings.spec.width else "landscape"
    headers = {"Authorization": settings.pexels_api_key, "User-Agent": settings.user_agent}
    try:
        with httpx.Client(timeout=15.0, headers=headers) as client:
            vresp = client.get(
                "https://api.pexels.com/videos/search",
                params={"query": query, "orientation": orient, "per_page": 3},
            )
            if vresp.status_code == 200:
                for video in vresp.json().get("videos") or []:
                    files = sorted(
                        (f for f in video.get("video_files") or [] if f.get("file_type") == "video/mp4" and int(f.get("width") or 0) >= 720),
                        key=lambda f: int(f.get("width") or 0),
                    )
                    if not files:
                        continue
                    dl = client.get(files[0]["link"])
                    if dl.status_code == 200 and len(dl.content) > 50_000:
                        dest = out_dir / f"seg_{idx}_pexels.mp4"
                        dest.write_bytes(dl.content)
                        author = (video.get("user") or {}).get("name") or "Pexels Creator"
                        purl = str(video.get("url") or files[0]["link"])
                        return dest, "video", f"Pexels Clip {video.get('id')} | {author} | Pexels | Pexels License", "Pexels License", purl

            presp = client.get(
                "https://api.pexels.com/v1/search",
                params={"query": query, "orientation": orient, "per_page": 3},
            )
            if presp.status_code == 200:
                for photo in presp.json().get("photos") or []:
                    link = (photo.get("src") or {}).get("large2x") or (photo.get("src") or {}).get("large")
                    if not link:
                        continue
                    dl = client.get(link)
                    if dl.status_code == 200 and len(dl.content) > 20_000:
                        dest = out_dir / f"seg_{idx}_pexels.jpg"
                        dest.write_bytes(dl.content)
                        author = photo.get("photographer") or "Pexels Photographer"
                        purl = str(photo.get("url") or link)
                        return dest, "image", f"Pexels Photo {photo.get('id')} | {author} | Pexels | Pexels License", "Pexels License", purl
    except Exception as exc:
        logger.debug("Pexels search skipped: %s", exc)
    return None


def _search_pixabay(query: str, out_dir: Path, idx: int, settings: Settings) -> tuple[Path, str, str, str, str] | None:
    if not settings.pixabay_api_key:
        return None
    try:
        with httpx.Client(timeout=15.0, headers={"User-Agent": settings.user_agent}) as client:
            vresp = client.get(
                "https://pixabay.com/api/videos/",
                params={"key": settings.pixabay_api_key, "q": query[:100], "per_page": 3},
            )
            if vresp.status_code == 200:
                for hit in vresp.json().get("hits") or []:
                    vid_url = ((hit.get("videos") or {}).get("medium") or {}).get("url")
                    if not vid_url:
                        continue
                    dl = client.get(vid_url)
                    if dl.status_code == 200 and len(dl.content) > 50_000:
                        dest = out_dir / f"seg_{idx}_pixabay.mp4"
                        dest.write_bytes(dl.content)
                        user = str(hit.get("user") or "Pixabay Creator")
                        purl = str(hit.get("pageURL") or vid_url)
                        return dest, "video", f"Pixabay Video {hit.get('id')} | {user} | Pixabay | Pixabay License", "Pixabay License", purl

            presp = client.get(
                "https://pixabay.com/api/",
                params={"key": settings.pixabay_api_key, "q": query[:100], "image_type": "photo", "per_page": 3},
            )
            if presp.status_code == 200:
                for hit in presp.json().get("hits") or []:
                    img_url = hit.get("largeImageURL")
                    if not img_url:
                        continue
                    dl = client.get(img_url)
                    if dl.status_code == 200 and len(dl.content) > 20_000:
                        dest = out_dir / f"seg_{idx}_pixabay.jpg"
                        dest.write_bytes(dl.content)
                        user = str(hit.get("user") or "Pixabay Contributor")
                        purl = str(hit.get("pageURL") or img_url)
                        return dest, "image", f"Pixabay Photo {hit.get('id')} | {user} | Pixabay | Pixabay License", "Pixabay License", purl
    except Exception as exc:
        logger.debug("Pixabay search skipped: %s", exc)
    return None


def resolve_all_assets(
    job: ArchitectJob,
    actual_duration: float,
    work_dir: Path,
    settings: Settings,
) -> list[ResolvedAsset]:
    assets_dir = (work_dir / "assets").resolve()
    assets_dir.mkdir(parents=True, exist_ok=True)
    planned_total = sum(a.duration_sec for a in job.visual_assets) or actual_duration
    scale = actual_duration / planned_total

    tier_order = ["Exact", "Archive", "PD_CC", "Stock", "Symbolic", "Paid", "Graphics"]
    resolved: list[ResolvedAsset] = []

    for idx, asset in enumerate(job.visual_assets):
        seg_dur = max(2.0, round(asset.duration_sec * scale, 2))
        local_path: Path | None = None
        media_kind = "image"
        tasl, lic, proof = asset.TASL, asset.license, asset.license_proof
        tier, label, status = asset.fallback_tier, asset.on_screen_label, asset.verification_status
        checks = VerificationChecks(**asset.verification_checks.model_dump())

        start_idx = tier_order.index(asset.fallback_tier) if asset.fallback_tier in tier_order else 1
        for candidate_tier in tier_order[start_idx:]:
            if candidate_tier in {"Exact", "Paid"}:
                licensed = _search_licensed_drop(job.news_id, idx, settings)
                if licensed:
                    local_path, media_kind, tasl, lic, proof, actual_tier = licensed
                    tier = actual_tier
                    label = "None" if tier == "Exact" else "প্রতীকী ছবি"
                    break
            elif candidate_tier == "Archive":
                arch = _search_loc(asset.search_query, assets_dir, idx, settings) or _search_internet_archive(
                    asset.search_query, assets_dir, idx, settings
                )
                if arch:
                    local_path, tasl, lic, proof = arch
                    tier = "Archive"
                    label = "আর্কাইভ ফুটেজ"
                    break
            elif candidate_tier == "PD_CC":
                pd = _search_wikimedia(asset.search_query, assets_dir, idx, settings) or _search_dvids(
                    asset.search_query, assets_dir, idx, settings
                )
                if pd:
                    local_path, tasl, lic, proof = pd
                    tier = "PD_CC"
                    label = "আর্কাইভ ফুটেজ" if label == "None" else label
                    break
            elif candidate_tier in {"Stock", "Symbolic"}:
                stock = _search_pexels(asset.search_query, assets_dir, idx, settings) or _search_pixabay(
                    asset.search_query, assets_dir, idx, settings
                )
                if stock:
                    local_path, media_kind, tasl, lic, proof = stock
                    tier = candidate_tier
                    label = "প্রতীকী ছবি"
                    status = "FLAGGED"
                    break
            elif candidate_tier == "Graphics":
                break

        if local_path is not None:
            checks.EXIF = _run_exiftool(local_path) if media_kind == "image" else "N/A (video)"
            checks.C2PA = _run_c2patool(local_path)
            checks.reverse_search = _reverse_search_check(local_path, media_kind, assets_dir, idx, settings)
            if not checks.C2PA.startswith("C2PA_VERIFIED") or "MANUAL_REQUIRED" in checks.reverse_search:
                status = "FLAGGED"
            checks.contextual_match = "Metadata logged; weather/shadow/season verification queued"
        else:
            local_path = assets_dir / f"seg_{idx}_card.png"
            generate_fallback_card(asset, local_path, settings)
            media_kind = "image"
            tier = "Graphics"
            tasl = "BVAI Editorial Card | Banglar Voice | In-House | All Rights Reserved"
            lic = "In-House Broadcast Graphic"
            proof = f"job:{job.news_id}"
            label = "প্রতীকী ছবি" if label == "None" else label
            checks = VerificationChecks(
                EXIF="N/A (in-house graphic)",
                C2PA="N/A (in-house graphic)",
                reverse_search="N/A (in-house graphic)",
                contextual_match="Generated from verified script",
            )

        resolved.append(
            ResolvedAsset(
                segment=asset.segment,
                duration_sec=seg_dur,
                local_path=local_path.resolve(),
                media_kind=media_kind,
                headline_overlay_bn=asset.headline_overlay_bn,
                on_screen_label=label,
                source_credit_bn=asset.source_credit_bn,
                tasl=tasl,
                license=lic,
                license_proof=proof,
                fallback_tier=tier,
                verification_status=status,
                verification_checks=checks,
            )
        )

    diff = actual_duration - sum(r.duration_sec for r in resolved)
    resolved[-1].duration_sec = max(1.0, round(resolved[-1].duration_sec + diff, 3))
    return resolved
`;
}

export function buildCaptionBridgePy(): string {
  return `# src/caption_bridge.py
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
        "[Script Info]\\n"
        "ScriptType: v4.00+\\n"
        f"PlayResX: {w}\\n"
        f"PlayResY: {h}\\n"
        "WrapStyle: 2\\n"
        "ScaledBorderAndShadow: yes\\n\\n"
        "[V4+ Styles]\\n"
        "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, "
        "Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, "
        "Alignment, MarginL, MarginR, MarginV, Encoding\\n"
        f"Style: Default,Noto Sans Bengali,48,&H00FFFFFF,&H0037AFD4,&H000A1122,&H80000000,"
        f"-1,0,0,0,100,100,0,0,1,3,1,2,48,48,{margin_v},1\\n\\n"
        "[Events]\\n"
        "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\\n"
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
            karaoke_parts.append(f"{{\\\\k{dur_cs}}}{word}")
        events.append(f"Dialogue: 0,{_fmt_ass_time(start_t)},{_fmt_ass_time(end_t)},Default,,0,0,0,,{' '.join(karaoke_parts)}")
    ass_file.write_text(header + "\\n".join(events) + "\\n", encoding="utf-8")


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

    script_words = [w for w in re.split(r"\\s+", script_text.strip()) if w]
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
            m = re.search(r"\\((\\d+)%\\s+of words anchored\\)", proc.stdout)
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
`;
}

export function buildBroadcastRendererPy(): string {
  return `# src/broadcast_renderer.py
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
    lufs_matches = re.findall(r"I:\\s*(-?\\d+(?:\\.\\d+)?)\\s*LUFS", proc.stderr)
    tp_matches = re.findall(r"Peak:\\s*(-?\\d+(?:\\.\\d+)?)\\s*dBFS", proc.stderr)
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
`;
}

export function buildYoutubePublisherPy(): string {
  return `# src/youtube_publisher.py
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

    credits = "\\n".join(f"- {a.segment}: {a.tasl} [{a.on_screen_label}]" for a in assets)
    flag_note = (
        f"\\n[AUTO-FLAGGED FOR HUMAN VERIFICATION: {', '.join(blueprint.flag_reasons)}]\\n"
        if is_flagged
        else ""
    )
    description = (
        f"{blueprint.display_script_bn}\\n{flag_note}\\n"
        f"Audio QC: {render.integrated_lufs:.1f} LUFS | SHA-256: {render.sha256[:16]}\\n"
        f"Visual Credits (TASL):\\n{credits}"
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
`;
}

export function buildSupabaseBridgePy(): string {
  return `# src/supabase_bridge.py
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
`;
}

export function buildNotifierPy(): string {
  return `# src/notifier.py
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
    return re.sub(r"Bearer\\s+\\S+", "Bearer [REDACTED]", out, flags=re.IGNORECASE)


def send_telegram_alert(title: str, body_lines: list[str], settings: Settings) -> bool:
    if not settings.telegram_bot_token or not settings.telegram_channel_id:
        return False

    safe_title = html.escape(_redact(title, settings))
    safe_body = "\\n".join(html.escape(_redact(line, settings)) for line in body_lines)
    message = f"<b>{safe_title}</b>\\n{safe_body}"[:4000]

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
`;
}

export function buildOrchestratorPy(): string {
  return `# src/orchestrator.py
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
        fh.write(line.rstrip("\\n") + "\\n")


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
`;
}
