# Video Produce + Publish System — Consolidated
Generated: 2026-12-14T03:23:24+06:00

## ফোল্ডার কাউন্ট:
  scripts/                         148
  supabase/                         81
  frontend/                         60
  worker/                           40
  data/                             24
  pipeline/                         12
  ops/                               5
  sample-render-jobs/                1

## End-to-End Flow:
1. article → scripts/pipeline/video-script.mjs → script_bn
2. script_bn → pipeline/elevenlabs-tts.mjs + scripts/pipeline/tts-router.js → voice.mp3
3. voice.mp3 → scripts/pipeline/whisper-caption.py → captions.srt
4. voice + captions + overlays → scripts/pipeline/video-compose.mjs + ops/worker/ffmpeg-render.mjs → video.mp4
5. video.mp4 → scripts/pipeline/upload-supabase-video.mjs → Supabase Storage
6. publish-gate.ts → quality/originality check
7. delivery-worker.mjs + video-distribution.ts → YouTube / Facebook / website
8. frontend/components/video-hub.tsx → viewer

## Jobs & Queue:
- create-video-job.cjs → Supabase video_jobs table (migrations 2026*)
- render-heartbeat.mjs + render-loop.sh → claim, heartbeat, retry
- video-upload-authorize edge function → signed upload URL

## Sample Job:
- sample-render-jobs/8921b519-…json → একটি বাস্তব job payload (শুধু ইনপুট)
