# Render video renderer: render -> upload -> deliver only.
# The website (Next.js) is deployed on Vercel; it is deliberately NOT built or started here, so the whole
# 512 MB instance is available to ffmpeg.
FROM docker.io/library/node:22-bookworm-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
  ffmpeg librsvg2-bin fontconfig fonts-noto-core \
  python3 python3-pip util-linux ca-certificates \
  && pip3 install --no-cache-dir --break-system-packages edge-tts \
  && python3 -c "import edge_tts" \
  && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

COPY scripts/pipeline/ ./scripts/pipeline/
# Bengali fonts are read from ../../frontend/public/fonts by video-compose.mjs (fonts only, no frontend code).
COPY frontend/public/fonts/ ./frontend/public/fonts/
COPY run-bvai.sh ./run-bvai.sh

# Fail the build early if the fonts or the port server are missing.
RUN test -f frontend/public/fonts/HindSiliguri-Regular.ttf \
  && test -f frontend/public/fonts/HindSiliguri-Bold.ttf \
  && python3 -m py_compile scripts/pipeline/render-health-server.py \
  && chmod +x run-bvai.sh scripts/pipeline/render-loop.sh \
  && mkdir -p /app/temp_assets /app/logs \
  && chown -R node:node /app

EXPOSE 10000
ENV NODE_ENV=production \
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
