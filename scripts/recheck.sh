#!/usr/bin/env bash
# One-command re-measure of a component after an edit: re-shoots its Overview at the audit's best time/height, then prints
# compare.mjs (score + size deltas) and bandcheck.mjs (per-band differences). usage: scripts/recheck.sh <name> [WAIT_MS]
# <name> is the folder name in any category (components, motion, illustrations, blocks, screens).
set -euo pipefail
n="$1"; root="$(cd "$(dirname "$0")/.." && pwd)"
row=$(grep -E ",[a-z]+/$n," "$root/.refs/audit.csv" | head -1); [ -n "$row" ] || { echo "no audit row for $n (run: node scripts/audit.mjs $n --shoot)"; exit 1; }
item=$(echo "$row" | cut -d, -f2)
id=$(echo "$row" | cut -d, -f1); fm=$(echo "$row" | cut -d, -f4); t="${2:-${fm#*@}}"
rh=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$root/.refs/$item/001.jpg")
shot="$root/.refs/shots/$id@$t.png"
H=$((rh/2)) WAIT_MS=$t bash "$root/scripts/shot.sh" "$id" "$shot" >/dev/null
LOW_T=$(grep -q "$item\"" "$root/scripts/lowt.json" 2>/dev/null && echo 1 || echo 0) node "$root/scripts/compare.mjs" "$shot" "$root/.refs/$item"
node "$root/scripts/bandcheck.mjs" "$n" | tail -n +2
