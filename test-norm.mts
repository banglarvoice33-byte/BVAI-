import { normalizeForTts } from './scripts/voiceover/bn-num-to-words.ts';

const input = 'আজ সকাল ৯টায় ৭৩ জনের একটি দল ঢাকায় পৌঁছেছে।';
const output = normalizeForTts(input);

console.log('INPUT :', input);
console.log('OUTPUT:', output);

if (!output.includes('তিয়াত্তর') || !output.includes('নয়টা')) {
  console.error('❌ সংখ্যা রূপান্তর ব্যর্থ');
  process.exit(1);
}
console.log('✅ সংখ্যা রূপান্তর সফল');
