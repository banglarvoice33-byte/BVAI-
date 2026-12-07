"""Convert actual word VTT, or matched Edge cue VTT, to bounded ASS karaoke."""
import html
import os
import re
import sys
from pathlib import Path


def parse_ts(value):
    match = re.match(r'^(\d+):(\d+):(\d+)[,.](\d+)', value.strip())
    if not match:
        raise ValueError('Unsupported VTT timestamp')
    h, m, s, fraction = match.groups()
    return int(h)*3600 + int(m)*60 + int(s) + int(fraction)/(10**len(fraction))


def fmt(value):
    cs = round(value*100)
    return f'{cs//360000}:{(cs//6000)%60:02d}:{(cs//100)%60:02d}.{cs%100:02d}'


# Caption look ("LED news screen"): crisp cool-white words that fill to warm amber as they are spoken, a deep-navy outline
# (not pure black) and a soft shadow so the text reads on any footage. libass colours are &HAABBGGRR.
UNSPOKEN = '&H00FFF8F4'   # #F4F8FF
SPOKEN = '&H003DC8FF'     # #FFC83D
OUTLINE = '&H00241006'    # #061024
SHADOW = '&H8C000000'
# Distance in px from the bottom edge of the 1080x1920 frame to the bottom of the caption line. 590 puts the baseline at
# ~69 % of the height: lower than the old 720 (62 %), still above the Shorts/Reels bottom UI. Override: VIDEO_CAPTION_MARGIN_V.
DEFAULT_MARGIN_V = 590


def caption_margin_v(value=None):
    """Bounded MarginV: a typo in the environment can never push captions off-screen or into the headline panel."""
    raw = os.environ.get('VIDEO_CAPTION_MARGIN_V') if value is None else value
    try:
        number = int(float(raw))
    except (TypeError, ValueError):
        return DEFAULT_MARGIN_V
    return min(900, max(200, number))


def convert(text, font='Noto Sans Bengali', margin_v=None):
    words = []
    for block in re.split(r'\n\s*\n', text.strip()):
        lines = block.strip().splitlines()
        index = next((i for i, line in enumerate(lines) if '-->' in line), None)
        if index is None:
            continue
        a, b = lines[index].split('-->', 1)
        start, end = parse_ts(a), parse_ts(b)
        tokens = html.unescape(re.sub('<[^>]*>', '', ' '.join(lines[index+1:]))).split()
        if not tokens or end <= start:
            raise ValueError('Empty or invalid VTT cue')
        total = sum(map(len, tokens))
        cursor = start
        for i, token in enumerate(tokens):
            next_time = end if i == len(tokens)-1 else cursor+(end-start)*len(token)/total
            words.append((token,cursor,next_time))
            cursor = next_time
    if not words:
        raise ValueError('No subtitle words; refusing blank ASS')
    result = ['''[Script Info]
ScriptType: v4.00+
PlayResX: 1080
PlayResY: 1920
ScaledBorderAndShadow: yes
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Karaoke,{font},64,{spoken},{unspoken},{outline},{shadow},-1,0,0,0,100,100,0,0,1,5,2,2,80,80,{margin},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text''']
    # Two-word groups. Retain pauses explicitly; never extend short words to 150 ms.
    for i in range(0,len(words),2):
        group = words[i:i+2]
        parts = []
        cursor = group[0][1]
        for word,start,end in group:
            gap = round((start-cursor)*100)
            if gap > 0:
                parts.append(f'{{\\k{gap}}} ')
            safe = word.replace('\\','').replace('{','').replace('}','')
            parts.append(f'{{\\kf{max(1,round((end-start)*100))}}}{safe}')
            cursor = end
        result.append(f"Dialogue: 0,{fmt(group[0][1])},{fmt(group[-1][2])},Karaoke,,0,0,0,,{{\\blur0.7}}{' '.join(parts)}")
    result[0] = (result[0].replace('{font}', font).replace('{spoken}', SPOKEN).replace('{unspoken}', UNSPOKEN)
                 .replace('{outline}', OUTLINE).replace('{shadow}', SHADOW).replace('{margin}', str(caption_margin_v(margin_v))))
    return '\n'.join(result)+'\n'


if __name__ == '__main__':
    Path(sys.argv[2]).write_text(convert(Path(sys.argv[1]).read_text(encoding='utf8'), sys.argv[3] if len(sys.argv) > 3 else 'Noto Sans Bengali',
                                         sys.argv[4] if len(sys.argv) > 4 else None), encoding='utf8')
