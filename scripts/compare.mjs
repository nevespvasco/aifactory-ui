// Offset-tolerant comparison of a story shot vs every frame of its recording.
// usage: node scripts/compare.mjs <shot.png> <refs-dir> [--json]
// Recordings are crops of a docs page, so content is not always at the same x/y as in our stage: we find the
// content bbox (pixels != dominant background) of both images, align them at the bbox origin and compute a
// block-SSIM (8x8, gray) on the overlap. Also reports bbox size/position deltas in CSS px (894-wide space).
import { execFileSync } from "node:child_process";
import { readdirSync } from "node:fs";
const W = 894;
const raw = (args, h) => execFileSync("ffmpeg", ["-v", "error", ...args, "-vf", `scale=${W}:${h ?? -2}:flags=area,format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1 << 29 });
const [shotArg, refsDir] = process.argv.slice(2, 4); const shotPath = shotArg.split(",")[0];
const refNames = readdirSync(refsDir).filter((f) => f.endsWith(".jpg")).sort();
const first = raw(["-i", shotPath]); const H = first.length / W;           // shot height at 894 wide
const refBuf = raw(["-framerate", "1", "-i", `${refsDir}/%03d.jpg`], H);   // all frames, forced to the shot's size
const fsz = W * H;
// Recordings of the docs site include a toolbar (Preview/Code/Copy) above the rounded canvas. For ref frames we
// start the bbox search below the first uniform band that follows the toolbar.
const canvasTop = (g) => {
  // The docs toolbar ends with a bright white "Copy" button at the right edge (x 830-894). Canvas starts ~14px below it.
  let y0 = -1, y1 = -1;
  for (let y = 0; y < Math.min(H - 40, 400); y++) {
    let n = 0; for (let x = 832; x < W - 2; x++) if (g[y * W + x] > 200) n++;
    if (n >= 14) { if (y0 < 0) y0 = y; y1 = y; } else if (y0 >= 0 && y - y1 > 3) break;
  }
  return y0 >= 0 && (y1 - y0 >= 10 || y0 <= 12) ? y1 + 14 : 0;   // also accept the bottom sliver of a Copy button scrolled off the top                       // 0 = recording has no docs chrome
};
const bbox = (g, top = 0, T0 = 30) => {
  const M = 10, T = T0, MX = top ? 30 : M;
  const hist = new Uint32Array(256); for (let y = Math.max(M, top); y < H - M; y += 3) for (let x = MX; x < W - MX; x += 3) hist[g[y * W + x]]++;   // bg estimated inside the canvas only
  const bg = hist.indexOf(Math.max(...hist));   // with chrome the rounded canvas border sits at the sides: skip it           // ignore 10px rim (border/rounded corners)
  let x0 = W, y0 = H, x1 = 0, y1 = 0; const rows = new Uint16Array(H), cols = new Uint16Array(W);
  for (let y = Math.max(M, top); y < H - M; y++) for (let x = MX; x < W - MX; x++) if (Math.abs(g[y * W + x] - bg) > T) { rows[y]++; cols[x]++; }
  for (let y = 0; y < H; y++) if (rows[y] > 3) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  for (let x = 0; x < W; x++) if (cols[x] > 3) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
  return x1 > x0 ? { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 } : { x0: 0, y0: 0, x1: W - 1, y1: H - 1, w: W, h: H };
};
// Low-contrast cards (card colour ~ canvas colour) only show their text at T=30; those items opt in to T=8.
const FULL = refsDir.includes("/screens/");   // full-bleed app screenshots: no docs chrome, compare the whole frame in place
const LOW = process.env.LOW_T === "1";   // opt-in per item (scripts/lowt.json): card nearly the same colour as the canvas
const bboxAuto = (g, top = 0) => FULL ? { x0: 0, y0: 0, x1: W - 1, y1: H - 1, w: W, h: H } : bbox(g, top, LOW ? 8 : 30);
const ssim = (a, ab, b, bb, w, h) => {
  let sum = 0, n = 0; const C1 = 6.5025, C2 = 58.5225;
  for (let by = 0; by + 8 <= h; by += 4) for (let bx = 0; bx + 8 <= w; bx += 4) {
    let ma = 0, mb = 0; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { ma += a[(ab.y0 + by + y) * W + ab.x0 + bx + x]; mb += b[(bb.y0 + by + y) * W + bb.x0 + bx + x]; }
    ma /= 64; mb /= 64; let va = 0, vb = 0, cv = 0;
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const p = a[(ab.y0 + by + y) * W + ab.x0 + bx + x] - ma, q = b[(bb.y0 + by + y) * W + bb.x0 + bx + x] - mb; va += p * p; vb += q * q; cv += p * q; }
    va /= 63; vb /= 63; cv /= 63;
    sum += ((2 * ma * mb + C1) * (2 * cv + C2)) / ((ma * ma + mb * mb + C1) * (va + vb + C2)); n++;
  }
  return n ? sum / n : 0;
};
// The toolbar is static across a recording, but its Copy button can be cropped/occluded in some frames: reuse the
// most common detected canvas top for frames where detection fails.
const tops = refNames.map((_, i) => canvasTop(refBuf.subarray(i * fsz, (i + 1) * fsz)));
const cnt = new Map(); for (const t of tops) if (t > 0) cnt.set(t, (cnt.get(t) ?? 0) + 1);
const itemTop = [...cnt.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;
const sb = bboxAuto(first); let best = { s: -1, raw: 0, frame: 0, dw: 0, dh: 0, dx: 0, dy: 0, sw: sb.w, sh: sb.h, rw: 0, rh: 0, clip: true };
for (let i = 0; i < refNames.length; i++) {
  const r = refBuf.subarray(i * fsz, (i + 1) * fsz), rb = bboxAuto(r, (tops[i] || itemTop) + (tops[i] || itemTop ? 10 : 0));
  if (!FULL && rb.w > W * 0.93 && rb.h > H * 0.93 - (tops[i] || itemTop)) continue;                    // bbox = whole frame: no usable content in this frame
  const clipB = rb.y1 >= H - 14, clipR = rb.x1 >= W - 14;                      // recording cut off by its viewport
  const w = Math.min(sb.w, rb.w), h = Math.min(sb.h, rb.h);
  const pw = clipR ? 1 : Math.min(sb.w, rb.w) / Math.max(sb.w, rb.w), ph = clipB ? 1 : Math.min(sb.h, rb.h) / Math.max(sb.h, rb.h);
  const s = ssim(first, sb, r, rb, w, h);
  // penalise size mismatch so a tiny overlap can't score high
  const sc = s * pw * ph;
  if (sc > best.s) best = { s: sc, raw: s, frame: i + 1, dw: sb.w - rb.w, dh: sb.h - rb.h, dx: sb.x0 - rb.x0, dy: sb.y0 - rb.y0, sw: sb.w, sh: sb.h, rw: rb.w, rh: rb.h, clip: clipB || clipR };
}
const f = (v) => Math.max(0, v).toFixed(3);   // s<0 = no usable reference frame (empty/chrome-only)
if (process.argv.includes("--json")) console.log(JSON.stringify(best));
else console.log(`${f(best.s)} frame=${best.frame} size(shot ref)=${best.sw}x${best.sh} ${best.rw}x${best.rh} dW=${best.dw} dH=${best.dh} dX=${best.dx} dY=${best.dy}${best.clip ? " (ref clipped)" : ""}`);
