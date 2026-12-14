import 'dotenv/config';
import { generateSceneVoiceover } from './src/agents/voiceover.ts';

const r = await generateSceneVoiceover({
  scene_id: 'pipeline_test_001',
  spoken_text_bn: 'গতকাল বিকেল ৪টায় ১২.৫ শতাংশ বৃদ্ধি পাওয়া গেছে।',
  duration_target_seconds: 8,
});

console.log('TTS_OK');
console.log(r.audio_path);
console.log(r.duration_seconds);
