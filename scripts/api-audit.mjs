// Static audit of the "Component API contract" (CONVENTIONS.md): one row per kit item, one column per rule.
// It is a heuristic on the source text (no Storybook needed), meant as a progress metric: an item is done when it has no findings.
//   node scripts/api-audit.mjs [filter ...] [--summary] [--json] [--fail]
// filters are substrings of "<group>/<folder>" (e.g. `agent-queue`, `screens/`). --fail exits 1 when any shown item has findings.
// To accept a finding on purpose, put `// api-audit-ignore <rule> <why>` anywhere in the item's files.
import { readdirSync, readFileSync, existsSync, statSync } from "node:fs";
import { join } from "node:path";

const GROUPS = ["components", "blocks", "screens", "motion", "illustrations"];
const RULES = {
  copy: "literal aria-label/placeholder/title or JSX text (should come from `labels`)",
  "dead-button": "button/link with no handler, href, spread or asChild",
  "no-callback": "has interactive elements but no `onX` callback prop",
  "mirror-state": "useState(prop): prop copied into internal state (use items/defaultItems/onItemsChange)",
  "default-only": "`defaultX` prop without a controlled `x`",
  format: 'literal "$" or "en-US" (use locale + format prop)',
  "static-id": 'literal id="..." (use useId; collides when rendered twice)',
};

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const filters = args.filter((a) => !a.startsWith("--"));

const stripComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

/** Opening tags `<tag ... >` of the given names, scanning past `=>` and `{...}` inside attributes. */
function openingTags(src, names) {
  const out = [];
  const re = new RegExp(`<(${names.join("|")})(?=[\\s/>])`, "g");
  for (let m; (m = re.exec(src)); ) {
    let i = m.index + m[0].length, depth = 0, quote = "";
    for (; i < src.length; i++) {
      const c = src[i];
      if (quote) { if (c === quote && src[i - 1] !== "\\") quote = ""; continue; }
      if (c === '"' || c === "'" || c === "`") { quote = c; continue; }
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0 && src[i - 1] !== "=") break;
    }
    out.push({ tag: m[1], attrs: src.slice(m.index + m[0].length, i) });
  }
  return out;
}

function auditItem(dir) {
  const files = readdirSync(dir).filter((f) => f.endsWith(".tsx") && !f.includes(".stories."));
  const raw = files.map((f) => readFileSync(join(dir, f), "utf8")).join("\n");
  const ignored = new Set([...raw.matchAll(/api-audit-ignore\s+([a-z-]+)/g)].map((m) => m[1]));
  const src = stripComments(raw);
  const found = {};
  const add = (rule, n, sample) => { if (n > 0 && !ignored.has(rule)) found[rule] = { n, sample }; };

  // Props: every `name?: type` line inside a *Props interface.
  const props = new Set();
  for (const block of src.matchAll(/(?:interface|type)\s+\w*Props\b[^{=]*[={][\s\S]*?\n\}/g))
    for (const m of block[0].matchAll(/^\s{2}(\w+)\??:/gm)) props.add(m[1]);
  const callbacks = [...props].filter((p) => /^on[A-Z]/.test(p));
  const passthrough = /\{\s*\.\.\.(rest|props|\w*[Pp]rops)\s*\}/.test(src);

  // copy
  const attrs = [...src.matchAll(/\b(aria-label|aria-description|placeholder|title|alt)="([^"{]*[A-Za-z][^"{]*)"/g)].map((m) => m[2]);
  const text = [...src.matchAll(/<\/?[A-Za-z][\w.]*(?:\s[^<>]*?)?[^=]>\s*([A-Za-z][A-Za-z0-9 ,.'’!?&:;()/-]{2,}?)\s*</g)]
    .map((m) => m[1].trim())
    .filter((t) => !/^(true|false|null|undefined|return|const|let|var|import|from|as|extends|keyof)$/.test(t) && /[A-Za-z]{3}/.test(t));
  add("copy", attrs.length + text.length, [...attrs, ...text].slice(0, 3).join(" | "));

  // dead buttons / links
  if (!passthrough) {
    const dead = openingTags(src, ["button", "Button", "IconButton", "a"]).filter(
      (t) => !/\bon(Click|PointerDown|MouseDown|KeyDown)=|\bhref=|\btype="submit"|\basChild\b|\{\s*\.\.\./.test(t.attrs),
    );
    add("dead-button", dead.length, dead.slice(0, 2).map((t) => `<${t.tag} ${t.attrs.trim().slice(0, 40)}`).join(" | "));
    const interactive = openingTags(src, ["button", "Button", "IconButton", "input", "textarea", "select"]).length;
    add("no-callback", interactive > 0 && callbacks.length === 0 ? interactive : 0, `${interactive} interactive, 0 on* props`);
  }

  // mirror-state: useState(<prop>) where prop is declared in a Props interface and is not a defaultX
  const mirrors = [...src.matchAll(/useState(?:<[^>(]*>)?\(\s*(?:\(\)\s*=>\s*)?([a-z]\w*)\b/g)]
    .map((m) => m[1])
    .filter((n) => (props.has(n) || /^initial[A-Z]/.test(n)) && !/^default[A-Z]/.test(n)); // `initialX` = a prop renamed on destructuring
  add("mirror-state", mirrors.length, mirrors.join(", "));

  // default-only
  const defaultOnly = [...props].filter((p) => /^default[A-Z]/.test(p)).filter((p) => !props.has(p[7].toLowerCase() + p.slice(8)));
  add("default-only", defaultOnly.length, defaultOnly.join(", "));

  // format
  const fmt = (src.match(/(["'`])\$\1|\$\$\{|["']en-US["']/g) || []).length;
  add("format", fmt, "$ / en-US");

  // static ids
  const ids = [...src.matchAll(/\bid="([^"{]+)"/g)].map((m) => m[1]);
  add("static-id", ids.length, ids.slice(0, 3).join(", "));

  return found;
}

const rows = [];
for (const g of GROUPS) {
  const base = join("src", g);
  if (!existsSync(base)) continue;
  for (const d of readdirSync(base).sort()) {
    const dir = join(base, d);
    if (!statSync(dir).isDirectory() || d.startsWith("_") || !existsSync(join(dir, "index.ts"))) continue;
    const key = `${g}/${d}`;
    if (filters.length && !filters.some((f) => key.includes(f))) continue;
    if (!readdirSync(dir).some((f) => f.endsWith(".tsx") && !f.includes(".stories."))) continue; // story-only folders
    rows.push({ item: key, found: auditItem(dir) });
  }
}

const withFindings = rows.filter((r) => Object.keys(r.found).length);
const perRule = Object.fromEntries(Object.keys(RULES).map((r) => [r, rows.filter((x) => x.found[r]).length]));

if (flags.has("--json")) {
  console.log(JSON.stringify({ items: rows.length, clean: rows.length - withFindings.length, perRule, rows }, null, 1));
} else {
  if (!flags.has("--summary"))
    for (const r of withFindings.sort((a, b) => Object.keys(b.found).length - Object.keys(a.found).length || a.item.localeCompare(b.item)))
      console.log(`${r.item}\n${Object.entries(r.found).map(([k, v]) => `    ${k} ×${v.n}${v.sample ? `  ${v.sample.slice(0, 90)}` : ""}`).join("\n")}`);
  console.log(`\n${rows.length - withFindings.length}/${rows.length} items clean`);
  console.log(Object.entries(perRule).map(([k, v]) => `${k}: ${v}`).join("  ·  "));
}
if (flags.has("--fail") && withFindings.length) process.exit(1);
