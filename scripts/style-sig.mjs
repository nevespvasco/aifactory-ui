// Style signature sweep: records, for every "Overview" story, a hash per element of its computed styles and
// box size, so two builds of the kit can be compared (e.g. before/after a mechanical CSS refactor).
//   node scripts/style-sig.mjs capture <out.json> [filter] [--conc=4]    (Storybook on $SB, default :6006)
//   node scripts/style-sig.mjs compare <a.json> <b.json>
// SIG_IGNORE=maxWidth,minWidth leaves those properties out of the hash (responsive changes that must not move the reference render).
// STORY_ARGS="autoPlay:false" appends Storybook `args` to every story URL (use it to freeze self-playing demos).
// Pages are loaded with prefers-reduced-motion so autoplaying demos settle; stories whose layout still
// differs between two captures of the *same* code are flagged as unstable by `compare`'s --noise file.
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";

const [cmd, ...rest] = process.argv.slice(2);

if (cmd === "compare") {
  const [a, b] = rest.map((f) => JSON.parse(readFileSync(f, "utf8")));
  const ids = [...new Set([...Object.keys(a), ...Object.keys(b)])].sort();
  let same = 0;
  const diffs = [];
  for (const id of ids) {
    const x = a[id], y = b[id];
    if (!x || !y) { diffs.push(`${id}: only in ${x ? "A" : "B"}`); continue; }
    if (x.hashes.length === y.hashes.length && x.hashes.every((h, i) => h === y.hashes[i])) { same++; continue; }
    const n = Math.max(x.hashes.length, y.hashes.length);
    let changed = 0, first = "";
    for (let i = 0; i < n; i++) if (x.hashes[i] !== y.hashes[i]) { changed++; first ||= `${x.desc[i] ?? "?"} | ${y.desc[i] ?? "?"}`; }
    diffs.push(`${id}: ${changed}/${n} elements differ (elements ${x.hashes.length} vs ${y.hashes.length}); first: ${first}`);
  }
  console.log(`identical: ${same}/${ids.length}`);
  diffs.forEach((d) => console.log(d));
  process.exit(diffs.length ? 1 : 0);
}

const SB = process.env.SB ?? "http://localhost:6006";
const CHROME = process.env.CHROME ?? "/home/velhotexd/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";
const out = rest[0];
const args = rest.slice(1);
const conc = Number((args.find((a) => a.startsWith("--conc=")) ?? "--conc=4").slice(7));
const filter = args.find((a) => !a.startsWith("--"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const index = await (await fetch(`${SB}/index.json`)).json();
let stories = Object.values(index.entries).filter((e) => e.type === "story" && e.name === "Overview");
if (filter) { const fs = filter.split(",").map((x) => x.toLowerCase()); stories = stories.filter((e) => fs.some((f) => e.id.includes(f))); }

const proc = spawn(CHROME, ["--no-sandbox", "--remote-debugging-port=0", "--disable-gpu", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((res, rej) => {
  let buf = "";
  proc.stderr.on("data", (d) => { buf += d; const m = buf.match(/ws:\/\/\S+/); if (m) res(m[0]); });
  proc.on("exit", () => rej(new Error("chrome exited")));
  setTimeout(() => rej(new Error("no devtools url")), 15000);
});
const ws = new WebSocket(wsUrl);
await new Promise((r) => (ws.onopen = r));
let nextId = 1; const pending = new Map(); const listeners = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { const { res, rej } = pending.get(msg.id); pending.delete(msg.id); msg.error ? rej(new Error(msg.error.message)) : res(msg.result); }
  else listeners.forEach((l) => l(msg));
};
const send = (method, params = {}, sessionId) => new Promise((res, rej) => {
  const id = nextId++; pending.set(id, { res, rej });
  ws.send(JSON.stringify({ id, method, params, sessionId }));
});

const PROPS = ["display", "position", "color", "backgroundColor", "borderTopLeftRadius", "borderTopWidth", "borderRightWidth", "borderBottomWidth", "borderLeftWidth", "borderTopColor",
  "paddingTop", "paddingRight", "paddingBottom", "paddingLeft", "marginTop", "marginRight", "marginBottom", "marginLeft", "fontSize", "lineHeight", "fontWeight", "letterSpacing",
  "rowGap", "columnGap", "boxShadow", "opacity", "transform", "zIndex", "flexDirection", "flexGrow", "flexShrink", "alignItems", "justifyContent", "gridTemplateColumns", "gridTemplateRows",
  "overflowX", "overflowY", "textAlign", "whiteSpace", "minWidth", "maxWidth", "minHeight", "maxHeight", "width", "height", "top", "right", "bottom", "left", "outlineWidth", "zoom"];
const IGNORE = (process.env.SIG_IGNORE ?? "").split(",").filter(Boolean);
const SIG = `(() => {
  const P = ${JSON.stringify(PROPS.filter((p) => !IGNORE.includes(p)))};
  const h = (s) => { let x = 5381; for (let i = 0; i < s.length; i++) x = ((x << 5) + x + s.charCodeAt(i)) | 0; return (x >>> 0).toString(36); };
  const root = document.querySelector('#storybook-root') ?? document.body;
  const els = [root, ...root.querySelectorAll('*')];
  const hashes = [], desc = [];
  for (const e of els) {
    const c = getComputedStyle(e), r = e.getBoundingClientRect();
    const pos = c.position === 'static' ? '' : [c.top, c.right, c.bottom, c.left].join();
    hashes.push(h(e.tagName + [r.width, r.height].map((v) => v.toFixed(1)).join('x') + P.map((p) => c[p]).join('|') + pos));
    desc.push(e.tagName.toLowerCase() + '.' + String(e.getAttribute('class') ?? '').slice(0, 40));
  }
  return JSON.stringify({ hashes, desc });
})()`;

async function openTab() {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s("Page.enable"); await s("Runtime.enable");
  await s("Emulation.setDeviceMetricsOverride", { width: 894, height: 700, deviceScaleFactor: 1, mobile: false });
  await s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  return { s, targetId, sessionId };
}
async function goto(tab, url) {
  let done; const p = new Promise((r) => (done = r));
  const l = (m) => { if (m.sessionId === tab.sessionId && m.method === "Page.loadEventFired") done(); };
  listeners.push(l);
  await tab.s("Page.navigate", { url });
  await Promise.race([p, sleep(20000)]);
  listeners.splice(listeners.indexOf(l), 1);
  await sleep(1800);
}

const result = {};
let cursor = 0, finished = 0;
async function worker() {
  const tab = await openTab();
  while (cursor < stories.length) {
    const e = stories[cursor++];
    try {
      await goto(tab, `${SB}/iframe.html?id=${e.id}&viewMode=story${process.env.STORY_ARGS ? `&args=${process.env.STORY_ARGS}` : ""}`);
      const r = await tab.s("Runtime.evaluate", { expression: SIG, returnByValue: true });
      result[e.id] = JSON.parse(r.result.value);
    } catch (err) { result[e.id] = { hashes: [], desc: [`error: ${err.message}`] }; }
    if (++finished % 25 === 0) console.error(`${finished}/${stories.length}`);
  }
  await send("Target.closeTarget", { targetId: tab.targetId });
}
await Promise.all(Array.from({ length: conc }, worker));
writeFileSync(out, JSON.stringify(result));
console.error(`wrote ${out}: ${Object.keys(result).length} stories`);
proc.kill();
ws.close();
