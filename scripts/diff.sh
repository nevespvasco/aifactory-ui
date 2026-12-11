#!/usr/bin/env bash
# Pixel-similarity of a story vs its recording. Prints: "<best-ssim> frame=<n> h=<cssH> <story-id>".
# usage: scripts/diff.sh <story-id> <cat>/<name>      e.g. scripts/diff.sh primitives-button--overview components/button
# Takes the shot at the recording's own height, compares against EVERY extracted frame (animations
# have unknown phase) and reports the best match. >=0.97 pass, 0.93-0.97 review sheet, <0.93 fix.
set -euo pipefail
id="$1"; item="$2"; root="$(cd "$(dirname "$0")/.." && pwd)"
refs="$root/.refs/$item"
[ -d "$refs" ] || bash "$root/scripts/frames.sh" "$item" 4 >/dev/null
rh=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$refs/001.jpg")
H=$((rh/2)); shot="$root/.refs/shots/$id.png"
H=$H WAIT_MS="${WAIT_MS:-4000}" bash "$root/scripts/shot.sh" "$id" "$shot" >/dev/null
best=0; bf=0
for f in "$refs"/*.jpg; do
  v=$(ffmpeg -v info -i "$shot" -i "$f" -lavfi "[0:v]scale=894:-2[a];[1:v]scale=894:-2[b];[a][b]ssim" -f null - 2>&1 | grep -o 'All:[0-9.]*' | tail -1 | cut -d: -f2)
  if awk "BEGIN{exit !(${v:-0}>$best)}"; then best=$v; bf=$(basename "$f" .jpg); fi
done
echo "$best frame=$((10#$bf)) h=$H $id"
