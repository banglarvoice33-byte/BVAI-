import importlib.util
from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

def load(name, filename):
    spec = importlib.util.spec_from_file_location(name, ROOT / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module

caption = load('caption', 'whisper-caption.py')
karaoke = load('karaoke', 'vtt-to-karaoke.py')

class CaptionsTest(unittest.TestCase):
    def test_millisecond_rounding(self):
        self.assertEqual(caption.fmt(59.9999), '00:01:00.000')

    def test_no_empty_words(self):
        with self.assertRaises(ValueError):
            caption.build_vtt([], 1)

    def test_out_of_bounds(self):
        with self.assertRaises(ValueError):
            caption.build_vtt([dict(word='আজ', start=0, end=3)], 1)

    def test_no_index_interpolation(self):
        words = [dict(word='আজ', start=.1, end=.4), dict(word='সংবাদ', start=.4, end=.9)]
        text = caption.build_vtt(words, 1)
        self.assertIn('00:00:00.400 --> 00:00:00.900\nসংবাদ', text)

    def test_short_word_not_extended(self):
        ass = karaoke.convert('WEBVTT\n\n00:00:00.100 --> 00:00:00.150\nআজ\n\n')
        self.assertIn('0:00:00.10,0:00:00.15', ass)
        self.assertIn('\\kf5', ass)

    def test_pause_retained(self):
        ass = karaoke.convert('WEBVTT\n\n00:00:00.100 --> 00:00:00.300\nআজ\n\n00:00:00.500 --> 00:00:00.800\nসংবাদ\n\n')
        self.assertIn('\\k20', ass)

    def test_blank_ass_rejected(self):
        with self.assertRaises(ValueError):
            karaoke.convert('WEBVTT\n\n')

SCRIPT = 'দেশের সর্বশেষ সংবাদ: প্রধানমন্ত্রী আজ ঢাকায় বিনিয়োগ সম্মেলনে বক্তব্য দেবেন। বাংলাদেশ ব্যাংক সুদের হার অপরিবর্তিত রাখল।'.split()
# Whisper mis-spells word 2, splits the compound 'প্রধানমন্ত্রী' in two and the speaker pauses before 'বাংলাদেশ'.
ASR = [('দেশের', 0.0, 0.4), ('সর্বসেস', 0.4, 0.9), ('সংবাদ', 0.9, 1.3), ('প্রধান', 1.5, 1.8), ('মন্ত্রী', 1.8, 2.1), ('আজ', 2.1, 2.3),
       ('ঢাকায়', 2.3, 2.8), ('বিনিয়োগ', 2.8, 3.3), ('সম্মেলনে', 3.3, 3.9), ('বক্তব্য', 3.9, 4.4), ('দেবেন', 4.4, 4.8),
       ('বাংলাদেশ', 5.0, 5.6), ('ব্যাংক', 5.6, 6.0), ('সুদের', 6.0, 6.3), ('হার', 6.3, 6.5), ('অপরিবর্তিত', 6.5, 7.3), ('রাখল', 7.3, 7.7)]
ASR_WORDS = [dict(word=w, start=s, end=e) for w, s, e in ASR]

class ScriptAlignedCaptionsTest(unittest.TestCase):
    def test_caption_text_is_the_script_spelling_not_whispers(self):
        out, anchored = caption.align_script_to_asr(SCRIPT, ASR_WORDS, 8.0)
        self.assertEqual([w['word'] for w in out], SCRIPT)
        self.assertNotIn('সর্বসেস', caption.build_vtt(out, 8.0))
        self.assertEqual(anchored, 1.0)

    def test_split_compound_takes_the_whole_spoken_span(self):
        out, _ = caption.align_script_to_asr(SCRIPT, ASR_WORDS, 8.0)
        word = next(w for w in out if w['word'] == 'প্রধানমন্ত্রী')
        self.assertAlmostEqual(word['start'], 1.5, places=2)
        self.assertAlmostEqual(word['end'], 2.1, places=2)

    def test_pause_before_a_word_is_kept(self):
        out, _ = caption.align_script_to_asr(SCRIPT, ASR_WORDS, 8.0)
        word = next(w for w in out if w['word'] == 'বাংলাদেশ')
        self.assertAlmostEqual(word['start'], 5.0, places=2)

    def test_word_whisper_dropped_is_interpolated_inside_its_neighbours(self):
        asr = [w for w in ASR_WORDS if w['word'] != 'আজ']
        out, anchored = caption.align_script_to_asr(SCRIPT, asr, 8.0)
        aj = next(w for w in out if w['word'] == 'আজ')
        before = next(w for w in out if w['word'] == 'প্রধানমন্ত্রী')
        after = next(w for w in out if w['word'] == 'ঢাকায়')
        self.assertGreaterEqual(aj['start'], before['end'] - 1e-9)
        self.assertLessEqual(aj['end'], after['start'] + 1e-9)
        self.assertLess(anchored, 1.0)
        caption.build_vtt(out, 8.0)  # the real validator accepts the result

    def test_unrelated_transcript_anchors_nothing(self):
        junk = [dict(word='xyzq', start=i * 0.4, end=i * 0.4 + 0.3) for i in range(10)]
        _, anchored = caption.align_script_to_asr(SCRIPT, junk, 4.0)
        self.assertLess(anchored, 0.2)

    def test_word_key_ignores_punctuation_and_joiners(self):
        self.assertEqual(caption.word_key('সংবাদ:'), caption.word_key('সংবাদ'))
        self.assertEqual(caption.word_key('র\u200d্য'), caption.word_key('র্য'))

    def test_empty_and_degenerate_inputs_never_raise(self):
        self.assertEqual(caption.align_script_to_asr([], ASR_WORDS, 8.0), ([], 0.0))
        self.assertEqual(caption.align_script_to_asr(SCRIPT, [], 8.0), ([], 0.0))
        out, _ = caption.align_script_to_asr(['আজ'], [dict(word='আজ', start=0.0, end=0.0)], 1.0)
        self.assertEqual(len(out), 1)
        self.assertGreater(out[0]['end'], out[0]['start'])

    def test_output_is_always_monotone_and_inside_the_audio(self):
        import random
        rng = random.Random(7)
        letters = 'অআকখগঘচছজ'
        for _ in range(400):
            base = [''.join(rng.choice(letters) for _ in range(rng.randint(2, 8))) for _ in range(rng.randint(1, 25))]
            t, asr = rng.random(), []
            for w in base:
                if rng.random() < .1:
                    continue
                for part in ([w] if rng.random() < .6 else [w[:len(w) // 2], w[len(w) // 2:]]):
                    s = t + rng.random() * .3
                    asr.append(dict(word=part, start=s, end=s + .05 + rng.random() * .4))
                    t = asr[-1]['end']
            if not asr:
                continue
            duration = asr[-1]['end'] + .1
            out, _ = caption.align_script_to_asr(base, caption._sanitize_words(asr, duration), duration)
            previous = 0.0
            for item in out:
                self.assertGreaterEqual(item['start'], previous - 1e-9)
                self.assertGreater(item['end'], item['start'])
                previous = item['end']
            self.assertLessEqual(previous, duration + 1e-6)


if __name__ == '__main__':
    unittest.main()


class TruncatedTranscriptTest(unittest.TestCase):
    def test_late_words_share_the_remaining_audio_instead_of_collapsing(self):
        out, anchored = caption.align_script_to_asr(SCRIPT, ASR_WORDS[:11], 8.0)  # Whisper stopped at 4.8 s of 8 s
        self.assertEqual([w['word'] for w in out], SCRIPT)
        self.assertGreater(anchored, 0.5)
        self.assertGreater(out[-1]['end'], 7.0)
        widths = [w['end'] - w['start'] for w in out[-6:]]
        self.assertTrue(all(width > 0.2 for width in widths), widths)
        caption.build_vtt(out, 8.0)

    def test_a_complete_transcript_is_left_alone(self):
        out, _ = caption.align_script_to_asr(SCRIPT, ASR_WORDS, 8.0)
        self.assertAlmostEqual(out[-1]['end'], 7.7, places=2)
