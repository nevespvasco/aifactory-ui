# dark-ui-kit

Dark-theme React UI kit: 180 components, 11 motion pieces, 31 illustrations, 16 blocks and 58 screens.
React 19, Tailwind v4, Radix and Motion. Browse everything in Storybook: `npm run storybook`.

## Using it in another app

Requirements: React 19 and a bundler that handles CSS imports (Vite, Next.js, webpack, Parcel...).
Tailwind is **not** required in the app.

### 1. Install

The package is `private` (it is not on the npm registry). Pick one:

**From GitHub** (anyone with access to this private repo). Pin a tag or commit:

```bash
npm i github:nevespvasco/dark-ui-kit#v0.1.0
```

npm clones the repo and builds `dist/` with the `prepare` script (it installs the kit's dev dependencies first). npm 11 may warn that this script is
"not yet covered by allowScripts"; on npm 11.20 it still runs. If `node_modules/dark-ui-kit/dist` is ever missing, run
`npm install-scripts approve dark-ui-kit` and install again.

**From a tarball** (no repo access needed):

```bash
# in dark-ui-kit
npm run build && npm pack          # -> dark-ui-kit-0.1.0.tgz
# in the app
npm i ../path/to/dark-ui-kit-0.1.0.tgz
```

**From the npm registry**: not set up. To publish, remove `"private": true` from `package.json`, pick a name (or a
scope such as `@you/dark-ui-kit`) and a license, then `npm publish` (or publish to GitHub Packages for a private
registry).

### 2. Load the styles (once, at the app root)

Apps **without** Tailwind (or that do not want to compile the kit's classes) import the precompiled stylesheet. It
contains Tailwind's reset, the kit tokens, every utility the components use, and the Inter / JetBrains Mono fonts:

```ts
import "dark-ui-kit/styles.css";
```

Apps that **already use Tailwind v4** should instead let their own Tailwind build generate the kit's classes, and ask
for only the items they use. Each `dark-ui-kit/source/<name>.css` points Tailwind at that item's code plus the kit
items it uses internally (e.g. `kpi-board` also pulls in `button` and `card`):

```css
/* app.css */
@import "tailwindcss";
@import "dark-ui-kit/theme.css"; /* tokens: bg-surface, text-muted, rounded-xl, ease-out-quint, ... */
@import "dark-ui-kit/fonts.css"; /* optional: Inter + JetBrains Mono */

@import "dark-ui-kit/source/button.css";
@import "dark-ui-kit/source/badge.css";
@import "dark-ui-kit/source/kpi-board.css";
```

`<name>` is the item's folder name in kebab-case (`ls node_modules/dark-ui-kit/dist/source` lists all 297). Add the
line whenever you start using another component; a component imported without its line renders unstyled.

CSS size (gzip), measured with Tailwind 4.3.5 over all 297 items:

| What the app loads | CSS |
| --- | --- |
| `styles.css` (everything, precompiled) | 41.5 kB |
| Tailwind + `theme.css` + one `source/<name>.css` | 1.8 kB (smallest) to 10.2 kB (largest), median 3.9 kB, 90% under 8.8 kB |
| `button` + `badge` + `kpi-board` | 4.8 kB |

To generate classes for the whole kit anyway, use `@source "../node_modules/dark-ui-kit/dist";` instead of the
per-item lines (same size as `styles.css`).

JavaScript is already per component: a named import (`import { Button } from "dark-ui-kit"`) only bundles that
component and what it imports. Note that components with animation pull in `motion`, a one-time cost of roughly 50 kB
gzip shared by all of them.

Either way the kit's base layer makes the page dark: `color-scheme: dark`, body background `#111111`, Inter 14px/20px.
The kit tokens are then also available to the app's own markup (`bg-surface`, `text-fg-soft`, `border-line`, ...).

### 3. Use the components

```tsx
import { Button, Badge, KpiBoard } from "dark-ui-kit";

<Button variant="primary">Deploy</Button>
<Badge variant="success" pulse>Running</Badge>
```

Every module is a separate file in `dist/`, so the app only bundles what it imports. Props are typed and documented
(JSDoc); the Storybook stories show realistic data for each component.

Next.js App Router (not tested yet): every module carries `"use client"`, so components can be rendered from server
components, but non-component exports such as `cn` become client references there; call them from client code only.

## Developing the kit

| Command | What it does |
| --- | --- |
| `npm run storybook` | Storybook on :6006 |
| `npm run build` | Package build into `dist/` (`scripts/build-lib.mjs`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run gen:index` | Regenerates `src/index.ts` after adding a component |

Releasing a version for the apps: bump `version` in `package.json`, commit, `git tag v0.x.y`, push the tag, and update
the `#v0.x.y` in each app. See `CONVENTIONS.md` for how components are built and what the package build implies.
