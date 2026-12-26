#!/usr/bin/env bash
set -euo pipefail
PROJECT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BUILT_DIR="$PROJECT_DIR/dist"
PORT="${PORT:-3000}"
WORKER_META_DIR="${OPENCODE_WEB_DIR:-/home/runner/work/_temp/omgithub-web}"

run() {
  /usr/bin/time -p "$@"
}

cd "$PROJECT_DIR"

# This project is dependency-free at build time; its Three.js runtime is loaded
# from the pinned CDN URL in game.js. Honor a package manifest if one is added.
if [[ -f package-lock.json ]]; then
  run npm ci
elif [[ -f package.json ]]; then
  run npm install
fi

run mkdir -p "$BUILT_DIR"
run cp index.html style.css game.js "$BUILT_DIR/"
run mkdir -p "$WORKER_META_DIR"
run python3 -c 'import json, pathlib, sys; p=pathlib.Path(sys.argv[1]); p.parent.mkdir(parents=True, exist_ok=True); p.write_text(json.dumps({"project":sys.argv[2],"directory":sys.argv[3]}, indent=2)+"\n")' \
  "$WORKER_META_DIR/deployment-output.json" "$PROJECT_DIR" "$BUILT_DIR"

# Keep the static server in the foreground for the controller-owned app process.
run python3 -m http.server "$PORT" --bind 0.0.0.0 --directory "$BUILT_DIR"
