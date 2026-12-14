FROM docker.io/library/node:22-bookworm-slim

# Install FFmpeg, SVG renderer, Bengali fonts, ExifTool & Python3
RUN apt-get update && apt-get install -y --no-install-recommends \
  ffmpeg librsvg2-bin fontconfig fonts-noto-core \
  python3 python3-pip util-linux ca-certificates libimage-exiftool-perl \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# Install Python dependencies for the new broadcast engine + edge-tts
COPY python_engine/requirements.txt ./python_engine/requirements.txt
RUN pip3 install --no-cache-dir --break-system-packages -r python_engine/requirements.txt edge-tts

# Install minimal Node dependencies for legacy/vault bridge if needed
RUN npm init -y && npm pkg set type="module" \
  && npm install --omit=dev --ignore-scripts --no-audit --no-fund \
     @supabase/supabase-js pg dotenv

# Copy new Python Broadcast Engine, pipeline scripts, Bengali fonts & runner
COPY python_engine/ ./python_engine/
COPY scripts/pipeline/ ./scripts/pipeline/
COPY frontend/public/fonts/ ./frontend/public/fonts/
COPY run-bvai.sh ./run-bvai.sh

# Pre-flight validation
RUN test -f frontend/public/fonts/HindSiliguri-Regular.ttf \
  && test -f frontend/public/fonts/HindSiliguri-Bold.ttf \
  && PYTHONPATH=/app/python_engine python3 -c "import src.orchestrator" scripts/pipeline/render-health-server.py \
  && chmod +x run-bvai.sh scripts/pipeline/render-loop.sh \
  && mkdir -p /app/temp_assets /app/logs /app/input /app/output /app/failed \
  && chown -R node:node /app

EXPOSE 10000
ENV NODE_ENV=production \
  PYTHONPATH=/app/python_engine \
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
