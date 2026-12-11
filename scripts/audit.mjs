// Audits every "--overview" story against its recording with the offset-tolerant metric (scripts/compare.mjs)
// and writes .refs/audit.csv: id,item,score,frame@ms,dW,dH,dX,dY,status.
// usage: node scripts/audit.mjs [filter-substring] [--shoot]   (--shoot re-screenshots via Storybook on :6006)
// Calibration: a lossless-vs-h264/jpeg self comparison scores ~0.99, but 1px text shifts cost ~0.2, so: pass = |dW|,|dH|<=4px AND score>=0.85; review = size ok or score>=0.8; else fix.
// Items whose recording includes docs-page chrome (bbox far larger than ours) show up as large dW/dH: list them in
// scripts/crops.json later instead of fixing the component.
import { execFile, execFileSync } from "node:child_process";
import { promisify } from "node:util";
import { writeFileSync, readFileSync, existsSync, renameSync } from "node:fs";
const run = promisify(execFile);
const root = new URL("..", import.meta.url).pathname;
const args = process.argv.slice(2), shoot = args.includes("--shoot"), filter = args.find((a) => !a.startsWith("--")) ?? "";
const idx = await (await fetch("http://localhost:6006/index.json")).json();
const catOf = (g) => ({ motion: "motion", illustrations: "illustrations", blocks: "blocks", screens: "screens" })[g.toLowerCase()] ?? "components";
const entries = Object.values(idx.entries).filter((e) => e.type === "story" && e.name === "Overview" && e.id.includes(filter));
const lowT = existsSync(root + "scripts/lowt.json") ? JSON.parse(readFileSync(root + "scripts/lowt.json", "utf8")) : [];   // items needing a lower bbox threshold
const csvPath = root + ".refs/audit.csv";
const rows = new Map(existsSync(csvPath) ? readFileSync(csvPath, "utf8").trim().split("\n").slice(1).map((l) => [l.split(",")[0], l]) : []);
const one = async (e) => {
  const item = `${catOf(e.title.split("/")[0])}/${e.importPath.split("/").slice(-2, -1)[0]}`;
  const shot = `${root}.refs/shots/${e.id}.png`;
  try {
    if (!existsSync(`${root}videos/${item}-dark.mp4`)) return rows.set(e.id, `${e.id},${item},,,,,,,no-recording`);
    if (!existsSync(`${root}.refs/${item}`)) execFileSync("bash", [root + "scripts/frames.sh", item, "4"]);
    const rh = +execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=height", "-of", "csv=p=0", `${root}.refs/${item}/001.jpg`], { encoding: "utf8" });
    // Animations have unknown phase: shoot at several virtual times and keep the best match.
    let r = { s: -1 };
    for (const t of [300, 1000, 1500, 3500, 6000]) {
      const sp = `${root}.refs/shots/${e.id}@${t}.png`;
      if (shoot || !existsSync(sp)) await run("bash", [root + "scripts/shot.sh", e.id, sp], { env: { ...process.env, H: String(rh / 2), WAIT_MS: String(t) } });
      if (!existsSync(sp)) continue;
      const { stdout } = await run("node", [root + "scripts/compare.mjs", sp, `${root}.refs/${item}`, "--json"], { maxBuffer: 1 << 24, env: { ...process.env, LOW_T: lowT.includes(item) ? "1" : "0" } });
      const c = JSON.parse(stdout); if (c.s > r.s) r = { ...c, t };
    }
    const size = Math.abs(r.dw) <= 4 && Math.abs(r.dh) <= 4;
    // Block-SSIM punishes 1px text shifts, so geometry (bbox size delta) is the primary gate; score ranks work.
    const status = size && r.s >= 0.85 ? "pass" : size || r.s >= 0.8 ? "review" : "fix";
    rows.set(e.id, [e.id, item, r.s.toFixed(3), `${r.frame}@${r.t}`, r.dw, r.dh, r.dx, r.dy, status].join(","));
  } catch { rows.set(e.id, `${e.id},${item},,,,,,,error`); }
};
const q = [...entries]; await Promise.all(Array.from({ length: 4 }, async () => { for (let e; (e = q.shift()); ) await one(e); }));
// Concurrent runs (several agents) must not drop each other's rows: re-read the file now, overlay only the rows this run
// measured, then write atomically via rename.
const fresh = new Map(existsSync(csvPath) ? readFileSync(csvPath, "utf8").trim().split("\n").slice(1).map((l) => [l.split(",")[0], l]) : []);
for (const e of entries) if (rows.has(e.id)) fresh.set(e.id, rows.get(e.id));
const tmp = `${csvPath}.${process.pid}.tmp`;
writeFileSync(tmp, "id,item,score,frame@ms,dW,dH,dX,dY,status\n" + [...fresh.values()].sort().join("\n") + "\n");
renameSync(tmp, csvPath);
rows.clear(); for (const [k, v] of fresh) rows.set(k, v);
const c = {}; for (const l of rows.values()) { const s = l.split(",")[8]; c[s] = (c[s] ?? 0) + 1; } console.log(c);
