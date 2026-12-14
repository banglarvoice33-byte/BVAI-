import { normalizeForTts } from './scripts/voiceover/bn-num-to-words.ts';

const cases = [
  '২০২৬ সালের ১৫ই জানুয়ারি বিকেল ৪টা ৩০ মিনিটে ১,২৩,৪৫,৬৭৮ টাকার প্রকল্প অনুমোদিত হয়েছে।',
  'গত বছরের তুলনায় ১২.৫ শতাংশ প্রবৃদ্ধি হয়েছে, যা ৩.৭৫ শতাংশের চেয়ে বেশি।',
  'প্রকল্পের মোট ব্যয় ১০ কোটি ৫০ লাখ ২৫ হাজার টাকা, যার মধ্যে ৩.৫ লাখ মানুষ উপকৃত হবে।',
];

for (const c of cases) {
  console.log('IN :', c);
  console.log('OUT:', normalizeForTts(c));
  console.log('---');
}
