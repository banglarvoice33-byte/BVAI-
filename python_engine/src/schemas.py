# src/schemas.py
from __future__ import annotations

import re
from pathlib import Path
from typing import Literal
from pydantic import BaseModel, Field, field_validator, model_validator

SEGMENT_RE = re.compile(r"^(\d{2}):(\d{2})-(\d{2}):(\d{2})$")


def parse_mmss(mmss: str) -> int:
    m = re.match(r"^(\d{2}):(\d{2})$", mmss.strip())
    if not m:
        raise ValueError(f"Invalid MM:SS timestamp: {mmss}")
    return int(m.group(1)) * 60 + int(m.group(2))


class VerificationChecks(BaseModel):
    EXIF: str = "N/A"
    C2PA: str = "N/A"
    reverse_search: str = "MANUAL_REQUIRED"
    contextual_match: str = "Pending human review"


class VisualAsset(BaseModel):
    segment: str
    fallback_tier: Literal["Exact", "Archive", "PD_CC", "Stock", "Symbolic", "Paid", "Graphics"]
    search_query: str = Field(min_length=2)
    source: str = Field(min_length=2)
    license: str = Field(min_length=2)
    license_proof: str = Field(min_length=2)
    TASL: str = Field(min_length=5)
    visual_type: Literal["Video", "Image", "Graphic"]
    headline_overlay_bn: str = Field(max_length=90)
    on_screen_label: Literal["None", "আর্কাইভ ফুটেজ", "প্রতীকী ছবি", "পুনর্নির্মিত দৃশ্য"]
    source_credit_bn: str = Field(min_length=3, max_length=65)
    verification_status: Literal["VERIFIED", "FLAGGED"]
    verification_checks: VerificationChecks
    motion_grade: str = "Slow Ken Burns 1.07x · Clean HDR"

    @field_validator("segment")
    @classmethod
    def check_segment(cls, v: str) -> str:
        m = SEGMENT_RE.match(v.strip())
        if not m:
            raise ValueError(f"segment must be MM:SS-MM:SS, got {v!r}")
        start = int(m.group(1)) * 60 + int(m.group(2))
        end = int(m.group(3)) * 60 + int(m.group(4))
        if end <= start:
            raise ValueError(f"segment end must be > start: {v!r}")
        return v.strip()

    @property
    def duration_sec(self) -> int:
        a, b = self.segment.split("-")
        return parse_mmss(b) - parse_mmss(a)


class PronunciationEntry(BaseModel):
    term: str
    phonetic_bn: str


DEFAULT_BRAND_KIT = {
    "primary_bg": "#080F20",
    "accent_gold": "#D4AF37",
    "accent_red": "#CC0000",
    "display_font": "Noto Sans Bengali Bold",
    "micro_font": "Noto Sans Bengali Regular",
    "motion_duration_sec": "0.45s ease-out",
    "logo_rule": "Top-left fixed safe zone + final 4s signature end-card",
}


class ArchitectJob(BaseModel):
    news_id: str
    pipeline_status: Literal["READY", "FLAGGED"]
    duration_sec: int = Field(ge=15, le=90)
    word_count: int = Field(ge=30, le=220)
    title_bn: str = Field(min_length=6, max_length=120)
    spoken_script_bn: str = Field(min_length=40)
    display_script_bn: str = Field(min_length=40)
    pronunciation_guide: list[PronunciationEntry] = Field(default_factory=list)
    visual_assets: list[VisualAsset] = Field(min_length=1, max_length=8)
    flag_reasons: list[str] = Field(default_factory=list)
    brand_kit: dict[str, str] = Field(default_factory=lambda: dict(DEFAULT_BRAND_KIT))

    @model_validator(mode="after")
    def validate_timeline_and_flags(self) -> "ArchitectJob":
        total_seg = sum(a.duration_sec for a in self.visual_assets)
        if abs(total_seg - self.duration_sec) > 8:
            raise ValueError(
                f"visual_assets total ({total_seg}s) diverges from duration_sec ({self.duration_sec}s)"
            )
        if any(a.verification_status == "FLAGGED" for a in self.visual_assets):
            self.pipeline_status = "FLAGGED"
        return self


class ResolvedAsset(BaseModel):
    segment: str
    duration_sec: float
    local_path: Path
    media_kind: Literal["image", "video"]
    headline_overlay_bn: str
    on_screen_label: Literal["None", "আর্কাইভ ফুটেজ", "প্রতীকী ছবি", "পুনর্নির্মিত দৃশ্য"]
    source_credit_bn: str
    tasl: str
    license: str
    license_proof: str
    fallback_tier: str
    verification_status: Literal["VERIFIED", "FLAGGED"]
    verification_checks: VerificationChecks


class RenderResult(BaseModel):
    mp4_path: Path
    sha256: str
    size_bytes: int
    duration_sec: float
    width: int
    height: int
    integrated_lufs: float
    true_peak_dbtp: float
    caption_anchored_ratio: float | None = None


class PublishOutcome(BaseModel):
    youtube_video_id: str | None = None
    youtube_url: str | None = None
    youtube_privacy: str | None = None
    supabase_video_id: str | None = None
    review_status: str = "needs_review"
