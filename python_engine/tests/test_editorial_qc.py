# tests/test_editorial_qc.py
from __future__ import annotations

import time
import unittest
from types import SimpleNamespace

from src.editorial_qc import (
    build_timeout_fallback_qc_report,
    evaluate_editorial_quality,
    remediate_locale_numerals,
)
from src.orchestrator import _run_qc_with_fallback, retry_with_backoff


class EditorialQcHardeningTests(unittest.TestCase):
    def test_numeral_auto_remediation_preserves_urls_code_and_proper_nouns(self) -> None:
        raw = "২০২৬ সালে GDP 6.5% এবং 5G নেটওয়ার্ক https://example.org/report/2026 ও `PORT=8080` চালু হয়েছে, বাজেট 1250 কোটি টাকা।"
        remediated, log = remediate_locale_numerals(raw, "display_script_bn", locale="bn", auto_remediate=True)

        self.assertIn("https://example.org/report/2026", remediated)
        self.assertIn("`PORT=8080`", remediated)
        self.assertIn("5G", remediated)
        self.assertIn("১২৫০", remediated)
        self.assertIn("৬.৫", remediated)
        self.assertTrue(any(entry.original == "1250" and entry.normalized == "১২৫০" for entry in log))

    def test_defamation_classifier_flags_unattributed_accusations_only(self) -> None:
        unattributed_bp = SimpleNamespace(
            news_id="qc-defam-1",
            title_bn="স্থানীয় ঠিকাদার চোর ও দুর্নীতিবাজ",
            display_script_bn="তিনি সরাসরি অর্থ আত্মসাৎ করেছেন এবং তিনি একজন প্রতারক।",
            spoken_script_bn="তিনি সরাসরি অর্থ আত্মসাৎ করেছেন এবং তিনি একজন প্রতারক।",
            flag_reasons=[],
            pipeline_status="READY",
        )
        article = {
            "slug": "qc-defam-1",
            "title_bn": "স্থানীয় ঠিকাদার সংক্রান্ত প্রতিবেদন",
            "excerpt_bn": "তদন্ত চলছে।",
            "source_url": "https://example.org/investigation",
            "source_name": "বাংলার ভয়েস ডেস্ক",
            "source_published_at": "2026-12-14T00:00:00Z",
        }
        report = evaluate_editorial_quality(article, unattributed_bp, [SimpleNamespace(verification_status="VERIFIED", verification_checks=SimpleNamespace(EXIF="OK", C2PA="OK", reverse_search="OK"))])

        self.assertFalse(report.passed)
        self.assertTrue(report.risk_assessment.route_to_fact_check)
        self.assertIn("DEFAMATION_RISK_REVIEW", report.flags)
        self.assertIsNotNone(report.fact_check_log_payload)

    def test_timeout_fallback_and_retry_with_backoff(self) -> None:
        attempts = {"count": 0}

        @retry_with_backoff(max_attempts=3, base_delay=0.01, max_delay=0.02)
        def flaky() -> str:
            attempts["count"] += 1
            if attempts["count"] < 2:
                raise RuntimeError("transient network hiccup")
            return "recovered"

        self.assertEqual(flaky(), "recovered")
        self.assertEqual(attempts["count"], 2)

        bp = SimpleNamespace(
            news_id="timeout-1",
            title_bn="অর্থনীতি প্রতিবেদন ২০২৬",
            display_script_bn="বাজেট ঘোষণা।",
            spoken_script_bn="বাজেট ঘোষণা।",
            flag_reasons=[],
            pipeline_status="READY",
        )
        fallback = build_timeout_fallback_qc_report({"slug": "timeout-1"}, bp, reason="simulated timeout")
        self.assertFalse(fallback.passed)
        self.assertTrue(fallback.qc_fallback_used)
        self.assertIn("QC_STAGE_TIMEOUT_FALLBACK", fallback.flags)


if __name__ == "__main__":
    unittest.main()
