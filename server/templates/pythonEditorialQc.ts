/**
 * Phase 3 — Pydantic v2 AI Editorial Quality Gate, Numeral Auto-Remediation,
 * Defamation/Neutrality Risk Classifier & NewsArticle JSON-LD Generator.
 * Target: bvai-vps-pipeline/src/editorial_qc.py
 */

export function buildEditorialQcPy(): string {
  return `# src/editorial_qc.py
from __future__ import annotations

import json
import re
from datetime import datetime, timezone
from pathlib import Path
from typing import TYPE_CHECKING, Any, Literal
from pydantic import BaseModel, ConfigDict, Field

if TYPE_CHECKING:
    from src.schemas import ArchitectJob, RenderResult, ResolvedAsset

BN_TRANSLATE = str.maketrans("0123456789", "০১২৩৪৫৬৭৮৯")
EN_TRANSLATE = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")

SENSATIONAL_WORDS_BN = (
    "অবিশ্বাস্য",
    "তোলপাড়",
    "বিস্ফোরক",
    "ভয়ংকর চক্রান্ত",
    "চমকে ওঠার মতো",
    "হৈচৈ",
    "কাপিয়ে দিল",
)

DEFAMATION_TERMS_BN = (
    "দুর্নীতিবাজ",
    "চোর",
    "খুনি",
    "সন্ত্রাসী",
    "প্রতারক",
    "দেশদ্রোহী",
    "লুটেরা",
    "দালাল",
    "অবৈধভাবে হাতিয়ে",
)

DEFAMATION_TERMS_EN = (
    "corrupt",
    "thief",
    "murderer",
    "terrorist",
    "fraudster",
    "traitor",
)

ATTRIBUTION_MARKERS = (
    "অভিযোগ",
    "মামলা",
    "বলেছে",
    "জানিয়েছে",
    "দাবি করেছে",
    "সূত্রে",
    "আদালত",
    "প্রতিবেদন অনুযায়ী",
    "allegedly",
    "alleged",
    "according to",
    "charged with",
    "court filing",
)

SENSATIONAL_PUNCT_RE = re.compile(r"[!?]{1,}")

# Protected spans that must NEVER have their numerals altered during locale remediation
PROTECTED_SPAN_RE = re.compile(
    r"(https?://[^\\s]+|\`[^\`]+\`|<[^>]+>|"
    r"\\b(?:COVID-19|G20|G7|GDP|F-16|AK-47|IPv[46]|B2B|B2C|[345]G|HTTP/?[123]|UTF-8|ISO-\\d+|[A-Z]{1,4}-?\\d+[A-Z0-9-]*)\\b)"
)


class JsonLdAuthor(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    type: Literal["Organization", "Person"] = Field(alias="@type", default="Organization")
    name: str = Field(min_length=1)


class JsonLdLogo(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    type: Literal["ImageObject"] = Field(alias="@type", default="ImageObject")
    url: str = Field(min_length=1)


class JsonLdPublisher(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    type: Literal["NewsMediaOrganization"] = Field(alias="@type", default="NewsMediaOrganization")
    name: str = Field(default="বাংলার ভয়েস", min_length=1)
    alternateName: str = "Banglar Voice"
    logo: JsonLdLogo


class JsonLdWebPage(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    type: Literal["WebPage"] = Field(alias="@type", default="WebPage")
    id: str = Field(alias="@id", min_length=1)


class NewsArticleJsonLd(BaseModel):
    model_config = ConfigDict(extra="forbid", populate_by_name=True)
    context: Literal["https://schema.org"] = Field(alias="@context", default="https://schema.org")
    type: Literal["NewsArticle"] = Field(alias="@type", default="NewsArticle")
    headline: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1)
    inLanguage: Literal["bn-BD", "en-US"] = "bn-BD"
    datePublished: str
    articleSection: str = Field(min_length=1)
    author: JsonLdAuthor
    publisher: JsonLdPublisher
    mainEntityOfPage: JsonLdWebPage


class DigitRemediationEntry(BaseModel):
    model_config = ConfigDict(extra="forbid")
    field: str
    original: str
    normalized: str
    context_snippet: str


class RiskAssessment(BaseModel):
    model_config = ConfigDict(extra="forbid")
    risk_score: int = Field(ge=0, le=100)
    risk_level: Literal["low", "medium", "high", "critical"]
    defamation_hits: list[str] = Field(default_factory=list)
    sensational_hits: list[str] = Field(default_factory=list)
    unverified_claims: list[str] = Field(default_factory=list)
    flagged_segments: list[str] = Field(default_factory=list)
    route_to_fact_check: bool = False


class FactCheckLogHandoff(BaseModel):
    model_config = ConfigDict(extra="forbid")
    claim_text: str
    verdict: Literal["verified", "disputed", "needs_context", "unverified"] = "needs_context"
    confidence_score: int = Field(ge=0, le=100)
    evidence_urls: list[str] = Field(default_factory=list)
    exif_status: str = "NOT_CHECKED"
    c2pa_status: str = "NO_MANIFEST"
    reverse_search_status: str = "MANUAL_REQUIRED"
    notes: str = ""


class EditorialQcReport(BaseModel):
    model_config = ConfigDict(extra="forbid")
    passed: bool
    tone_neutrality_score: int = Field(ge=0, le=100)
    fact_consistency_score: int = Field(ge=0, le=100)
    locale: Literal["bn", "en"] = "bn"
    auto_remediated: bool = False
    remediated_title_bn: str
    remediated_display_script_bn: str
    remediated_spoken_script_bn: str
    digit_remediation_log: list[DigitRemediationEntry] = Field(default_factory=list)
    risk_assessment: RiskAssessment
    fact_check_log_payload: FactCheckLogHandoff | None = None
    seo_title: str = Field(max_length=70)
    seo_description: str = Field(max_length=160)
    flags: list[str] = Field(default_factory=list)
    news_article_jsonld: NewsArticleJsonLd
    qc_fallback_used: bool = False


class EditorialQcSidecar(BaseModel):
    model_config = ConfigDict(extra="forbid")
    report: EditorialQcReport
    video_sha256: str
    integrated_lufs: float
    duration_sec: float
    correlation_id: str = "-"


def _extract_digits(text: str) -> set[str]:
    cleaned = PROTECTED_SPAN_RE.sub(" ", text)
    normalized = cleaned.translate(EN_TRANSLATE)
    return set(re.findall(r"\\d+(?:[.,]\\d+)?", normalized))


def remediate_locale_numerals(
    text: str,
    field_name: str,
    locale: Literal["bn", "en"] = "bn",
    auto_remediate: bool = True,
) -> tuple[str, list[DigitRemediationEntry]]:
    if not text or not auto_remediate:
        return text, []

    protected_tokens: list[str] = []

    def _mask(match: re.Match[str]) -> str:
        idx = len(protected_tokens)
        protected_tokens.append(match.group(0))
        return f"__BVAI_PROT_{idx}__"

    masked = PROTECTED_SPAN_RE.sub(_mask, text)
    pattern = re.compile(r"[0-9]+(?:[.,][0-9]+)*" if locale == "bn" else r"[০-৯]+(?:[.,][০-৯]+)*")
    tr_table = BN_TRANSLATE if locale == "bn" else EN_TRANSLATE

    entries: list[DigitRemediationEntry] = []

    def _replace_num(m: re.Match[str]) -> str:
        orig = m.group(0)
        norm = orig.translate(tr_table)
        if orig != norm:
            start = max(0, m.start() - 18)
            end = min(len(masked), m.end() + 18)
            entries.append(
                DigitRemediationEntry(
                    field=field_name,
                    original=orig,
                    normalized=norm,
                    context_snippet=masked[start:end].strip(),
                )
            )
        return norm

    remediated_masked = pattern.sub(_replace_num, masked)

    def _unmask(match: re.Match[str]) -> str:
        idx = int(match.group(1))
        return protected_tokens[idx]

    restored = re.sub(r"__BVAI_PROT_(\\d+)__", _unmask, remediated_masked)
    return restored, entries


def _classify_risk(
    title: str,
    script: str,
    unverified_nums: list[str],
    assets: list[ResolvedAsset],
) -> tuple[RiskAssessment, int]:
    combined = f"{title} {script}"
    sentences = [s.strip() for s in re.split(r"[।.!?]+", combined) if s.strip()]

    sensational_hits: list[str] = [w for w in SENSATIONAL_WORDS_BN if w in combined]
    defamation_hits: list[str] = []
    flagged_segments: list[str] = []
    risk_score = 0
    tone_score = 98

    if SENSATIONAL_PUNCT_RE.search(combined):
        tone_score -= 18
        risk_score += 12

    if sensational_hits:
        tone_score -= min(30, 10 * len(sensational_hits))
        risk_score += min(30, 10 * len(sensational_hits))

    for sent in sentences:
        lowered = sent.lower()
        has_attr = any(marker in sent or marker in lowered for marker in ATTRIBUTION_MARKERS)
        for term in (*DEFAMATION_TERMS_BN, *DEFAMATION_TERMS_EN):
            if term in sent or term in lowered:
                defamation_hits.append(term)
                if has_attr:
                    risk_score += 8
                else:
                    risk_score += 28
                    tone_score -= 16
                    flagged_segments.append(sent[:140])

    unverified_claims: list[str] = []
    if unverified_nums:
        unverified_claims.append(f"Unmatched numerals: {', '.join(unverified_nums[:5])}")
        risk_score += min(30, 12 * len(unverified_nums))

    if any(a.verification_status == "FLAGGED" for a in assets):
        risk_score += 15
        for a in assets:
            if a.verification_status == "FLAGGED":
                flagged_segments.append(f"{a.segment}: {a.fallback_tier}")

    risk_score = max(0, min(100, risk_score))
    tone_score = max(0, min(100, tone_score))

    if risk_score >= 65:
        risk_level: Literal["low", "medium", "high", "critical"] = "critical"
    elif risk_score >= 35:
        risk_level = "high"
    elif risk_score >= 15:
        risk_level = "medium"
    else:
        risk_level = "low"

    route_to_fact_check = risk_score >= 35 or tone_score < 70
    assessment = RiskAssessment(
        risk_score=risk_score,
        risk_level=risk_level,
        defamation_hits=list(dict.fromkeys(defamation_hits)),
        sensational_hits=list(dict.fromkeys(sensational_hits)),
        unverified_claims=unverified_claims,
        flagged_segments=list(dict.fromkeys(flagged_segments))[:8],
        route_to_fact_check=route_to_fact_check,
    )
    return assessment, tone_score


def evaluate_editorial_quality(
    article: dict[str, Any],
    blueprint: ArchitectJob,
    assets: list[ResolvedAsset],
    site_url: str = "https://banglarvoice24news.com",
    locale: Literal["bn", "en"] = "bn",
    auto_remediate: bool = True,
) -> EditorialQcReport:
    source_text = " ".join(
        str(article.get(k) or "") for k in ("title_bn", "title_en", "excerpt_bn", "content_bn")
    )

    remediated_title, log_title = remediate_locale_numerals(
        blueprint.title_bn, "title_bn", locale=locale, auto_remediate=auto_remediate
    )
    remediated_display, log_display = remediate_locale_numerals(
        blueprint.display_script_bn, "display_script_bn", locale=locale, auto_remediate=auto_remediate
    )
    remediated_spoken, log_spoken = remediate_locale_numerals(
        blueprint.spoken_script_bn, "spoken_script_bn", locale=locale, auto_remediate=auto_remediate
    )
    remediation_log = [*log_title, *log_display, *log_spoken]

    flags: list[str] = list(blueprint.flag_reasons)
    source_nums = _extract_digits(source_text)
    script_nums = _extract_digits(remediated_display)
    unverified_nums = sorted(n for n in script_nums if n not in source_nums and len(n) >= 2)
    fact_score = 100
    if unverified_nums:
        fact_score -= min(45, 15 * len(unverified_nums))
        flags.append(f"FACT_UNMATCHED_NUMBERS:{','.join(unverified_nums[:4])}")

    if any(a.verification_status == "FLAGGED" for a in assets):
        fact_score = min(fact_score, 80)

    risk_assessment, tone_score = _classify_risk(remediated_title, remediated_display, unverified_nums, assets)
    if risk_assessment.sensational_hits:
        flags.append("TONE_CALIBRATION_REVIEW")
    if SENSATIONAL_PUNCT_RE.search(f"{remediated_title} {remediated_display}"):
        flags.append("TONE_SENSATIONAL_PUNCTUATION")
    if risk_assessment.defamation_hits:
        flags.append("DEFAMATION_RISK_REVIEW")
    if risk_assessment.route_to_fact_check:
        flags.append("ROUTE_TO_FACT_CHECK_LOGS")

    slug = str(article.get("slug") or blueprint.news_id).strip()
    base = site_url.rstrip("/")
    seo_title = remediated_title.strip()[:70]
    seo_description = re.sub(r"\\s+", " ", remediated_display.strip())[:155]
    published_iso = str(article.get("source_published_at") or datetime.now(timezone.utc).isoformat())

    json_ld = NewsArticleJsonLd(
        headline=remediated_title.strip()[:200],
        description=seo_description or remediated_title.strip(),
        inLanguage="en-US" if locale == "en" else "bn-BD",
        datePublished=published_iso,
        articleSection=str(article.get("category") or "News"),
        author=JsonLdAuthor(name=str(article.get("source_name") or "বাংলার ভয়েস ডেস্ক")),
        publisher=JsonLdPublisher(name="বাংলার ভয়েস", logo=JsonLdLogo(url=f"{base}/banglar-voice-logo.png")),
        mainEntityOfPage=JsonLdWebPage(**{"@id": f"{base}/article/{slug}"}),
    )

    dedup_flags = list(dict.fromkeys(flags))
    passed = (
        tone_score >= 70
        and fact_score >= 70
        and not risk_assessment.route_to_fact_check
        and blueprint.pipeline_status != "FLAGGED"
    )

    handoff: FactCheckLogHandoff | None = None
    if risk_assessment.route_to_fact_check or not passed:
        source_url = str(article.get("source_url") or "").strip()
        first_checks = assets[0].verification_checks if assets else None
        handoff = FactCheckLogHandoff(
            claim_text=(risk_assessment.flagged_segments[0] if risk_assessment.flagged_segments else remediated_title)[:480],
            verdict="disputed" if risk_assessment.risk_level == "critical" else "needs_context",
            confidence_score=min(fact_score, tone_score),
            evidence_urls=[source_url] if source_url.startswith("http") else [],
            exif_status=first_checks.EXIF if first_checks else "NOT_CHECKED",
            c2pa_status=first_checks.C2PA if first_checks else "NO_MANIFEST",
            reverse_search_status=first_checks.reverse_search if first_checks else "MANUAL_REQUIRED",
            notes=f"risk_level={risk_assessment.risk_level}; flags={','.join(dedup_flags[:5])}",
        )

    return EditorialQcReport(
        passed=passed,
        tone_neutrality_score=tone_score,
        fact_consistency_score=max(0, fact_score),
        locale=locale,
        auto_remediated=len(remediation_log) > 0,
        remediated_title_bn=remediated_title,
        remediated_display_script_bn=remediated_display,
        remediated_spoken_script_bn=remediated_spoken,
        digit_remediation_log=remediation_log,
        risk_assessment=risk_assessment,
        fact_check_log_payload=handoff,
        seo_title=seo_title,
        seo_description=seo_description,
        flags=dedup_flags,
        news_article_jsonld=json_ld,
        qc_fallback_used=False,
    )


def build_timeout_fallback_qc_report(
    article: dict[str, Any],
    blueprint: ArchitectJob,
    reason: str = "QC stage timed out",
    site_url: str = "https://banglarvoice24news.com",
) -> EditorialQcReport:
    slug = str(article.get("slug") or blueprint.news_id).strip()
    base = site_url.rstrip("/")
    seo_title = blueprint.title_bn.strip()[:70]
    seo_desc = re.sub(r"\\s+", " ", blueprint.display_script_bn.strip())[:155]
    published_iso = str(article.get("source_published_at") or datetime.now(timezone.utc).isoformat())

    json_ld = NewsArticleJsonLd(
        headline=blueprint.title_bn.strip()[:200],
        description=seo_desc or seo_title,
        inLanguage="bn-BD",
        datePublished=published_iso,
        articleSection=str(article.get("category") or "News"),
        author=JsonLdAuthor(name=str(article.get("source_name") or "বাংলার ভয়েস ডেস্ক")),
        publisher=JsonLdPublisher(name="বাংলার ভয়েস", logo=JsonLdLogo(url=f"{base}/banglar-voice-logo.png")),
        mainEntityOfPage=JsonLdWebPage(**{"@id": f"{base}/article/{slug}"}),
    )
    return EditorialQcReport(
        passed=False,
        tone_neutrality_score=50,
        fact_consistency_score=50,
        locale="bn",
        auto_remediated=False,
        remediated_title_bn=blueprint.title_bn,
        remediated_display_script_bn=blueprint.display_script_bn,
        remediated_spoken_script_bn=blueprint.spoken_script_bn,
        digit_remediation_log=[],
        risk_assessment=RiskAssessment(
            risk_score=50,
            risk_level="high",
            flagged_segments=[reason[:140]],
            route_to_fact_check=True,
        ),
        fact_check_log_payload=FactCheckLogHandoff(
            claim_text=blueprint.title_bn[:480],
            verdict="needs_context",
            confidence_score=50,
            notes=f"QC_STAGE_FALLBACK:{reason[:200]}",
        ),
        seo_title=seo_title,
        seo_description=seo_desc,
        flags=list(dict.fromkeys([*blueprint.flag_reasons, "QC_STAGE_TIMEOUT_FALLBACK", "ROUTE_TO_FACT_CHECK_LOGS"])),
        news_article_jsonld=json_ld,
        qc_fallback_used=True,
    )


def write_editorial_sidecar(
    report: EditorialQcReport,
    render: RenderResult,
    out_path: Path,
    correlation_id: str = "-",
) -> Path:
    sidecar = EditorialQcSidecar(
        report=report,
        video_sha256=render.sha256,
        integrated_lufs=render.integrated_lufs,
        duration_sec=render.duration_sec,
        correlation_id=correlation_id,
    )
    out_path.write_text(
        json.dumps(sidecar.model_dump(mode="json", by_alias=True), ensure_ascii=False, indent=2),
        encoding="utf-8",
    )
    return out_path
`;
}
