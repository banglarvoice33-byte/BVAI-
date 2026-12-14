import 'dotenv/config';
import { generateSceneVoiceover } from './src/agents/voiceover.ts';
import { normalizeForTts } from './scripts/voiceover/bn-num-to-words.ts';

const cases = [
  {
    id: 'kothin_01_numbers',
    text: '২০২৬ সালের ১৫ই জানুয়ারি বিকেল ৪টা ৩০ মিনিটে ১,২৩,৪৫,৬৭৮ টাকার প্রকল্প অনুমোদিত হয়েছে।',
  },
  {
    id: 'kothin_02_percentage',
    text: 'গত বছরের তুলনায় ১২.৫ শতাংশ প্রবৃদ্ধি হয়েছে, যা ৩.৭৫ শতাংশের চেয়ে বেশি।',
  },
  {
    id: 'kothin_03_times',
    text: 'সকাল ৬টা থেকে রাত ১২টা পর্যন্ত প্রতি ১৪ মিনিটে একটি সংবাদ প্রকাশিত হবে।',
  },
  {
    id: 'kothin_04_large_numbers',
    text: 'প্রকল্পের মোট ব্যয় ১০ কোটি ৫০ লাখ ২৫ হাজার টাকা, যার মধ্যে ৩.৫ লাখ মানুষ উপকৃত হবে।',
  },
  {
    id: 'kothin_05_hard_words',
    text: 'প্রধানমন্ত্রী শেখ হাসিনা জাতিসংঘের সাধারণ পরিষদে ভাষণ দেবেন।',
  },
  {
    id: 'kothin_06_conjuncts',
    text: 'বিশ্ববিদ্যালয়ের উপাচার্য অধ্যাপক ডক্টর রবীন্দ্রনাথ ঠাকুরের জন্মজয়ন্তীতে বক্তব্য রাখবেন।',
  },
  {
    id: 'kothin_07_compound',
    text: 'বাংলাদেশ সেনাবাহিনীর উত্তরাঞ্চলীয় কমান্ডের সদর দপ্তর রাজশাহীতে অবস্থিত।',
  },
  {
    id: 'kothin_08_mixed',
    text: 'বিকেল ৪টায় ৭৩ জনের একটি দল ঢাকার হযরত শাহজালাল আন্তর্জাতিক বিমানবন্দরে পৌঁছেছে।',
  },
];

(async () => {
  for (const c of cases) {
    console.log('\n=== ' + c.id + ' ===');
    console.log('IN :', c.text);
    console.log('NORM:', normalizeForTts(c.text));
    try {
      const r = await generateSceneVoiceover({
        scene_id: c.id,
        spoken_text_bn: c.text,
        duration_target_seconds: 10,
      });
      console.log('OK  :', r.audio_path, '| dur=' + r.duration_seconds + 's');
    } catch (e) {
      console.error('FAIL:', (e as Error).message);
    }
    // API rate limit এড়াতে ১ সেকেন্ড বিরতি
    await new Promise((r) => setTimeout(r, 1000));
  }
})();
