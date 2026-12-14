// Accessibility + interaction sweep over every "Overview" story.
// usage: node scripts/a11y.mjs [filter] [--conc=4] [--settle=1500] [--details=path] [--globals=theme:light]   (Storybook must run on :6006)
// --globals: Storybook globals for the run (the light theme: --globals=theme:light). --details: write the violation details there instead of .refs/a11y-details.txt and leave .refs/a11y.csv alone (for parallel runs).
// --settle: ms to wait after load before measuring. Stories with entrance fades report transient contrast at the default; use e.g. --settle=9000 to measure the settled state.
import { spawn, execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const SB = "http://localhost:6006";
import { CHROME } from "./chrome-path.mjs";
const args = process.argv.slice(2);
const conc = Number((args.find((a) => a.startsWith("--conc=")) ?? "--conc=4").slice(7));
const settle = Number((args.find((a) => a.startsWith("--settle=")) ?? "--settle=1500").slice(9));
const globalsArg = (args.find((a) => a.startsWith("--globals=")) ?? "").slice(10); // e.g. theme:light or theme:light;style:classic
const detailsOut = (args.find((a) => a.startsWith("--details=")) ?? "").slice(10);
const filter = args.find((a) => !a.startsWith("--"));
const axeSrc = readFileSync("node_modules/axe-core/axe.min.js", "utf8");
const tmp = mkdtempSync(join(tmpdir(), "a11y-"));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const index = await (await fetch(`${SB}/index.json`)).json();
let stories = Object.values(index.entries).filter((e) => e.type === "story" && e.name === "Overview");
if (filter) { const fs = filter.split(",").map((x) => x.toLowerCase()); stories = stories.filter((e) => fs.some((f) => e.id.includes(f) || e.title.toLowerCase().includes(f))); }
const cat = (e) => e.title.split("/")[0];
const MOTION_CATS = new Set(["Motion", "Illustrations", "Blocks", "Screens"]);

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

async function openTab() {
  const { targetId } = await send("Target.createTarget", { url: "about:blank" });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s("Page.enable"); await s("Runtime.enable");
  await s("Emulation.setDeviceMetricsOverride", { width: 894, height: 700, deviceScaleFactor: 1, mobile: false });
  await s("Emulation.setFocusEmulationEnabled", { enabled: true });
  return { s, targetId, sessionId };
}
async function goto(tab, url) {
  let done; const p = new Promise((r) => (done = r));
  const l = (m) => { if (m.sessionId === tab.sessionId && m.method === "Page.loadEventFired") done(); };
  listeners.push(l);
  await tab.s("Page.navigate", { url });
  await Promise.race([p, sleep(20000)]);
  listeners.splice(listeners.indexOf(l), 1);
  await sleep(settle);
}
const ev = async (tab, expression) => {
  const r = await tab.s("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? "eval error");
  return r.result.value;
};
const shot = async (tab) => Buffer.from((await tab.s("Page.captureScreenshot", { format: "png" })).data, "base64");

function motionAmount(a, b) {
  if (a.equals(b)) return 0;
  const ia = join(tmp, `a${Math.random().toString(36).slice(2)}.png`), ib = ia.replace(/\.png$/, "b.png");
  writeFileSync(ia, a); writeFileSync(ib, b);
  try {
    const r = execFileSync("ffmpeg", ["-v", "info", "-i", ia, "-i", ib, "-filter_complex", "[0][1]blend=all_mode=difference,signalstats,metadata=print:file=-", "-f", "null", "-"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    const m = r.match(/YAVG=([\d.]+)/); return m ? Number(m[1]) : 99;
  } catch { return 99; }
}

const FOCUS_STYLE = `(()=>{const e=document.activeElement;const c=getComputedStyle(e);return JSON.stringify([c.outlineStyle,c.outlineWidth,c.outlineColor,c.boxShadow,c.borderColor,c.backgroundColor,c.color,c.filter,c.transform,c.textDecorationLine,c.opacity])})()`;
const FOCUS_INFO = `(()=>{const e=document.activeElement;if(!e||e===document.body||e===document.documentElement)return null;return {tag:e.tagName.toLowerCase(),label:(e.getAttribute('aria-label')||e.textContent||'').trim().slice(0,30),cls:String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className).slice(0,50)}})()`;

async function tabPass(tab) {
  const bad = []; const seen = new Set();
  await ev(tab, "document.activeElement && document.activeElement.blur(); window.scrollTo(0,0)");
  for (let i = 0; i < 8; i++) {
    for (const type of ["keyDown", "keyUp"]) await tab.s("Input.dispatchKeyEvent", { type, key: "Tab", code: "Tab", windowsVirtualKeyCode: 9 });
    await sleep(120);
    const info = await ev(tab, FOCUS_INFO);
    if (!info) continue;
    const key = JSON.stringify(info);
    if (seen.has(key)) continue; seen.add(key);
    const focused = await ev(tab, FOCUS_STYLE);
    // unfocused style: blur, read, then restore focus
    const unf = await ev(tab, `(()=>{const e=document.activeElement;e.blur();const c=getComputedStyle(e);const r=JSON.stringify([c.outlineStyle,c.outlineWidth,c.outlineColor,c.boxShadow,c.borderColor,c.backgroundColor,c.color,c.filter,c.transform,c.textDecorationLine,c.opacity]);e.focus({focusVisible:true});return r})()`);
    await sleep(350); // let focus transitions settle
    const focused2 = await ev(tab, FOCUS_STYLE);
    const unf2 = unf;
    if (focused2 === unf2 && focused === unf2) bad.push(`${info.tag}[${info.label || info.cls}]`);
  }
  return bad;
}

async function runStory(e) {
  const url = `${SB}/iframe.html?id=${e.id}&viewMode=story${globalsArg ? `&globals=${globalsArg}` : ""}`;
  const row = { id: e.id, category: cat(e), violations: 0, critical: 0, serious: 0, moderate: 0, minor: 0, reducedMotionMoving: "", focusWithoutStyle: 0, details: [] };
  const tab = await openTab();
  try {
    await goto(tab, url);
    await ev(tab, axeSrc);
    const res = await ev(tab, `axe.run(document.querySelector('#storybook-root') ?? document, {resultTypes:['violations']}).then(r=>JSON.stringify(r.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,t:v.nodes[0].target.join(' '),c:[...new Set(v.nodes.map(n=>{const d=(n.any[0]||{}).data||{};return d.fgColor?d.fgColor+'/'+d.bgColor+'@'+d.contrastRatio:''}).filter(Boolean))].join(' '),h:v.nodes[0].html.slice(0,90),g:v.impact==='critical'?v.nodes[0].any.concat(v.nodes[0].all,v.nodes[0].none).map(c=>c.message).join(';'):'',m:v.id==='label-content-name-mismatch'?v.nodes.slice(0,3).map(n=>{const e=document.querySelector(n.target[0]);return e?JSON.stringify([e.getAttribute('aria-label'),(e.innerText||'').replace(/\\s+/g,' ').trim().slice(0,60)]):''}).join(' || '):''}))))`);
    const v = JSON.parse(res);
    row.violations = v.length;
    for (const x of v) { row[x.impact] = (row[x.impact] ?? 0) + 1; row.details.push(`${x.impact}:${x.id}x${x.n}@${x.t.slice(0, 80)} ${x.c} ${x.id==='color-contrast'?'':x.h} ${x.m} ${x.g}`); }
    const bad = await tabPass(tab);
    row.focusWithoutStyle = bad.length;
    bad.forEach((b) => row.details.push(`focus:${b}`));
    if (MOTION_CATS.has(row.category)) {
      await tab.s("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
      await goto(tab, url);
      const a = await shot(tab); await sleep(800); const b = await shot(tab);
      const amt = motionAmount(a, b);
      row.reducedMotionMoving = amt > 0.15 ? "1" : "0";
      if (amt > 0.15) row.details.push(`motion:yavg=${amt.toFixed(2)}`);
    }
  } catch (err) { row.details.push("error:" + err.message); }
  finally { try { await send("Target.closeTarget", { targetId: tab.targetId }); } catch {} }
  return row;
}

const rows = []; let qi = 0;
await Promise.all(Array.from({ length: conc }, async () => {
  while (qi < stories.length) { const e = stories[qi++]; const r = await runStory(e); rows.push(r); process.stderr.write(`\r${rows.length}/${stories.length}`); }
}));
process.stderr.write("\n");
rows.sort((a, b) => a.id.localeCompare(b.id));
const csvPath = ".refs/a11y.csv";
let existing = new Map();
if (filter) { try { for (const l of readFileSync(csvPath, "utf8").split("\n").slice(1).filter(Boolean)) existing.set(l.split(",")[0], l); } catch {} }
const line = (r) => [r.id, r.category, r.violations, r.critical ?? 0, r.serious ?? 0, r.reducedMotionMoving, r.focusWithoutStyle].join(",");
for (const r of rows) existing.set(r.id, line(r));
mkdirSync(".refs", { recursive: true });
if (!detailsOut) writeFileSync(csvPath, "id,category,violations,critical,serious,reducedMotionMoving,focusWithoutStyle\n" + [...existing.entries()].sort((a, b) => a[0].localeCompare(b[0])).map((x) => x[1]).join("\n") + "\n");
writeFileSync(detailsOut || ".refs/a11y-details.txt", rows.filter((r) => r.details.length).map((r) => `${r.id}\n  ${r.details.join("\n  ")}`).join("\n") + "\n");
const sum = (f) => rows.reduce((n, r) => n + f(r), 0);
console.log(`stories ${rows.length}; with violations ${rows.filter((r) => r.violations).length}`);
console.log(`impact: critical ${sum((r) => r.critical ?? 0)} serious ${sum((r) => r.serious ?? 0)} moderate ${sum((r) => r.moderate ?? 0)} minor ${sum((r) => r.minor ?? 0)}`);
console.log(`reduced-motion movers ${rows.filter((r) => r.reducedMotionMoving === "1").length}; focus-without-style stories ${rows.filter((r) => r.focusWithoutStyle).length}`);
ws.close(); proc.kill();
process.exit(0);
