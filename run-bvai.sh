#!/usr/bin/env bash
# Portable Termux/Ubuntu/Docker entry point with automatic Python Engine / Node.js fallback.
set -euo pipefail
ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT"

if [[ -f .env && "${BVAI_ENV_LOADED:-}" != 1 ]]; then
  exec node --env-file=.env scripts/pipeline/launch.mjs "$@"
fi

: "${SUPABASE_URL:?SUPABASE_URL missing}"
: "${SUPABASE_SERVICE_ROLE_KEY:?SUPABASE_SERVICE_ROLE_KEY missing}"

if [[ -z "${VIDEO_PUBLISH_MODE:-}" ]]; then
  if [[ -n "${VIDEO_DELIVERY_PLATFORMS:-}" ]]; then VIDEO_PUBLISH_MODE=distribute; else VIDEO_PUBLISH_MODE=website; fi
fi
export VIDEO_PUBLISH_MODE
export VIDEO_REQUIRE_CAPTIONS=true
export VIDEO_DISTRIBUTION_WORKER_ENABLED=false

if [[ "${1:-}" == '--deliver-only' ]]; then
  node scripts/pipeline/delivery-worker.mjs
  exit $?
fi

exec 9> .bvaivideo.lock
flock -n 9 || { echo 'Another local render/upload is active.'; exit 0; }
mkdir -p logs
LOG="logs/video-$(date +%Y%m%d-%H%M%S).log"
exec > >(tee -a "$LOG") 2>&1

# --- SMART ENGINE ROUTER: Use New Pure-Python Engine if SUPABASE_DB_URL is set ---
if [[ -n "${SUPABASE_DB_URL:-}" && -f "$ROOT/python_engine/src/orchestrator.py" ]]; then
  echo "[ENGINE] SUPABASE_DB_URL detected -> Running Pure-Python Broadcast Engine"
  export PYTHONPATH="$ROOT/python_engine"
  python3 -m src.orchestrator --doctor
  python3 -m src.orchestrator --once
  if [[ "$VIDEO_PUBLISH_MODE" == distribute && "${VIDEO_DELIVERY_ENABLED:-true}" != false ]]; then
    node scripts/pipeline/delivery-worker.mjs || true
  fi
  echo "Python Broadcast Engine cycle finished. Log: $LOG"
  exit 0
fi

# --- FALLBACK: Proven Node.js REST Pipeline (uses SUPABASE_URL + SERVICE_ROLE_KEY) ---
echo "[ENGINE] Using Node.js REST Pipeline (set SUPABASE_DB_URL in Render to activate Pure-Python Engine)"
for f in generate-video.js tts-router.js voice-captions.js video-compose.mjs video-script.mjs media-sources.mjs audio-qc.mjs upload-supabase-video.mjs; do
  node --check "scripts/pipeline/$f"
done
node -e "import('@supabase/supabase-js')" >/dev/null || { echo 'Run npm ci first'; exit 1; }

if [[ "${1:-}" != '--upload-only' ]]; then
  if [[ -f temp_assets/manifest.json ]]; then
    echo 'Unfinished upload found; retry with bash run-bvai.sh --upload-only before a new render.'
    exit 1
  fi
  node scripts/pipeline/generate-video.js
  if [[ ! -f temp_assets/manifest.json ]]; then
    echo 'No video was rendered this run (no slot/eligible article, or the article was skipped). Nothing to upload.'
    if [[ "$VIDEO_PUBLISH_MODE" == distribute && "${VIDEO_DELIVERY_ENABLED:-true}" != false ]]; then
      node scripts/pipeline/delivery-worker.mjs || echo 'Delivery poll failed; it will be retried next cycle.'
    fi
    exit 0
  fi
fi

node scripts/pipeline/upload-supabase-video.mjs
if [[ "$VIDEO_PUBLISH_MODE" == distribute && "${VIDEO_DELIVERY_ENABLED:-true}" != false ]]; then
  node scripts/pipeline/delivery-worker.mjs
fi
echo "Render/upload stage finished. Log: $LOG"

# --- AUTO CLEANUP AFTER SUCCESSFUL PUBLISH ---
if [[ ! -f temp_assets/manifest.json ]]; then
  find temp_assets/ -mindepth 1 -maxdepth 1 -type d -exec rm -rf {} + 2>/dev/null || true
  rm -f temp_assets/*.mp4 temp_assets/*.mp3 temp_assets/*.vtt temp_assets/*.png temp_assets/*.jpg 2>/dev/null || true
fi
find logs/ -type f -name "*.log" -mtime +3 -delete 2>/dev/null || true
