#!/usr/bin/env bash
# Screenshot a story at the reference viewport (894x520 @2x = 1788x1040, same as the recordings).
# usage: scripts/shot.sh <story-id> [out.png]     e.g. scripts/shot.sh primitives-button--overview
# Env: W/H = CSS viewport (default 894x520; screens are 894x558), WAIT_MS = virtual time budget.
# Needs `npm run storybook` running on :6006.
set -euo pipefail
id="$1"; root="$(cd "$(dirname "$0")/.." && pwd)"
out="${2:-$root/.refs/shots/$id.png}"; mkdir -p "$(dirname "$out")"
timeout -k 5 60 "${HEADLESS_SHELL:-/home/velhotexd/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell}" --no-sandbox --hide-scrollbars --force-device-scale-factor=2 \
  --window-size=${W:-894},${H:-520} --virtual-time-budget=${WAIT_MS:-4000} --screenshot="$out" \
  "http://localhost:6006/iframe.html?id=$id&viewMode=story" >/dev/null 2>&1 || true
echo "$out"
