#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
: "${CAPTURE_URL:?Set CAPTURE_URL to the exact preview URL}"
: "${CAPTURE_DIR:?Set CAPTURE_DIR to an evidence directory outside the project}"
RUNTIME_DIR="${RUNTIME_DIR:-/home/runner/work/_temp/omgithub-runtime}"

run() {
  /usr/bin/time -p "$@"
}

if [[ "$CAPTURE_DIR" == "$PROJECT_DIR" || "$CAPTURE_DIR" == "$PROJECT_DIR/"* ]]; then
  echo 'CAPTURE_DIR must be outside the project source tree.' >&2
  exit 1
fi
run mkdir -p "$CAPTURE_DIR"

# The runtime capture helper launches and closes its own Playwright browser,
# waits for the app's ready canvas, checks page errors, then saves both views.
run env \
  CAPTURE_URL="$CAPTURE_URL" \
  CAPTURE_DIR="$CAPTURE_DIR" \
  CAPTURE_READY_SELECTOR='.game-shell.ready #world canvas' \
  CAPTURE_AUTO_START=false \
  CAPTURE_STRICT=1 \
  RUNTIME_DIR="$RUNTIME_DIR" \
  node "$RUNTIME_DIR/scripts/default-capture.mjs"
