# BVAI Dual-Mode Broadcast Video Pipeline (v2.0)

Zero-Docker, crash-proof Python + Native FFmpeg broadcast production pipeline.

## Active Configuration
- **Queue Mode**: `both`
- **Resolution**: `1080x1920` @ 30fps (`yuv420p`)
- **Bangla Narration Speed**: `149 WPM` (`0.92` pace)
- **TTS Priority**: `sarvam -> edge -> google -> elevenlabs`
- **Audio Target**: `-16 LUFS` voice, `-22 dB` background bed, `-1.0 dBTP` peak
- **YouTube Auto-Publish**: `enabled (public)` | Flagged items: `upload_unlisted`

## Quick Deploy on Ubuntu 24.04 VPS (5 Minutes)

```bash
unzip bvai-vps-pipeline-v2.zip -d /opt/bvai/
cd /opt/bvai/bvai-vps-pipeline
sudo cp .env.example /etc/bvai/worker.env
sudo chmod 600 /etc/bvai/worker.env
sudo nano /etc/bvai/worker.env   # Fill AI_API_KEY, TTS keys, YouTube OAuth, Supabase URL/DB
bash deploy/deploy_vps.sh
```

## Standalone Folder-Watcher Usage
Drop either:
1. A news JSON file (`news_101.json` with `title_bn`, `content_bn`, `source_name`) into `/var/lib/bvai/input/`, OR
2. A paired audio + media drop (`clip_101.mp3` + `clip_101.jpg` or `.mp4`, with optional `clip_101.meta.json`) into `/var/lib/bvai/input/`.

The watcher atomically moves inputs through `processing/`, renders and verifies `-16 LUFS`, writes the finished MP4 to `output/ready/` or `output/review_queue/`, auto-uploads to YouTube if configured, and routes errors to `failed/`.
