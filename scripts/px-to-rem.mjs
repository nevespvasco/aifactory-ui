#!/usr/bin/env node
/**
 * Converts single-value Tailwind arbitrary pixel values to rem so the kit follows the root font size of the
 * app that embeds it:  text-[13px] -> text-[0.8125rem],  top-[-2px] -> top-[-0.125rem].
 *
 *   node scripts/px-to-rem.mjs [--check]     (--check only reports; exit 1 when something would change)
 *
 * Deliberately left in px (so the visual result at a 16px root is unchanged and hairlines stay crisp):
 *   - values with |N| < 2 (1px borders, 0.5px rings, rounded-[1px])
 *   - compound values: shadows, calc(), grid-cols-[120px_1fr], bg-size, ...
 *   - stories, and inline `style={{ width: 120 }}` numbers
 * The conversion is exact at the 16px root used by Storybook and by the kit's own recordings.
 */
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const check = process.argv.includes("--check");
const root = new URL("../src", import.meta.url).pathname;

const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

const toRem = (n) => `${Number((n / 16).toFixed(6))}rem`;
const PX = /-\[(-?\d+(?:\.\d+)?)px\]/g;

let files = 0, values = 0;
for (const file of walk(root)) {
  if (!/\.(tsx?|css)$/.test(file) || file.endsWith(".stories.tsx")) continue;
  const before = readFileSync(file, "utf8");
  let n = 0;
  const after = before.replace(PX, (whole, num) => {
    const v = Number(num);
    if (Math.abs(v) < 2) return whole;
    n++;
    return `-[${toRem(v)}]`;
  });
  if (n) {
    files++;
    values += n;
    if (!check) writeFileSync(file, after);
  }
}
console.log(`${check ? "would convert" : "converted"} ${values} values in ${files} files`);
process.exit(check && values ? 1 : 0);
