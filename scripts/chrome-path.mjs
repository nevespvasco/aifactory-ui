// Path of the headless Chromium the measuring scripts drive. $CHROME (or $HEADLESS_SHELL) wins; otherwise the newest
// chrome-headless-shell that Playwright has downloaded on this machine (macOS or Linux cache).
//   import { CHROME } from "./chrome-path.mjs"      ·      node scripts/chrome-path.mjs   (prints it, for shell scripts)
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

function find() {
  for (const cache of [join(homedir(), "Library/Caches/ms-playwright"), join(homedir(), ".cache/ms-playwright")]) {
    if (!existsSync(cache)) continue;
    for (const dir of readdirSync(cache).filter((d) => d.startsWith("chromium_headless_shell-")).sort().reverse())
      for (const sub of readdirSync(join(cache, dir))) { const f = join(cache, dir, sub, "chrome-headless-shell"); if (existsSync(f)) return f; }
  }
  throw new Error("No chrome-headless-shell found: set $CHROME, or run `npx playwright install chromium`.");
}
export const CHROME = process.env.CHROME ?? process.env.HEADLESS_SHELL ?? find();
if (process.argv[1] === fileURLToPath(import.meta.url)) console.log(CHROME);
