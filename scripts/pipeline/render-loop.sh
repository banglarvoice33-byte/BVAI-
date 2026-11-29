#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

INTERVAL_SEC="${RENDER_LOOP_INTERVAL_SEC:-300}"
PORT="${PORT:-10000}"

if ! [[ "$INTERVAL_SEC" =~ ^[0-9]+$ ]]; then
  INTERVAL_SEC=300
fi

APP_PID=""
if [[ "$PORT" =~ ^[0-9]+$ ]]; then
  npm --prefix "$ROOT/frontend" start -- -p "$PORT" -H 0.0.0.0 &
  APP_PID=$!
  echo "next_server port=$PORT pid=$APP_PID"
fi

cleanup() {
  if [[ -n "$APP_PID" ]]; then kill "$APP_PID" 2>/dev/null || true; fi
}
trap 'cleanup; exit 0' TERM INT
trap cleanup EXIT

echo "render_loop_start interval_sec=$INTERVAL_SEC port=$PORT"

while true; do
  set +e
  bash "$ROOT/run-bvai.sh"
  code=$?
  set -e
  echo "render_loop_cycle exit_code=$code next_sleep_sec=$INTERVAL_SEC"
  sleep "$INTERVAL_SEC" &
  wait $! || true
done
