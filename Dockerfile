FROM docker.io/library/node:22-bookworm-slim

# Install FFmpeg, SVG renderer, Bengali fonts & Python Edge-TTS
RUN apt-get update && apt-get install -y --no-install-recommends \
  ffmpeg librsvg2-bin fontconfig fonts-noto-core \
  python3 python3-pip util-linux ca-certificates \
  && pip3 install --no-cache-dir --break-system-packages edge-tts \
  && python3 -c "import edge_tts" \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install ONLY the exact packages needed by the video pipeline (zero Vite/React conflicts)
RUN npm init -y && npm pkg set type="module" \
  && npm install --omit=dev --ignore-scripts --no-audit --no-fund \
     @supabase/supabase-js pg dotenv

# Copy ONLY the video pipeline scripts, Bengali fonts, and entry script
COPY scripts/pipeline/ ./scripts/pipeline/
COPY frontend/public/fonts/ ./frontend/public/fonts/
COPY run-bvai.sh ./run-bvai.sh

# Pre-flight validation inside Docker build so any missing file fails immediately
RUN test -f frontend/public/fonts/HindSiliguri-Regular.ttf \
  && test -f frontend/public/fonts/HindSiliguri-Bold.ttf \
  && python3 -m py_compile scripts/pipeline/render-health-server.py \
  && node --check scripts/pipeline/generate-video.js \
  && chmod +x run-bvai.sh scripts/pipeline/render-loop.sh \
  && mkdir -p /app/temp_assets /app/logs \
  && chown -R node:node /app

EXPOSE 10000
ENV NODE_ENV=production \
  MALLOC_ARENA_MAX=2 \
  PYTHONUNBUFFERED=1 \
  VIDEO_PUBLISH_MODE=distribute \
  VIDEO_DELIVERY_ENABLED=true \
  VIDEO_DELIVERY_PLATFORMS=youtube \
  RENDER_LOOP_INTERVAL_SEC=300 \
  VIDEO_COMPOSE_MODE=scene \
  VIDEO_THREADS=1 \
  VIDEO_X264_PRESET=veryfast \
  VIDEO_X264_PARAMS=rc-lookahead=0:sync-lookahead=0:bframes=0:mbtree=0 \
  VIDEO_CRF=23 \
  VIDEO_MAXRATE_KBPS=6000

USER node
CMD ["bash", "scripts/pipeline/render-loop.sh"]
