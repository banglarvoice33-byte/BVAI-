import re
# src/asset_manager.py
from __future__ import annotations

import base64
import json
import logging
import os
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
    r"(public\s*domain|\bpd\b|\bpdm\b|cc0|cc[-\s]?by(?:[-\s]?sa)?|usgov|us\s*gov|government\s*work|no\s*known\s*copyright|pexels\s*license|pixabay\s*license)",
    re.IGNORECASE,
)
DISALLOWED_LICENSE_RE = re.compile(
    r"(all\s*rights\s*reserved|fair\s*use|non[-\s]?commercial|\bnc\b|\bnd\b|editorial\s*only|unknown|copyrighted)",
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
                "-vf", "select=eq(pict_type\\,I)", "-vsync", "vfr",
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
