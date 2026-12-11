// Regenerates CATALOG.md: one greppable line per kit item (what it is, where it lives, what it exports,
// its Storybook id) plus the shared code folders. Everything is read from the sources, so run it after
// adding or renaming an item (`npm run gen:index` runs it too).
import { readdirSync, readFileSync, existsSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const SRC_GROUPS = ["components", "blocks", "screens", "motion", "illustrations"];
const STORY_GROUPS = ["Primitives", "Forms", "Overlays", "Navigation", "Data", "Charts", "AI", "Agents", "Motion", "Illustrations", "Blocks", "Screens"];
const MAX_DESC = 220;

const pascal = (kebab) => kebab.replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase());
const sanitize = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
const oneLine = (s) => s.replace(/\s+/g, " ").trim();
const clip = (s) => (s.length > MAX_DESC ? s.slice(0, MAX_DESC - 1).replace(/\s+\S*$/, "") + "…" : s);

/** Text of a JSDoc block without the comment markers. */
const docText = (block) =>
  block
    .replace(/^\/\*\*|\*\/$/g, "")
    .split("\n")
    .map((l) => l.replace(/^\s*\*\s?/, ""))
    .join("\n");

/** The file's leading /** … *\/ comment (before any code), if any. */
function headerDoc(src) {
  const m = src.match(/^\s*(?:["']use client["'];?\s*)?(\/\*\*[\s\S]*?\*\/)/);
  return m ? docText(m[1]) : null;
}

/** The JSDoc directly above `export function|const|class <name>`. */
function docAbove(src, name) {
  const re = new RegExp(`(\\/\\*\\*(?:(?!\\*\\/)[\\s\\S])*?\\*\\/)\\s*export\\s+(?:default\\s+)?(?:function|const|class)\\s+${name}\\b`);
  const m = src.match(re);
  return m ? docText(m[1]) : null;
}

/** Splits a doc into description and the "Reuses: …" note. */
function splitReuses(doc) {
  if (!doc) return { desc: "", reuses: "" };
  const i = doc.search(/\bReuses:/);
  if (i === -1) return { desc: oneLine(doc), reuses: "" };
  const after = oneLine(doc.slice(i + "Reuses:".length));
  // The note is the first sentence after "Reuses:"; anything after it is description again.
  const end = after.search(/\.(\s|$)/);
  const reuses = (end === -1 ? after : after.slice(0, end)).trim();
  const rest = end === -1 ? "" : after.slice(end + 1);
  return { desc: oneLine(`${doc.slice(0, i)} ${rest}`), reuses };
}

/** Exported runtime names: components (PascalCase) and hooks (useX). */
function exportsOf(src) {
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:default\s+)?(?:async\s+)?(?:function|const|class)\s+([A-Za-z_$][\w$]*)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}(?!\s*from)/g))
    for (const part of m[1].split(",")) {
      const n = part.trim().split(/\s+as\s+/).pop()?.trim();
      if (n && !n.startsWith("type ")) names.add(n);
    }
  return [...names].filter((n) => /^[A-Z]/.test(n) || /^use[A-Z]/.test(n));
}

function storyInfo(dir) {
  const file = readdirSync(dir).find((f) => f.endsWith(".stories.tsx"));
  if (!file) return null;
  const src = readFileSync(join(dir, file), "utf8");
  const title = src.match(new RegExp(`title:\\s*"((?:${STORY_GROUPS.join("|")})\\/[^"]+)"`))?.[1];
  // First story export: typed as a story, else the first export after `export default meta` (data consts come first in some files).
  const afterMeta = src.slice(Math.max(0, src.search(/export\s+default\b/)));
  const first =
    src.match(/export\s+const\s+([A-Za-z_$][\w$]*)\s*:\s*(?:Story|StoryObj)\b/)?.[1] ?? afterMeta.match(/export\s+const\s+([A-Za-z_$][\w$]*)\s*[:=]/)?.[1];
  if (!title) return null;
  return { title, group: title.split("/")[0], name: title.split("/").slice(1).join(" / "), id: first ? `${sanitize(title)}--${sanitize(first)}` : sanitize(title) };
}

const items = [];
const shared = [];
const problems = [];

for (const g of SRC_GROUPS) {
  const base = join(root, "src", g);
  if (!existsSync(base)) continue;
  for (const d of readdirSync(base, { withFileTypes: true })) {
    if (!d.isDirectory()) continue;
    const dir = join(base, d.name);
    const files = readdirSync(dir).filter((f) => /\.(tsx?|mjs)$/.test(f) && !f.endsWith(".stories.tsx") && f !== "index.ts");
    if (d.name.startsWith("_")) {
      for (const f of files.sort()) {
        const src = readFileSync(join(dir, f), "utf8");
        const { desc } = splitReuses(headerDoc(src));
        shared.push({ path: relative(root, join(dir, f)), desc: clip(desc), exports: exportsOf(src) });
      }
      continue;
    }
    if (!existsSync(join(dir, "index.ts"))) continue;

    const main = pascal(d.name);
    const mainFile =
      files.find((f) => f.replace(/\.\w+$/, "") === main) ?? files.find((f) => f.startsWith(main)) ?? files.find((f) => f.endsWith(".tsx")) ?? files[0];
    const exports = [];
    let header = null;
    let above = null;
    for (const f of [mainFile, ...files.filter((f) => f !== mainFile)]) {
      if (!f) continue;
      const src = readFileSync(join(dir, f), "utf8");
      const ex = exportsOf(src);
      if (f === mainFile) {
        const primary = ex.find((n) => n === main) ?? ex.find((n) => n.startsWith(main)) ?? ex.find((n) => /^[A-Z]/.test(n));
        header = headerDoc(src);
        above = primary ? docAbove(src, primary) : null;
        // Main component first, then the rest in source order.
        ex.sort((a, b) => (b === primary) - (a === primary));
      }
      exports.push(...ex);
    }
    // The file header usually says more (and carries "Reuses:"); the export's JSDoc fills in when it does not describe.
    const fromHeader = splitReuses(header);
    const fromAbove = splitReuses(above);
    let desc = [...new Set([fromAbove.desc, fromHeader.desc].filter(Boolean))].join(" ");
    const reuses = fromHeader.reuses || fromAbove.reuses;
    const story = storyInfo(dir);
    if (!files.length && story) {
      // Story-only folder: point at what the story renders.
      const storySrc = readFileSync(join(dir, readdirSync(dir).find((f) => f.endsWith(".stories.tsx"))), "utf8");
      const used = [...storySrc.matchAll(/import\s*\{([^}]*)\}\s*from\s*"((?:@\/|\.\.?\/)[^"]+)"/g)].map((m) => `${oneLine(m[1])} from ${m[2]}`);
      desc = `Story only (no code of its own)${used.length ? `: renders ${used.join("; ")}` : ""}.`;
    }
    const item = {
      name: story?.name.replace(/\s+/g, "") || main,
      label: story?.name ?? main,
      group: story?.group ?? "Other",
      path: relative(root, dir),
      exports: [...new Set(exports)],
      desc: clip(desc),
      reuses,
      story: story?.id ?? "",
    };
    if (!item.desc) problems.push(`no description: ${item.path}`);
    if (!item.story) problems.push(`no story: ${item.path}`);
    items.push(item);
  }
}

const rank = (g) => (STORY_GROUPS.indexOf(g) === -1 ? STORY_GROUPS.length : STORY_GROUPS.indexOf(g));
items.sort((a, b) => rank(a.group) - rank(b.group) || a.label.localeCompare(b.label));

const byGroup = new Map();
for (const i of items) byGroup.set(i.group, [...(byGroup.get(i.group) ?? []), i]);

const line = (i) =>
  [
    `- **${i.label}** (${i.group})`,
    `\`${i.path}\``,
    i.exports.length ? `exports: ${i.exports.join(", ")}` : null,
    i.story ? `story: \`${i.story}\`` : null,
    i.desc || null,
    i.reuses ? `reuses: ${i.reuses}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

const out = [
  "<!-- Generated by scripts/gen-catalog.mjs (npm run gen:catalog). Do not edit by hand. -->",
  "# Catalog",
  "",
  `${items.length} items. One line each: **name** (Storybook group) · folder · exported names · Storybook story id · what it is · kit code it reuses.`,
  "Search it with `grep -i <word> CATALOG.md`. Import from the package root (`import { X } from \"@nevespvasco/dark-ui-kit\"`) or, inside the kit, from `@/<folder>` without `src/`.",
  "The story id works in `http://localhost:6006/?path=/story/<id>` and in `scripts/shot.sh`, `diff.sh` and `recheck.sh`.",
  "",
  "| Group | Items |",
  "| --- | --- |",
  ...[...byGroup].map(([g, list]) => `| [${g}](#${sanitize(g)}) | ${list.length} |`),
  "",
  ...[...byGroup].flatMap(([g, list]) => [`## ${g}`, "", ...list.map(line), ""]),
  "## Shared code (not items)",
  "",
  "Internal building blocks used by several items. Changing one affects every item that imports it: `grep -rl <file> src` before editing.",
  "",
  ...shared.map((s) => `- \`${s.path}\`${s.exports.length ? ` · exports: ${s.exports.join(", ")}` : ""}${s.desc ? ` · ${s.desc}` : ""}`),
  "",
];

writeFileSync(join(root, "CATALOG.md"), out.join("\n"));
console.log(`CATALOG.md: ${items.length} items, ${shared.length} shared files`);
for (const p of problems) console.warn(`  ${p}`);
