// Row-by-row structural check: pairs content bands of the best-matching recording frame with the story shot and reports
// differences that matter (missing/extra bands, y-gaps, heights, widths) while ignoring ~1px video blur.
// usage: node scripts/bandcheck.mjs [--all | name ...]  -> writes .refs/bandcheck.csv, prints items with real differences.
// Needs .refs/audit.csv (best frame + shot time per item). Tolerances: |dy gap|<=2, |dh|<=2, |dw|<=3 count as noise.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
const root = new URL("..", import.meta.url).pathname, W = 894;
const raw = (f, h) => execFileSync("ffmpeg", ["-v", "error", "-i", f, "-vf", `scale=${W}:${h ?? -2}:flags=area,format=gray`, "-f", "rawvideo", "-"], { maxBuffer: 1 << 28 });
const bands = (g, top, T) => {
  const H = g.length / W, hist = new Uint32Array(256);
  for (let y = Math.max(10, top); y < H - 10; y += 3) for (let x = 30; x < W - 30; x += 3) hist[g[y * W + x]]++;
  const bg = hist.indexOf(Math.max(...hist)), out = []; let cur = null, miss = 0;
  for (let y = Math.max(10, top); y < H - 10; y++) {
    let x0 = W, x1 = -1, n = 0; for (let x = 10; x < W - 10; x++) if (Math.abs(g[y * W + x] - bg) > T) { n++; if (x < x0) x0 = x; x1 = x; }
    if (n > 1) { cur ??= { y0: y, y1: y, x0, x1 }; cur.y1 = y; cur.x0 = Math.min(cur.x0, x0); cur.x1 = Math.max(cur.x1, x1); miss = 0; }
    else if (cur && ++miss > 2) { out.push(cur); cur = null; }
  }
  if (cur) out.push(cur); return out;
};
const canvasTop = (g) => { const H = g.length / W; let y0 = -1, y1 = -1; for (let y = 0; y < Math.min(H - 40, 400); y++) { let n = 0; for (let x = 832; x < W - 2; x++) if (g[y * W + x] > 200) n++; if (n >= 14) { if (y0 < 0) y0 = y; y1 = y; } else if (y0 >= 0 && y - y1 > 3) break; } return y0 >= 0 && (y1 - y0 >= 10 || y0 <= 12) ? y1 + 24 : 0; };
const lowT = existsSync(root + "scripts/lowt.json") ? JSON.parse(readFileSync(root + "scripts/lowt.json", "utf8")) : [];
const rows = readFileSync(root + ".refs/audit.csv", "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
const want = process.argv.slice(2).filter((a) => !a.startsWith("--")), res = [];
for (const [id, item, , fm, , , , , status] of rows) {
  if (status === "error" || !fm) continue; if (want.length && !want.some((w) => item.endsWith("/" + w))) continue;
  const [fr, t] = fm.split("@"), name = item.split("/")[1]; const T = lowT.includes(item) ? 8 : 30;
  const sg = raw(`${root}.refs/shots/${id}@${t}.png`), H = sg.length / W;
  const rg = raw(`${root}.refs/${item}/${String(fr).padStart(3, "0")}.jpg`, H);
  const sb = bands(sg, 0, T), rb = bands(rg, canvasTop(rg), T);
  const notes = []; if (sb.length !== rb.length) notes.push(`bands ${sb.length} vs ref ${rb.length}`);
  const n = Math.min(sb.length, rb.length); let worst = 0;
  for (let i = 1; i < n; i++) {                                   // gap between consecutive bands (offset-free)
    const gs = sb[i].y0 - sb[i - 1].y1, gr = rb[i].y0 - rb[i - 1].y1, d = gs - gr;
    if (Math.abs(d) > 2) { notes.push(`gap#${i} ${d > 0 ? "+" : ""}${d}`); worst = Math.max(worst, Math.abs(d)); }
  }
  for (let i = 0; i < n; i++) {
    const dh = (sb[i].y1 - sb[i].y0) - (rb[i].y1 - rb[i].y0), dw = (sb[i].x1 - sb[i].x0) - (rb[i].x1 - rb[i].x0);
    if (Math.abs(dh) > 2) { notes.push(`h#${i} ${dh > 0 ? "+" : ""}${dh}`); worst = Math.max(worst, Math.abs(dh)); }
    if (Math.abs(dw) > 3) { notes.push(`w#${i} ${dw > 0 ? "+" : ""}${dw}`); worst = Math.max(worst, Math.abs(dw) / 2); }
  }
  res.push([name, sb.length === rb.length ? notes.length ? "diff" : "ok" : "count", worst.toFixed(0), notes.slice(0, 8).join("; ")]);
}
res.sort((a, b) => (b[1] === "count") - (a[1] === "count") || b[2] - a[2]);
if (!want.length) writeFileSync(root + ".refs/bandcheck.csv", "item,status,worst,notes\n" + res.map((r) => r.join(",")).join("\n") + "\n");
const c = {}; for (const r of res) c[r[1]] = (c[r[1]] ?? 0) + 1; console.log(c);
if (want.length) for (const r of res) console.log(r.join(" | "));
