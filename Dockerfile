FROM docker.io/library/node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
  ffmpeg librsvg2-bin fontconfig fonts-noto-core \
  python3 python3-pip util-linux ca-certificates \
  && pip3 install --no-cache-dir --break-system-packages edge-tts \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm install --legacy-peer-deps

COPY . .
RUN npm run build

RUN chmod +x run-bvai.sh scripts/pipeline/render-loop.sh 2>/dev/null || true \
  && mkdir -p /app/temp_assets /app/logs \
  && chown -R node:node /app

EXPOSE 10000
ENV NODE_ENV=production \
  NODE_OPTIONS="--max-old-space-size=160" \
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

# Run Broadcast Studio web server on PORT 10000 and video render worker in background
CMD ["sh", "-c", "bash scripts/pipeline/render-loop.sh & PORT=${PORT:-10000} exec npx tsx server.ts"]
