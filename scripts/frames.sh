#!/usr/bin/env bash
# Extract full-resolution reference frames from a recording.
# usage: scripts/frames.sh <category>/<name> [fps=4] [outdir=.refs]
set -euo pipefail
item="$1"; fps="${2:-4}"; out="${3:-.refs}/$item"
root="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$root/$out"
ffmpeg -v error -y -i "$root/videos/$item-dark.mp4" -vf "fps=$fps" -q:v 3 "$root/$out/%03d.jpg"
echo "$root/$out ($(ls "$root/$out" | wc -l) frames at ${fps}fps, 2x scale: divide px by 2)"
