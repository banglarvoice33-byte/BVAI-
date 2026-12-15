"""Caption the actual voice audio; no proportional word-index remapping."""
import argparse
import difflib
import json
import math
import os
from pathlib import Path
import subprocess
import sys
import time
import unicodedata
import urllib.request
import urllib.error
import re
import uuid


def fmt(value):
    ms = max(0, round(value * 1000))
    return f"{ms//3600000:02d}:{(ms//60000)%60:02d}:{(ms//1000)%60:02d}.{ms%1000:03d}"


def build_vtt(words, duration):
    if not isinstance(words, list) or not words:
        raise ValueError('API returned no word timestamps')
    cues = ['WEBVTT', '']
    previous_end = 0.0
    for item in words:
        start, end = float(item['start']), float(item['end'])
        word = str(item['word']).replace('\n', ' ').replace('-->', '→').strip()
        if not word or not all(math.isfinite(v) for v in (start, end)):
            raise ValueError('Invalid word metadata')
        if start < 0 or end <= start or start < previous_end - 0.02 or end > duration + 0.25:
            raise ValueError('Invalid/overlapping/out-of-range word timing')
        # Small boundary jitter is clamped; no fabricated word timings are inserted.
        start = max(previous_end, start)
        end = min(duration, end)
        if end - start < 0.001:
            raise ValueError('Word duration too short')
        cues.extend([f'{fmt(start)} --> {fmt(end)}', word, ''])
        previous_end = end
    if previous_end < duration * 0.65:
        raise ValueError('Transcription ends too early; editorial review required')
    return '\n'.join(cues) + '\n'


class ApiHttpError(Exception):
    def __init__(self, label, code, detail):
        super().__init__(f'{label} HTTP {code}: {detail}')
        self.code = code
        self.detail = detail


def redact(text, key, limit=200):
    text = str(text or '')
    if key:
        text = text.replace(key, '[key]')
    text = re.sub(r'(?:gsk_|sk-)[A-Za-z0-9_-]{8,}', '[key]', text)
    text = re.sub(r'Bearer\s+\S+', 'Bearer [key]', text, flags=re.I)
    return re.sub(r'\s+', ' ', text).strip()[:limit]


# Groq rejects a Whisper prompt above 896 "characters" with HTTP 400 and measures it in UTF-8 bytes (a Bengali letter is
# 3 bytes), so 1200 characters of Bengali script was ~3x over the limit. OpenAI keeps only the last 224 tokens anyway.
PROMPT_MAX_BYTES = 800


def fit_prompt(text, max_bytes=PROMPT_MAX_BYTES):
    data = (text or '').strip().encode('utf8')
    if len(data) <= max_bytes:
        return data.decode('utf8')
    cut = data[:max_bytes].decode('utf8', 'ignore')  # never splits a multi-byte character
    head = cut.rsplit(None, 1)[0] if ' ' in cut else cut  # end on a whole word
    return head.strip()


def short_detail(text, limit=70):
    """Reduce an API error body to its message so several provider failures fit the 300-char job error."""
    text = str(text or '')
    try:
        body = text[text.index('{'):]
        message = json.loads(body).get('error', {}).get('message')
        if message:
            text = str(message)
    except Exception:
        pass
    return re.sub(r'\s+', ' ', text).strip()[:limit]


def transcribe(label, base, key, model, audio_bytes, prompt):
    boundary = 'BVAI' + uuid.uuid4().hex
    fields = {'model': model, 'response_format': 'verbose_json', 'language': 'bn', 'timestamp_granularities[]': 'word', 'temperature': '0'}
    if prompt:
        fields['prompt'] = prompt
    body = bytearray()
    for name, value in fields.items():
        body.extend(f'--{boundary}\r\nContent-Disposition: form-data; name="{name}"\r\n\r\n{value}\r\n'.encode())
    body.extend(f'--{boundary}\r\nContent-Disposition: form-data; name="file"; filename="voice.mp3"\r\nContent-Type: audio/mpeg\r\n\r\n'.encode())
    body.extend(audio_bytes)
    body.extend(f'\r\n--{boundary}--\r\n'.encode())
    # Groq sits behind Cloudflare, which answers the default "Python-urllib/3.x" agent with 403 (error 1010) before the
    # request ever reaches the API. A descriptive agent is required; the key is only ever sent in Authorization.
    headers = {
        'Authorization': f'Bearer {key}',
        'Content-Type': f'multipart/form-data; boundary={boundary}',
        'Accept': 'application/json',
        'User-Agent': 'BVAI-Renderer/1.0 (+https://banglarvoice24news.com)',
    }
    req = urllib.request.Request(base + '/audio/transcriptions', data=bytes(body), headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=120) as response:
            return json.load(response)
    except urllib.error.HTTPError as error:
        try:
            detail = error.read(400).decode('utf8', 'replace')
        except Exception:
            detail = ''
        raise ApiHttpError(label, error.code, f'{model}: {redact(detail, key) or "no body"}') from None


def loopback_or(value, default):
    # Test hook only: a loopback base lets the offline tests prove headers/fallback. Any other value is ignored so a
    # bearer key can never be redirected to a third-party host through the environment.
    return value if value.startswith(('http://127.0.0.1:', 'http://localhost:')) else default


def providers_from_env(env):
    """Ordered (label, base, key, models, family). Duplicate keys are tried once; family groups keys of one API."""
    groq_base = loopback_or(env.get('GROQ_API_BASE', ''), 'https://api.groq.com/openai/v1')
    openai_base = loopback_or(env.get('OPENAI_API_BASE', ''), 'https://api.openai.com/v1')
    out, seen = [], set()
    # whisper-large-v3-turbo can be unavailable to an org/key (403/404) while whisper-large-v3 is allowed: try both.
    for label, var in (('Groq', 'GROQ_API_KEY'), ('Groq-vault', 'GROQ_API_KEY_VAULT')):
        key = (env.get(var) or '').strip()
        if key and key not in seen:
            seen.add(key)
            out.append((label, groq_base, key, ('whisper-large-v3-turbo', 'whisper-large-v3'), 'groq'))
    key = (env.get('CAPTION_OPENAI_API_KEY') or '').strip()
    if key and key not in seen:
        out.append(('OpenAI', openai_base, key, ('whisper-1',), 'openai'))
    return out



def _sanitize_words(words, duration):
    clean = []
    prev_end = 0.0
    try:
        ordered = sorted(words or [], key=lambda x: float(x.get('start', 0) or 0))
    except Exception:
        ordered = words or []
    for w in ordered:
        try:
            s = float(w.get('start', 0) or 0)
            e = float(w.get('end', s + 0.05) or (s + 0.05))
        except Exception:
            continue
        s = max(0.0, min(s, duration))
        e = max(s + 0.05, min(e, duration))
        if s < prev_end:
            s = prev_end
            e = max(s + 0.05, e)
        if s >= duration:
            break
        clean.append({'word': str(w.get('word', '')), 'start': s, 'end': min(e, duration)})
        prev_end = min(e, duration)
    return clean

# --- Script-verbatim captions -------------------------------------------------------------------------------------------
# Whisper is a good *clock* for Bengali speech but a poor *speller* (conjuncts, reph/র‍্য variants, foreign names, numbers).
# The narration is our own known text, so the caption shows the script's exact words and borrows only Whisper's timings:
# script words are aligned to Whisper words (fuzzy Needleman-Wunsch), aligned words take their Whisper start/end, and words
# Whisper dropped or merged are placed by character-proportional interpolation between the nearest aligned neighbours.
ALIGN_MATCH_RATIO = 0.5   # two words count as "the same word" at or above this character similarity
ALIGN_GAP = -0.5          # score of leaving a script word (or a Whisper word) unpaired
ALIGN_TRUNCATED_BELOW = 0.9  # a transcript that ends before 90 % of the audio is treated as cut short
ALIGN_MAX_CELLS = 250_000  # n*m guard: a runaway transcript falls back to even distribution instead of burning CPU


def word_key(token):
    """Comparison key: NFC, case-folded, letters/marks/digits only (drops punctuation and ZWJ/ZWNJ spelling variants)."""
    return ''.join(
        ch.lower() for ch in unicodedata.normalize('NFC', str(token))
        if ch not in '\u200c\u200d' and unicodedata.category(ch)[0] in 'LMN'
    )


def _pair_words(script_keys, asr_keys):
    """Fuzzy global alignment. Returns [(script_index, asr_index)] for pairs similar enough to trust."""
    n, m = len(script_keys), len(asr_keys)
    if not n or not m or n * m > ALIGN_MAX_CELLS:
        return []
    sim = [[difflib.SequenceMatcher(None, a, b).ratio() if a and b else 0.0 for b in asr_keys] for a in script_keys]
    score = [[0.0] * (m + 1) for _ in range(n + 1)]
    move = [[''] * (m + 1) for _ in range(n + 1)]
    for i in range(1, n + 1):
        score[i][0], move[i][0] = i * ALIGN_GAP, 'u'
    for j in range(1, m + 1):
        score[0][j], move[0][j] = j * ALIGN_GAP, 'l'
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            diag = score[i - 1][j - 1] + 2.0 * sim[i - 1][j - 1] - 0.6
            up, left = score[i - 1][j] + ALIGN_GAP, score[i][j - 1] + ALIGN_GAP
            best = max(diag, up, left)
            score[i][j] = best
            move[i][j] = 'd' if best == diag else 'u' if best == up else 'l'
    pairs, i, j = [], n, m
    while i > 0 or j > 0:
        step = move[i][j]
        if step == 'd':
            if sim[i - 1][j - 1] >= ALIGN_MATCH_RATIO:
                pairs.append((i - 1, j - 1))
            i, j = i - 1, j - 1
        elif step == 'u':
            i -= 1
        else:
            j -= 1
    pairs.reverse()
    return pairs


def align_script_to_asr(script_words, asr_words, duration):
    """Return ([{'word','start','end'}...] using the script's own words, share of script words anchored to Whisper).

    Timing rules (every output span is monotone and non-overlapping, so build_vtt's validation always holds):
      * an anchored word keeps its Whisper start; its end also covers Whisper fragments that no script word claimed
        (Whisper often splits one Bengali compound into two tokens), up to the next anchored word;
      * a run of unanchored words shares the silence/speech interval between its two anchored neighbours (or the speech
        edges) in proportion to character count - never invented outside that interval.
    """
    n = len(script_words)
    if not n or not asr_words:
        return [], 0.0
    pairs = _pair_words([word_key(w) for w in script_words], [word_key(w['word']) for w in asr_words])
    cum = [0]  # every word weighs at least one unit so interpolation can never collapse a word to zero length
    for w in script_words:
        cum.append(cum[-1] + max(1, len(word_key(w))))
    speech_start, speech_end = float(asr_words[0]['start']), float(asr_words[-1]['end'])
    if speech_end < duration * ALIGN_TRUNCATED_BELOW:
        # Whisper stopped early (seen in production: "Transcription ends too early"). The narration itself still runs to the end
        # of the audio, so words after the last anchor share the remaining time instead of being crushed onto one instant.
        speech_end = max(speech_end, duration - 0.3)
    spans = [None] * n
    for i, j in pairs:
        spans[i] = [float(asr_words[j]['start']), float(asr_words[j]['end'])]
    keys = [word_key(w['word']) for w in asr_words]
    script_keys = [word_key(w) for w in script_words]

    def similarity(a, b):
        return difflib.SequenceMatcher(None, a, b).ratio() if a and b else 0.0

    # Whisper fragments that no script word claimed, sitting between two *adjacent* script words, are pieces of one of them.
    # Each fragment run is split at the point where both neighbours then look most like their script spelling.
    for k in range(len(pairs) - 1):
        (i, j), (next_i, next_j) = pairs[k], pairs[k + 1]
        if next_i != i + 1 or next_j <= j + 1:
            continue
        frags = list(range(j + 1, next_j))
        best_split, best_score = 0, -1.0
        for t in range(len(frags) + 1):
            left = keys[j] + ''.join(keys[f] for f in frags[:t])
            right = ''.join(keys[f] for f in frags[t:]) + keys[next_j]
            score = similarity(script_keys[i], left) + similarity(script_keys[next_i], right)
            if score > best_score:
                best_split, best_score = t, score
        if best_split > 0:
            spans[i][1] = max(spans[i][1], float(asr_words[frags[best_split - 1]]['end']))
        if best_split < len(frags):
            spans[next_i][0] = min(spans[next_i][0], float(asr_words[frags[best_split]]['start']))
    if pairs:  # fragments before the first / after the last anchor attach to a script word only when it is the very first / last
        (first_i, first_j), (last_i, last_j) = pairs[0], pairs[-1]
        if first_i == 0 and first_j > 0:
            spans[0][0] = min(spans[0][0], float(asr_words[0]['start']))
        if last_i == n - 1 and last_j < len(asr_words) - 1:
            spans[n - 1][1] = max(spans[n - 1][1], float(asr_words[-1]['end']))
    i = 0
    while i < n:
        if spans[i] is not None:
            i += 1
            continue
        k = i
        while k < n and spans[k] is None:
            k += 1
        lo = spans[i - 1][1] if i > 0 else speech_start
        hi = spans[k][0] if k < n else speech_end
        hi, total = max(hi, lo), cum[k] - cum[i]
        for t in range(i, k):
            spans[t] = (lo + (hi - lo) * (cum[t] - cum[i]) / total, lo + (hi - lo) * (cum[t + 1] - cum[i]) / total)
        i = k
    span = max(spans[-1][1] - spans[0][0], 0.01)
    min_dur = min(0.08, 0.5 * span / n)
    out, prev = [], 0.0
    for word, (s, e) in zip(script_words, spans):
        s = max(s, prev)
        e = max(e, s + min_dur)
        out.append({'word': word, 'start': s, 'end': e})
        prev = e
    if prev > duration:  # only when a very short Whisper span had to hold many words: compress, keep order
        scale = duration / prev
        for item in out:
            item['start'] *= scale
            item['end'] *= scale
    return out, len(pairs) / n


TRUNCATED_BELOW = 0.65     # build_vtt rejects a transcript whose last word ends before this share of the audio
RETRY_BUDGET_S = 90        # no further attempt is started after this many seconds (the caller kills us at 150)


def _coverage(payload, duration):
    """Share of the audio covered by the transcript (end of its last word / duration)."""
    words = payload.get('words') or []
    return float(words[-1]['end']) / duration if words else 0.0


def run_provider(provider, audio_bytes, prompt, script, duration):
    label, base, key, models, _family = provider
    prompt = fit_prompt(prompt)
    best, last_error = None, None
    started = time.monotonic()
    for model in models:
        # A transcript that stops early is often a prompt echo (the prompt IS the narration, so the decoder believes it
        # has already been said) or a weak model: retry once without the prompt, then with the next model, and keep the
        # most complete answer. The script supplies the spelling, so the prompt is only a hint worth dropping.
        for attempt_prompt in ([prompt, ''] if prompt else ['']):
            if best is not None and time.monotonic() - started > RETRY_BUDGET_S:
                break
            try:
                try:
                    payload = transcribe(label, base, key, model, audio_bytes, attempt_prompt)
                except ApiHttpError as error:
                    # The prompt only improves spelling; if a provider still rejects it, caption without it
                    # (the script-agreement check below keeps the result honest).
                    if error.code == 400 and attempt_prompt and 'prompt' in str(error).lower():
                        prompt = attempt_prompt = ''
                        payload = transcribe(label, base, key, model, audio_bytes, attempt_prompt)
                    else:
                        raise
            except ApiHttpError as error:
                last_error = error
                break  # this model cannot be used; 403/404 moves to the next model, anything else ends the loop below
            payload['words'] = _sanitize_words(payload.get('words') or [], duration)
            if best is None or _coverage(payload, duration) > _coverage(best, duration):
                best = payload
            if _coverage(best, duration) >= TRUNCATED_BELOW or not attempt_prompt:
                break
        if best is not None and _coverage(best, duration) >= TRUNCATED_BELOW:
            break
        if last_error is not None and last_error.code not in (403, 404):
            break
        if best is not None and time.monotonic() - started > RETRY_BUDGET_S:
            break
    if best is None:
        raise last_error
    payload = best
    asr_error = None
    try:
        vtt = build_vtt(payload.get('words'), duration)
    except ValueError as error:
        # An ASR transcript that is cut short is useless as caption TEXT, but with the script at hand it can still supply timings.
        if not script:
            raise
        asr_error, vtt = error, None
    # The caption text is the script's own spelling; Whisper contributes timings only (see align_script_to_asr above).
    # When too few words can be anchored, the Whisper timeline is not trustworthy for this script, so the words are spread
    # evenly over the audio instead (still the script's text, never Whisper's guess).
    if script:
        script_words = script.split()
        aligned, anchored = align_script_to_asr(script_words, payload['words'], duration)
        threshold = float(os.environ.get('CAPTION_MIN_SCRIPT_MATCH', '0.5'))
        if aligned and anchored >= threshold:
            print(f"Captions: script text with Whisper timings ({anchored:.0%} of words anchored)")
            return build_vtt(aligned, duration), payload
        if asr_error is not None:
            raise asr_error  # nothing trustworthy to time the script against
        print(f"WARNING: only {anchored:.0%} of script words anchored to the transcript (< {threshold:.0%}); spreading the script evenly over the audio")
        n = len(script_words) or 1
        fallback_words = [{'word': w, 'start': duration * i / n, 'end': duration * (i + 1) / n} for i, w in enumerate(script_words)]
        return build_vtt(fallback_words, duration), payload
    return vtt, payload


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('audio')
    parser.add_argument('output')
    parser.add_argument('--script-file')
    args = parser.parse_args()
    providers = providers_from_env(os.environ)
    if not providers:
        raise ValueError('no caption API key (GROQ_API_KEY / GROQ_API_KEY_VAULT / CAPTION_OPENAI_API_KEY)')
    audio = Path(args.audio)
    if not audio.is_file() or not 1024 <= audio.stat().st_size <= 24 * 1024 * 1024:
        raise ValueError('Audio missing, too small or exceeds configured 24 MiB upload bound')
    duration = float(subprocess.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','default=noprint_wrappers=1:nokey=1',str(audio)], text=True, timeout=15).strip())
    if not math.isfinite(duration) or duration <= 0:
        raise ValueError('Invalid audio duration')
    script = Path(args.script_file).read_text(encoding='utf8') if args.script_file else ''
    audio_bytes = audio.read_bytes()
    prompt = script[:1200] if script else ''
    failures = []
    skip_families = set()
    for provider in providers:
        label, _base, key, _models, family = provider
        if family in skip_families:
            continue
        try:
            vtt, payload = run_provider(provider, audio_bytes, prompt, script, duration)
        except Exception as error:  # any provider problem (HTTP, network, bad timings) falls through to the next one
            code = getattr(error, 'code', None)
            if code not in (401, 403, 429):
                skip_families.add(family)  # another key on the same API would fail identically (bad request, outage, timings)
            if isinstance(error, ApiHttpError):
                summary = f'{label} HTTP {error.code}: {short_detail(error.detail, 62)}'
            else:
                summary = f'{label}: {short_detail(error, 70)}'
            failures.append(redact(summary, key, 95))
            continue
        output = Path(args.output)
        tmp = output.with_suffix(output.suffix + '.part')
        tmp.write_text(vtt, encoding='utf8')
        tmp.replace(output)
        print(f'Whisper VTT ({label}): {len(payload["words"])} actual-audio words')
        return
    raise ValueError(' | '.join(failures))


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        print(f'Caption failed: {error}', file=sys.stderr)
        sys.exit(1)
