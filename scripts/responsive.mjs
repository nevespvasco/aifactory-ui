// Responsive sweep: loads every story at several viewport widths and reports layout failures numerically (no screenshots).
//   node scripts/responsive.mjs [filter] [--widths=375,768,1280,1920] [--all] [--summary] [--json] [--conc=4] [--out=.refs/responsive.csv]
//   node scripts/responsive.mjs --report [--out=...]     table of failing/total per group x width from an existing csv
//   --summary after a run prints that table instead of the per-story list.
//   filter   comma list of story-id substrings (like style-sig.mjs); default: every "Overview" story.
//   --all    every story, not only "Overview", measured at the widest of --widths only (use it to catch console errors).
// Screens (stage: "screen") run twice: variant "stage" (the default zoomed stage) and variant "fluid" (&globals=fluid:true).
// A story FAILS at a width when it has: page overflow, content outside the viewport (right OR left, not clipped by an overflow
// ancestor), single-line text clipped without an ellipsis, text/controls cut off by an overflow:hidden ancestor, text squeezed into a sliver, or a console/React error.
// Needs Storybook on $SB (default :6006). Output: .refs/responsive.csv (one row per story x variant x width).
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { dirname } from "node:path";

const args = process.argv.slice(2);
const opt = (name, def) => (args.find((a) => a.startsWith(`--${name}=`)) ?? `--${name}=${def}`).split("=").slice(1).join("=");
const flag = (name) => args.includes(`--${name}`);
const SB = process.env.SB ?? "http://localhost:6006";
const CHROME = process.env.CHROME ?? "/home/velhotexd/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell";
const widths = opt("widths", "375,768,1280,1920").split(",").map(Number);
const conc = Number(opt("conc", 4));
const outFile = opt("out", ".refs/responsive.csv");
const filter = args.find((a) => !a.startsWith("--"));
// scripts/responsive-allow.json: { "<story id>": ["clipped" | "cut" | "off" | "crushed" | "errors" | "doc", ...] } = intentional, ignored kinds.
const allow = process.env.RESP_NO_ALLOW ? {} : existsSync(new URL("./responsive-allow.json", import.meta.url)) ? JSON.parse(readFileSync(new URL("./responsive-allow.json", import.meta.url), "utf8")) : {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function report() {
  if (!existsSync(outFile)) { console.error(`no ${outFile}`); process.exit(1); }
  const rows = readFileSync(outFile, "utf8").trim().split("\n").slice(1).map((l) => l.split(","));
  const ws = [...new Set(rows.map((r) => r[3]))].sort((a, b) => a - b);
  const groups = [...new Set(rows.map((r) => r[1]))].sort();
  const pad = (v, n) => String(v).padEnd(n);
  console.log(pad("group (failing/total)", 24) + ws.map((w) => pad(w, 12)).join(""));
  for (const g of groups) {
    console.log(pad(g, 24) + ws.map((w) => {
      const rs = rows.filter((r) => r[1] === g && r[3] === w);
      return pad(`${rs.filter((r) => r[4] === "FAIL").length}/${rs.length}`, 12);
    }).join(""));
  }
  const failing = new Set(rows.filter((r) => r[4] === "FAIL").map((r) => r[0]));
  console.log(`\nfailing stories: ${failing.size} of ${new Set(rows.map((r) => r[0])).size}`);
}
if (flag("report")) { report(); process.exit(0); }

const index = await (await fetch(`${SB}/index.json`)).json();
let stories = Object.values(index.entries).filter((e) => e.type === "story" && (flag("all") || e.name === "Overview"));
if (filter) { const fs = filter.split(",").map((x) => x.toLowerCase()); stories = stories.filter((e) => fs.some((f) => e.id.includes(f))); }
const groupOf = (e) => String(e.title).split("/")[0].toLowerCase();
const isScreen = (e) => groupOf(e) === "screens";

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

const MEASURE = `(() => {
  const W = innerWidth;
  const root = document.querySelector('#storybook-root') ?? document.body;
  const sel = (e) => e.tagName.toLowerCase() + (e.getAttribute('class') ? '.' + String(e.getAttribute('class')).trim().split(/\\s+/).slice(0, 3).join('.') : '');
  const clippedByAncestor = (e) => {
    for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) {
      if (/(hidden|auto|scroll|clip)/.test(getComputedStyle(a).overflowX)) return true;
    }
    return false;
  };
  const doc = Math.max(0, document.documentElement.scrollWidth - W);
  const off = [], clipped = [], crushed = [], cut = [];
  const cutSet = new Set();
  const hiddenAnc = (e) => { for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) { const ox = getComputedStyle(a).overflowX; if (/(auto|scroll)/.test(ox)) return null; if (/(hidden|clip)/.test(ox)) return a; } return null; };
  const offSet = new Set();
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('svg') && e.tagName.toLowerCase() !== 'svg') continue;
    const c = getComputedStyle(e);
    if (c.display === 'none' || c.visibility === 'hidden') continue;
    const r = e.getBoundingClientRect();
    if (r.width === 0 && r.height === 0) continue;
    if (c.position === 'absolute' && r.width <= 1) continue;
    if ((r.right > W + 1 || r.left < -1) && !clippedByAncestor(e) && !(e.parentElement && offSet.has(e.parentElement))) {
      off.push(sel(e) + ' [' + Math.round(r.left) + ',' + Math.round(r.right) + ']');
      offSet.add(e);
    }
    if (e.clientWidth > 2 && /(hidden|clip)/.test(c.overflowX) && c.textOverflow !== 'ellipsis' && e.children.length === 0 && e.textContent.trim() && e.scrollWidth > e.clientWidth + 1 && c.whiteSpace === 'nowrap') {
      clipped.push(sel(e) + ' "' + e.textContent.trim().slice(0, 24) + '"');
    }
    if ((e.tagName === 'BUTTON' || e.tagName === 'A' || e.tagName === 'INPUT' || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) && c.textOverflow !== 'ellipsis' && !e.closest('[aria-hidden="true"]') && !(e.parentElement && cutSet.has(e.parentElement))) {
      const a = hiddenAnc(e);
      if (a && getComputedStyle(a).textOverflow !== 'ellipsis') {
        const ar = a.getBoundingClientRect();
        if (r.right > ar.right + 1.5 || r.left < ar.left - 1.5) { cut.push(sel(e) + ' ' + Math.round(r.right - ar.right) + 'px'); cutSet.add(e); }
      }
    }
    const t = [...e.childNodes].find((n) => n.nodeType === 3 && n.textContent.trim().length > 3);
    if (t) {
      const rg = document.createRange(); rg.selectNodeContents(t);
      const b = rg.getBoundingClientRect();
      const lh = parseFloat(c.lineHeight) || parseFloat(c.fontSize) * 1.4;
      if (b.width < 40 && b.height > lh * 6) crushed.push(sel(e) + ' "' + t.textContent.trim().slice(0, 24) + '"');
    }
  }
  return JSON.stringify({ W, doc, off: off.slice(0, 5), nOff: off.length, clipped: clipped.slice(0, 5), nClipped: clipped.length, crushed: crushed.slice(0, 5), nCrushed: crushed.length, cut: cut.slice(0, 5), nCut: cut.length });
})()`;

async function openTab() {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s("Page.enable"); await s("Runtime.enable"); await s("Log.enable");
  await s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  const errors = [];
  listeners.push((m) => {
    if (m.sessionId !== sessionId) return;
    if (m.method === "Runtime.exceptionThrown") errors.push(String(m.params.exceptionDetails?.exception?.description ?? m.params.exceptionDetails?.text).split("\n")[0].slice(0, 140));
    if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") errors.push(m.params.args.map((a) => a.value ?? a.description ?? "").join(" ").split("\n")[0].slice(0, 140));
  });
  return { s, targetId, sessionId, errors };
}
async function goto(tab, url) {
  let done; const p = new Promise((r) => (done = r));
  const l = (m) => { if (m.sessionId === tab.sessionId && m.method === "Page.loadEventFired") done(); };
  listeners.push(l);
  await tab.s("Page.navigate", { url });
  await Promise.race([p, sleep(20000)]);
  listeners.splice(listeners.indexOf(l), 1);
  await sleep(1200);
}

// jobs: story x variant (all widths for one page load, resizing between them)
const jobs = [];
for (const e of stories) {
  const ws2 = flag("all") ? [Math.max(...widths)] : widths;
  if (isScreen(e)) { jobs.push({ e, variant: "stage", widths: ws2 }); jobs.push({ e, variant: "fluid", widths: ws2 }); }
  else jobs.push({ e, variant: "-", widths: ws2 });
}
const rows = [];
let cursor = 0, finished = 0;
async function worker() {
  const tab = await openTab();
  while (cursor < jobs.length) {
    const { e, variant, widths: ws2 } = jobs[cursor++];
    const url = `${SB}/iframe.html?id=${e.id}&viewMode=story${variant === "fluid" ? "&globals=fluid:true" : ""}`;
    try {
      tab.errors.length = 0;
      await tab.s("Emulation.setDeviceMetricsOverride", { width: ws2[0], height: 900, deviceScaleFactor: 1, mobile: false });
      await goto(tab, url);
      for (const w of [...ws2].sort((a, b) => b - a)) {
        await tab.s("Emulation.setDeviceMetricsOverride", { width: w, height: 900, deviceScaleFactor: 1, mobile: false });
        await sleep(450);
        const r = JSON.parse((await tab.s("Runtime.evaluate", { expression: MEASURE, returnByValue: true })).result.value);
        const errs = [...new Set(tab.errors)];
        const al = allow[e.id] ?? [];
        const fail = (r.doc > 0 && !al.includes("doc")) || (r.nOff > 0 && !al.includes("off")) || (r.nClipped > 0 && !al.includes("clipped")) || (r.nCrushed > 0 && !al.includes("crushed")) || (r.nCut > 0 && !al.includes("cut")) || (errs.length > 0 && !al.includes("errors"));
        rows.push({ id: e.id, group: groupOf(e), variant, width: w, status: fail ? "FAIL" : "ok", doc: r.doc, off: r.nOff, clipped: r.nClipped, crushed: r.nCrushed, cut: r.nCut, errors: errs.length, detail: [...r.off, ...r.cut.map((x) => "cut:" + x), ...r.clipped.map((x) => "clip:" + x), ...r.crushed.map((x) => "crush:" + x), ...errs.map((x) => "err:" + x)].join(" | ").replace(/,/g, ";") });
      }
    } catch (err) {
      for (const w of ws2) rows.push({ id: e.id, group: groupOf(e), variant, width: w, status: "FAIL", doc: 0, off: 0, clipped: 0, crushed: 0, cut: 0, errors: 1, detail: `err:${err.message}`.replace(/,/g, ";") });
    }
    if (++finished % 25 === 0) console.error(`${finished}/${jobs.length}`);
  }
  await send("Target.closeTarget", { targetId: tab.targetId });
}
await Promise.all(Array.from({ length: conc }, worker));

rows.sort((a, b) => a.id.localeCompare(b.id) || a.variant.localeCompare(b.variant) || a.width - b.width);
mkdirSync(dirname(outFile), { recursive: true });
const cols = ["id", "group", "variant", "width", "status", "doc", "off", "clipped", "crushed", "cut", "errors", "detail"];
writeFileSync(outFile, [cols.join(","), ...rows.map((r) => cols.map((c) => r[c]).join(","))].join("\n") + "\n");
proc.kill(); ws.close();

if (flag("json")) console.log(JSON.stringify(rows));
else {
  const fails = rows.filter((r) => r.status === "FAIL");
  console.log(`${rows.length} measurements, ${fails.length} failing, ${new Set(fails.map((r) => r.id)).size} of ${new Set(rows.map((r) => r.id)).size} stories`);
  if (!flag("summary")) for (const r of fails.slice(0, 60)) console.log(`${r.id} ${r.variant} @${r.width}: doc=${r.doc} off=${r.off} clip=${r.clipped} crush=${r.crushed} cut=${r.cut} err=${r.errors} ${r.detail.slice(0, 160)}`);
  else report();
}
