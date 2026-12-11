// Lists horizontal content bands (y ranges, CSS px at 894 wide) and the x-extent of each band for an image.
// usage: node scripts/bands.mjs <image> [minGap=3]   -> "y0-y1 (h) x0-x1" per band. Compare a recording frame with a shot.
import { execFileSync } from "node:child_process";
const W = 894, f = process.argv[2], gap = +(process.argv[3] ?? 3);
const g = execFileSync("ffmpeg", ["-v", "error", "-i", f, "-vf", `scale=${W}:-2:flags=area,format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1 << 28 });
const H = g.length / W; const hist = new Uint32Array(256); for (let i = 0; i < g.length; i += 5) hist[g[i]]++;
const bg = hist.indexOf(Math.max(...hist)); const out = []; let cur = null, miss = 0;
for (let y = 10; y < H - 10; y++) {
  let x0 = W, x1 = -1; for (let x = 10; x < W - 10; x++) if (Math.abs(g[y * W + x] - bg) > 30) { if (x < x0) x0 = x; x1 = x; }
  if (x1 >= 0) { cur ??= { y0: y, y1: y, x0, x1 }; cur.y1 = y; cur.x0 = Math.min(cur.x0, x0); cur.x1 = Math.max(cur.x1, x1); miss = 0; }
  else if (cur && ++miss > gap) { out.push(cur); cur = null; }
}
if (cur) out.push(cur);
console.log(`H=${H}`); for (const b of out) console.log(`${b.y0}-${b.y1} (${b.y1 - b.y0 + 1}) x ${b.x0}-${b.x1} (${b.x1 - b.x0 + 1})`);
