# aifactory-ui

Dark-theme React UI kit for AI products: 180 components plus motion effects, illustrations, page blocks and full app
screens, built on React 19, Tailwind v4, Radix and Motion. Components are controllable (data in, actions out,
`value` / `defaultValue` / `onChange` pairs), translatable through `labels`, and responsive from 375 to 1920 px.

```bash
npm i aifactory-ui
```

```tsx
import "aifactory-ui/styles.css";
import { Button, Badge } from "aifactory-ui";

export function Example() {
  return (
    <Button onClick={() => console.log("run")}>
      Run agent <Badge>new</Badge>
    </Button>
  );
}
```

## Using it in another app

Requirements: React 19 and a bundler that handles CSS imports (Vite, Next.js, webpack, Parcel...).
Tailwind is **not** required in the app.

### 1. Install

The package ships only the compiled `dist/` (ES modules, `.d.ts` types and CSS). It needs `react` and `react-dom`
19 as peer dependencies; nothing else to configure:

```bash
npm i -D aifactory-ui
```

### 2. Load the styles (once, at the app root)

Apps **without** Tailwind (or that do not want to compile the kit's classes) import the precompiled stylesheet. It
contains Tailwind's reset, the kit tokens, every utility the components use, and the Inter / JetBrains Mono fonts:

```ts
import "aifactory-ui/styles.css";
```

Apps that **already use Tailwind v4** should instead let their own Tailwind build generate the kit's classes, and ask
for only the items they use. Each `aifactory-ui/source/<name>.css` points Tailwind at that item's code plus the kit
items it uses internally (e.g. `kpi-board` also pulls in `button` and `card`):

```css
/* app.css */
@import "tailwindcss";
@import "aifactory-ui/theme.css"; /* tokens: bg-surface, text-muted, rounded-xl, ease-out-quint, ... */
@import "aifactory-ui/fonts.css"; /* optional: Inter + JetBrains Mono */

@import "aifactory-ui/source/button.css";
@import "aifactory-ui/source/badge.css";
@import "aifactory-ui/source/kpi-board.css";
```

`<name>` is the item's folder name in kebab-case (`ls node_modules/aifactory-ui/dist/source` lists all 297). Add the
line whenever you start using another component; a component imported without its line renders unstyled.

CSS size (gzip), measured with Tailwind 4.3.5 over all 297 items:

| What the app loads | CSS |
| --- | --- |
| `styles.css` (everything, precompiled) | 41.5 kB |
| Tailwind + `theme.css` + one `source/<name>.css` | 1.8 kB (smallest) to 10.2 kB (largest), median 3.9 kB, 90% under 8.8 kB |
| `button` + `badge` + `kpi-board` | 4.8 kB |

To generate classes for the whole kit anyway, use `@source "../node_modules/aifactory-ui/dist";` instead of the
per-item lines (same size as `styles.css`).

JavaScript is already per component: a named import (`import { Button } from "aifactory-ui"`) only bundles that
component and what it imports. Note that components with animation pull in `motion`, a one-time cost of roughly 50 kB
gzip shared by all of them.

Either way the kit's base layer makes the page dark: `color-scheme: dark`, body background `#111111`, Inter 14px/20px.
The kit tokens are then also available to the app's own markup (`bg-surface`, `text-fg-soft`, `border-line`, ...).

### 3. Use the components

```tsx
import { Button, Badge, KpiBoard } from "aifactory-ui";

<Button variant="primary">Deploy</Button>
<Badge variant="success" pulse>Running</Badge>
```

Every module is a separate file in `dist/`, so the app only bundles what it imports. Props are typed and documented
(JSDoc); the Storybook stories show realistic data for each component.

Next.js App Router (not tested yet): every module carries `"use client"`, so components can be rendered from server
components, but non-component exports such as `cn` become client references there; call them from client code only.

### 4. Drive them from your app

Every item takes data in, reports actions out, lets you own its state and lets you translate its text:

```tsx
import { ApprovalGates, ReviewCenter, AgentPermissionsScreen } from "aifactory-ui";

// State you can own: `x` + `onXChange` (controlled) or `defaultX` (initial only).
<ReviewCenter items={items} onItemsChange={setItems} selectedId={id} onSelectedIdChange={setId}
  onApprove={(id, item) => api.approve(id)} onReject={(id, reason, item) => api.reject(id, reason)} />

// Text: `labels` replaces any UI string (English by default); numbers and plurals are functions.
<ApprovalGates gates={gates} labels={{ approve: "Aprovar", pageOf: (i, n) => `${i} de ${n}` }} />

// Screens: `shell` wires the sidebar (navigation, search, user, translated items); `fluid` drops the fixed stage and zoom.
<AgentPermissionsScreen {...data} shell={{ onNavigate: go, user: me, navLabels: { Inbox: "Entrada" }, fluid: true }} />
```

- **Callbacks** run in addition to the built-in behaviour, and receive the id and the item: `onApprove(id, item)`.
- **Lists** (`items`, `gates`, `decided`, ...) stay uncontrolled until you pass the matching `onXChange`; then they are yours.
- **Demos** (`autoPlay`, `script`) only run while the state is uncontrolled and never call action callbacks.
- **Money and numbers** use `locale`, `currency` and a `formatX` prop instead of fixed `$` / `en-US`.
- Every root accepts `className` and the usual HTML attributes. Illustrations are decorative (`aria-hidden`) unless you pass `label`.
- **Renamed props keep their old name as a deprecated alias:** DatePicker and DateRangePicker `onChange` -> `onValueChange`,
  `onPauseChange` -> `onPausedChange` (AgentQueue, AgentSteering), AgentRouter `initialRouted` / `initialLast` -> `defaultRouted` / `defaultLastRouted`,
  ModelWheel and IntegrationFlow `initialIndex` -> `defaultActive`.

The full contract is in `CONVENTIONS.md` ("Component API contract"); `node scripts/api-audit.mjs` checks it per item.

### 5. Responsive behaviour

Every item works from 375 to 1920 px, and at the width it was recorded at it renders exactly as before. Nothing changes above
that width: items keep their size instead of stretching.

- **Items adapt to their container, not the viewport.** Grids lose columns, rows wrap or stack, side panels move below the content, and wide
  tables or timelines scroll sideways inside their own card. This relies on CSS container queries, so an item placed in a narrow sidebar of a wide
  page adapts too. A few items only react once a parent has `@container` (for example `SegmentedControl` scrolls inside its box below 24 rem
  when you wrap it in an element with the `@container` class).
- **Artwork shrinks.** Illustrations, motion and diagrams (flame graphs, flow builders, maps) scale down to the parent's width with `useFitScale`,
  also exported for your own fixed-size drawings:

  ```tsx
  const fit = useFitScale<HTMLDivElement>(720);               // 720 = the width you designed it at
  <div ref={fit.ref} style={{ width: 720, ...fit.style }}>...</div>
  ```

- **Screens** render at their native 1526 x 952 size with `zoom` (the "stage") on wide viewports and switch to the fluid layout by themselves
  below 880 px. In fluid mode the sidebar becomes the icon rail under 768 px of container width and the side panel stacks below the content.
  To make every screen fluid at once, wrap your app:

  ```tsx
  import { ScreenLayoutProvider } from "aifactory-ui";
  <ScreenLayoutProvider fluid>{children}</ScreenLayoutProvider>
  ```

- **Checking it.** With Storybook running, `node scripts/responsive.mjs <story filter>` measures every story at 375 / 768 / 1280 / 1920 px
  (page overflow, content outside the viewport, clipped text, console errors). Intentional exceptions are listed in `scripts/responsive-allow.json`.
  Storybook's toolbar has a **Fluid** switch for screens.

## Developing the kit

| Command | What it does |
| --- | --- |
| `npm run storybook` | Storybook on :6006 |
| `npm run build` | Package build into `dist/` (`scripts/build-lib.mjs`) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run gen:index` | Regenerates `src/index.ts` after adding a component |

See `CONVENTIONS.md` for how components are built and what the package build implies.

## Maintaining the package

**Publishing a version** (maintainer): bump `version` in `package.json` (a published version can never be reused), add a
`CHANGELOG.md` entry, commit, run `npm login` (once), then `npm publish`. `publishConfig` already points at npmjs.com with
public access; the build runs before packing.

**Local development against an app** (no registry): `npm pack` here (it builds first), then in the app
`npm i ../aifactory-ui/aifactory-ui-<version>.tgz`.
