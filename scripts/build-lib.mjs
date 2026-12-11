#!/usr/bin/env node
/**
 * Builds the publishable package into dist/ (`npm run build`):
 *   1. JS     vite.lib.config.ts -> dist/**.js (ESM, one file per module, "use client" banner)
 *   2. Types  tsconfig.build.json -> dist/**.d.ts, then `@/x` aliases rewritten to relative paths
 *             with explicit .js extensions (works with moduleResolution bundler and nodenext)
 *   3. CSS    dist/styles.css  precompiled theme + every utility the components use (+ fonts)
 *             dist/theme.css   tokens/base only, for apps that run Tailwind v4 themselves
 *             dist/fonts.css   Inter + JetBrains Mono via @fontsource-variable
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync, copyFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(root, "dist");
const bin = (name) => join(root, "node_modules", ".bin", name);
const run = (cmd, args) => execFileSync(bin(cmd), args, { cwd: root, stdio: "inherit" });

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

rmSync(dist, { recursive: true, force: true });

// 1. JS
run("vite", ["build", "-c", "vite.lib.config.ts", "--logLevel", "warn"]);

// 2. Types
run("tsc", ["-p", "tsconfig.build.json"]);

/** Resolve a specifier (already made relative to `fromDir`) to the emitted .js path it should name. */
function withExtension(fromDir, spec) {
  const target = resolve(fromDir, spec);
  if (existsSync(`${target}.d.ts`)) return `${spec}.js`;
  if (existsSync(join(target, "index.d.ts"))) return `${spec}/index.js`;
  return spec; // already has an extension, or points at something we did not emit
}

let rewritten = 0;
for (const file of walk(dist).filter((f) => f.endsWith(".d.ts"))) {
  const dir = dirname(file);
  const before = readFileSync(file, "utf8");
  const after = before.replace(/((?:from|import)\s*\(?\s*)"(@\/[^"]+|\.{1,2}\/[^"]+)"/g, (_, lead, spec) => {
    let rel = spec;
    if (spec.startsWith("@/")) {
      rel = relative(dir, join(dist, spec.slice(2))).split("\\").join("/");
      if (!rel.startsWith(".")) rel = `./${rel}`;
    }
    return `${lead}"${withExtension(dir, rel)}"`;
  });
  if (after !== before) {
    writeFileSync(file, after);
    rewritten++;
  }
}
const leftover = walk(dist).filter((f) => f.endsWith(".d.ts") && readFileSync(f, "utf8").includes('"@/'));
if (leftover.length) throw new Error(`Unresolved @/ imports in:\n${leftover.join("\n")}`);

// 3. CSS
const styles = join(root, "src", "styles");
copyFileSync(join(styles, "theme.css"), join(dist, "theme.css"));
copyFileSync(join(styles, "fonts.css"), join(dist, "fonts.css"));
run("tailwindcss", ["-i", join(styles, "library.css"), "-o", join(dist, "styles.css"), "--minify"]);
const compiled = readFileSync(join(dist, "styles.css"), "utf8");
writeFileSync(join(dist, "styles.css"), `@import "./fonts.css";\n${compiled}`);

// 3b. Per-item Tailwind sources: dist/source/<name>.css lists the item's folder plus every kit folder it
// (transitively) imports, so a Tailwind v4 app can generate only the classes of the items it uses.
const GROUPS = ["components", "blocks", "motion", "illustrations", "screens"];
const folderOf = (file) => relative(dist, dirname(file)).split("\\").join("/");
const isItemFolder = (dir) => GROUPS.includes(dir.split("/")[0]) && dir.split("/").length === 2;
const deps = new Map(); // folder -> Set<folder>
for (const file of walk(dist).filter((f) => f.endsWith(".js"))) {
  const from = folderOf(file);
  if (!isItemFolder(from)) continue;
  const set = deps.get(from) ?? deps.set(from, new Set()).get(from);
  for (const [, spec] of readFileSync(file, "utf8").matchAll(/from "(\.{1,2}\/[^"]+)"/g)) {
    const to = folderOf(resolve(dirname(file), spec)); // the imported file's folder
    if (isItemFolder(to) && to !== from) set.add(to);
  }
}
const closure = (start) => {
  const seen = new Set([start]);
  for (const dir of seen) for (const next of deps.get(dir) ?? []) seen.add(next);
  return [...seen].sort();
};
mkdirSync(join(dist, "source"), { recursive: true });
const items = [...deps.keys()].filter((d) => !basename(d).startsWith("_")).sort();
const seenNames = new Set();
for (const dir of items) {
  const name = basename(dir);
  if (seenNames.has(name)) throw new Error(`Two items share the name "${name}"; source/${name}.css would collide`);
  seenNames.add(name);
  const lines = closure(dir).map((d) => `@source "../${d}";`);
  writeFileSync(join(dist, "source", `${name}.css`), `/* ${dir} and the kit folders it uses */\n${lines.join("\n")}\n`);
}

const kb = (f) => `${(statSync(join(dist, f)).size / 1024).toFixed(1)} kB`;
const files = walk(dist);
console.log(
  `\ndist/ ready: ${files.filter((f) => f.endsWith(".js")).length} js, ${files.filter((f) => f.endsWith(".d.ts")).length} d.ts ` +
    `(${rewritten} with rewritten imports), styles.css ${kb("styles.css")}, theme.css ${kb("theme.css")}, ` +
    `${items.length} source/*.css`,
);
