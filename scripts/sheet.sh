#!/usr/bin/env bash
# One composite for inspection: [best reference frame | story shot | amplified difference], 50% scale.
# usage: scripts/sheet.sh <story-id> <cat>/<name> <frame> [shot-ms]
# Uses .refs/shots/<id>@<shot-ms>.png when given, else the NEWEST .refs/shots/<id>@*.png (never a stale <id>.png).
set -euo pipefail
id="$1"; item="$2"; fr="$(printf %03d "$3")"; root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/.refs/sheets/$(basename "$item").jpg"; mkdir -p "$(dirname "$out")"
if [ -n "${4:-}" ]; then shot="$root/.refs/shots/$id@$4.png"; else shot=$(ls -t "$root/.refs/shots/$id"@*.png 2>/dev/null | head -1); fi
[ -n "$shot" ] && [ -f "$shot" ] || shot="$root/.refs/shots/$id.png"
ffmpeg -v error -y -i "$root/.refs/$item/$fr.jpg" -i "$shot" -filter_complex \
 "[0:v]scale=894:-2,format=rgb24,split[a][a2];[1:v]scale=894:-2,format=rgb24,split[b][b2];[a][b]blend=all_mode=difference,format=gray,eq=brightness=0.1:contrast=5,format=rgb24[d];[a2][b2][d]hstack=3,scale=iw/1.5:-2" \
 -frames:v 1 -q:v 4 "$out"
echo "$out"
