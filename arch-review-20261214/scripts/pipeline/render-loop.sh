#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

INTERVAL_SEC="${RENDER_LOOP_INTERVAL_SEC:-300}"
PORT="${PORT:-10000}"

if ! [[ "$INTERVAL_SEC" =~ ^[0-9]+$ ]]; then
  INTERVAL_SEC=300
fi

# Render needs an open HTTP port (health check + wake-from-sleep). A ~10 MB stdlib server provides it;
# the full Next.js site is not part of video rendering and lives on Vercel.
APP_PID=""
if [[ "$PORT" =~ ^[0-9]+$ ]]; then
  python3 "$ROOT/scripts/pipeline/render-health-server.py" &
  APP_PID=$!
  echo "health_server port=$PORT pid=$APP_PID"
fi

# Free instances get ~0.15 CPU: extra threads cost memory, not speed. Pin the pipeline to one visible CPU so every ffmpeg child
# (decoders, probes, perceptual hashing) sizes itself to one thread. Skipped silently when taskset/affinity is unavailable;
# RENDER_PIN_CPU=0 disables it.
PIN=()
if [[ "${RENDER_PIN_CPU:-1}" == 1 ]] && command -v taskset >/dev/null 2>&1; then
  first_cpu="$(awk '/^Cpus_allowed_list:/ {print $2}' /proc/self/status 2>/dev/null | tr ',' '\n' | head -n1 | cut -d- -f1)"
  if [[ "$first_cpu" =~ ^[0-9]+$ ]] && taskset -c "$first_cpu" true 2>/dev/null; then PIN=(taskset -c "$first_cpu"); fi
fi
echo "cpu_pin=${PIN[*]:-none}"

cleanup() {
  if [[ -n "$APP_PID" ]]; then kill "$APP_PID" 2>/dev/null || true; fi
}
trap 'cleanup; exit 0' TERM INT
trap cleanup EXIT

echo "render_loop_start interval_sec=$INTERVAL_SEC port=$PORT"

while true; do
  # If the port server died, exit so Render restarts the service instead of running without a reachable port.
  if [[ -n "$APP_PID" ]] && ! kill -0 "$APP_PID" 2>/dev/null; then
    echo "health_server_exited pid=$APP_PID; exiting for restart" >&2
    exit 1
  fi
  set +e
  ${PIN[@]+"${PIN[@]}"} bash "$ROOT/run-bvai.sh"
  code=$?
  set -e
  echo "render_loop_cycle exit_code=$code next_sleep_sec=$INTERVAL_SEC"
  sleep "$INTERVAL_SEC" &
  wait $! || true
done
