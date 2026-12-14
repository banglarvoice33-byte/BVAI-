import 'dotenv/config';
import { generateSceneVoiceover } from './src/agents/voiceover.ts';
import { normalizeForTts } from './scripts/voiceover/bn-num-to-words.ts';

const text = 'বিকেল ৪টায় ৭৩ জনের একটি দল ঢাকার হযরত শাহজালাল আন্তর্জাতিক বিমানবন্দরে পৌঁছেছে।';
console.log('IN :', text);
console.log('NORM:', normalizeForTts(text));

const r = await generateSceneVoiceover({
  scene_id: 'kothin_08_mixed',
  spoken_text_bn: text,
  duration_target_seconds: 10,
});
console.log('OK:', r.audio_path, '| dur=' + r.duration_seconds + 's');
