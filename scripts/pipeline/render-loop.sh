#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

INTERVAL_SEC="${RENDER_LOOP_INTERVAL_SEC:-300}"
PORT="${PORT:-10000}"

if ! [[ "$INTERVAL_SEC" =~ ^[0-9]+$ ]]; then
  INTERVAL_SEC=300
fi

# Lightweight ~10 MB Python HTTP server for Render health checks (Web UI lives on Cloudflare Pages)
APP_PID=""
if [[ "$PORT" =~ ^[0-9]+$ ]] && [[ -f "$ROOT/scripts/pipeline/render-health-server.py" ]]; then
  python3 "$ROOT/scripts/pipeline/render-health-server.py" &
  APP_PID=$!
  echo "health_server port=$PORT pid=$APP_PID"
fi

# Pin pipeline to 1 CPU core to prevent memory spikes on 512 MB RAM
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

echo "render_loop_start interval_sec=$INTERVAL_SEC port=$PORT (Dedicated Video Worker)"

while true; do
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
