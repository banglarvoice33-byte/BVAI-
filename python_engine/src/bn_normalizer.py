# src/bn_normalizer.py
from __future__ import annotations

import re

BN_DIGITS = "০১২৩৪৫৬৭৮৯"
BN_TO_EN = str.maketrans(BN_DIGITS, "0123456789")

ONES_TO_99 = [
    "শূন্য", "এক", "দুই", "তিন", "চার", "পাঁচ", "ছয়", "সাত", "আট", "নয়",
    "দশ", "এগারো", "বারো", "তেরো", "চোদ্দ", "পনেরো", "ষোলো", "সতেরো", "আঠারো", "উনিশ",
    "বিশ", "একুশ", "বাইশ", "তেইশ", "চব্বিশ", "পঁচিশ", "ছাব্বিশ", "সাতাশ", "আটাশ", "ঊনত্রিশ",
    "ত্রিশ", "একত্রিশ", "বত্রিশ", "তেত্রিশ", "চৌত্রিশ", "পঁয়ত্রিশ", "ছত্রিশ", "সাঁইত্রিশ", "আটত্রিশ", "ঊনচল্লিশ",
    "চল্লিশ", "একচল্লিশ", "বিয়াল্লিশ", "তেতাল্লিশ", "চুয়াল্লিশ", "পঁয়তাল্লিশ", "ছেচল্লিশ", "সাতচল্লিশ", "আটচল্লিশ", "ঊনপঞ্চাশ",
    "পঞ্চাশ", "একান্ন", "বায়ান্ন", "তিপ্পান্ন", "চুয়ান্ন", "পঞ্চান্ন", "ছাপ্পান্ন", "সাতান্ন", "আটান্ন", "ঊনষাট",
    "ষাট", "একষট্টি", "বাষট্টি", "তেষট্টি", "চৌষট্টি", "পঁয়ষট্টি", "ছেষট্টি", "সাতষট্টি", "আটষট্টি", "ঊনসত্তর",
    "সত্তর", "একাত্তর", "বাহাত্তর", "তিয়াত্তর", "চুয়াত্তর", "পঁচাত্তর", "ছিয়াত্তর", "সাতাত্তর", "আটাত্তর", "ঊনআশি",
    "আশি", "একাশি", "বিরাশি", "তিরাশি", "চুয়াশি", "পঁচাশি", "ছিয়াশি", "সাতাশি", "আটাশি", "ঊননব্বই",
    "নব্বই", "একানব্বই", "বিরানব্বই", "তিরানব্বই", "চুরানব্বই", "পঁচানব্বই", "ছিয়ানব্বই", "সাতানব্বই", "আটানব্বই", "নিরানব্বই",
]

MONTHS_BN = {
    1: "জানুয়ারি", 2: "ফেব্রুয়ারি", 3: "মার্চ", 4: "এপ্রিল",
    5: "মে", 6: "জুন", 7: "জুলাই", 8: "আগস্ট",
    9: "সেপ্টেম্বর", 10: "অক্টোবর", 11: "নভেম্বর", 12: "ডিসেম্বর",
}

ABBREVIATIONS = {
    "ইউএন": "জাতিসংঘ",
    "UN": "জাতিসংঘ",
    "ডব্লিউএইচও": "বিশ্ব স্বাস্থ্য সংস্থা",
    "WHO": "বিশ্ব স্বাস্থ্য সংস্থা",
    "আইএমএফ": "আন্তর্জাতিক মুদ্রা তহবিল",
    "IMF": "আন্তর্জাতিক মুদ্রা তহবিল",
    "বিবিএস": "বাংলাদেশ পরিসংখ্যান ব্যুরো",
    "ড.": "ডক্টর",
    "মো.": "মোহাম্মদ",
}


def int_to_bn_words(n: int) -> str:
    if n < 0:
        return "মাইনাস " + int_to_bn_words(-n)
    if n < 100:
        return ONES_TO_99[n]
    if n < 1000:
        h, rem = divmod(n, 100)
        head = f"{ONES_TO_99[h]}শ"
        return head if rem == 0 else f"{head} {int_to_bn_words(rem)}"
    if n < 100_000:
        k, rem = divmod(n, 1000)
        head = f"{int_to_bn_words(k)} হাজার"
        return head if rem == 0 else f"{head} {int_to_bn_words(rem)}"
    if n < 10_000_000:
        lakh, rem = divmod(n, 100_000)
        head = f"{int_to_bn_words(lakh)} লাখ"
        return head if rem == 0 else f"{head}, {int_to_bn_words(rem)}"
    crore, rem = divmod(n, 10_000_000)
    head = f"{int_to_bn_words(crore)} কোটি"
    return head if rem == 0 else f"{head}, {int_to_bn_words(rem)}"


def normalize_bangla_for_tts(text: str) -> str:
    out = text.strip()
    out = out.replace("?", "।").replace("!", "।").replace('"', "").replace("“", "").replace("”", "")

    for k, v in ABBREVIATIONS.items():
        out = re.sub(rf"(?<!\w){re.escape(k)}(?!\w)", v, out)

    out = re.sub(r"৳\s*([\d০-৯]+(?:,[\d০-৯]+)*(?:\.[\d০-৯]+)?)", r"\1 টাকা", out)
    out = re.sub(r"\$\s*([\d০-৯]+(?:,[\d০-৯]+)*(?:\.[\d০-৯]+)?)", r"\1 মার্কিন ডলার", out)
    out = re.sub(r"([\d০-৯]+(?:\.[\d০-৯]+)?)\s*°\s*[Cc]", r"\1 ডিগ্রি সেলসিয়াস", out)
    out = re.sub(r"([\d০-৯]+(?:\.[\d০-৯]+)?)\s*°\s*[Ff]", r"\1 ডিগ্রি ফারেনহাইট", out)
    out = re.sub(r"([\d০-৯]+(?:\.[\d০-৯]+)?)\s*কি\.?মি\.?", r"\1 কিলোমিটার", out)

    def _iso_date_repl(m: re.Match[str]) -> str:
        y = int(m.group(1).translate(BN_TO_EN))
        mo = int(m.group(2).translate(BN_TO_EN))
        d = int(m.group(3).translate(BN_TO_EN))
        if 1 <= d <= 31 and 1 <= mo <= 12:
            return f"{int_to_bn_words(d)} {MONTHS_BN[mo]} {int_to_bn_words(y)}"
        return m.group(0)

    out = re.sub(r"([\d০-৯]{4})[/\-]([\d০-৯]{1,2})[/\-]([\d০-৯]{1,2})", _iso_date_repl, out)

    def _dmy_date_repl(m: re.Match[str]) -> str:
        d = int(m.group(1).translate(BN_TO_EN))
        mo = int(m.group(2).translate(BN_TO_EN))
        y = int(m.group(3).translate(BN_TO_EN))
        if 1 <= d <= 31 and 1 <= mo <= 12:
            return f"{int_to_bn_words(d)} {MONTHS_BN[mo]} {int_to_bn_words(y)}"
        return m.group(0)

    out = re.sub(r"([\d০-৯]{1,2})[/\-]([\d০-৯]{1,2})[/\-]([\d০-৯]{4})", _dmy_date_repl, out)

    def _pct_repl(m: re.Match[str]) -> str:
        num = m.group(1).translate(BN_TO_EN)
        if "." in num:
            left, right = num.split(".", 1)
            right_words = " ".join(ONES_TO_99[int(c)] for c in right if c.isdigit())
            return f"{int_to_bn_words(int(left))} দশমিক {right_words} শতাংশ"
        return f"{int_to_bn_words(int(num))} শতাংশ"

    out = re.sub(r"([\d০-৯]+(?:\.[\d০-৯]+)?)\s*%", _pct_repl, out)

    def _num_repl(m: re.Match[str]) -> str:
        raw = m.group(0).replace(",", "").translate(BN_TO_EN)
        if "." in raw:
            left, right = raw.split(".", 1)
            if not left or not right:
                return m.group(0)
            right_words = " ".join(ONES_TO_99[int(c)] for c in right if c.isdigit())
            return f"{int_to_bn_words(int(left))} দশমিক {right_words}"
        if len(raw) >= 10:
            return " ".join(ONES_TO_99[int(c)] for c in raw if c.isdigit())
        return int_to_bn_words(int(raw))

    out = re.sub(r"[\d০-৯]+(?:,[\d০-৯]+)*(?:\.[\d০-৯]+)?", _num_repl, out)
    return re.sub(r"\s+", " ", out).strip()


def _canonical_number_tokens(text: str) -> set[str]:
    cleaned = re.sub(r"সূত্র\s*:.*$", "", text, flags=re.MULTILINE)
    cleaned = re.sub(r"https?://\S+", "", cleaned)
    ascii_digits = cleaned.translate(BN_TO_EN).replace(",", "")
    return set(re.findall(r"\d+", ascii_digits))


def missing_source_numbers(output_text: str, source_text: str) -> list[str]:
    src_nums = _canonical_number_tokens(source_text)
    out_nums = _canonical_number_tokens(output_text)
    return sorted(n for n in out_nums if n not in src_nums)


def count_words(text: str) -> int:
    return len([w for w in re.split(r"\s+", text.strip()) if w])
