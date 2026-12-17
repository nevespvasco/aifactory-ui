# Conventions

Every component is rebuilt from a screen recording in `videos/components/<name>-dark.mp4`
(6s, 60fps, 1788x1040 = **2x** of an 894x520 CSS-px stage) plus 8 evenly spaced stills in
`jpg/components/<name>-dark/1..8.jpg` (800x465, i.e. 0.895x CSS px).

## Stack
React 19 + TypeScript (strict), Tailwind v4 (tokens in `src/styles/theme.css` under `@theme`; `globals.css` is the Storybook entry),
`radix-ui` (unified package: `import { Dialog, Popover, Slot, ... } from "radix-ui"`) for accessible
behaviour, `motion` (`import { motion, AnimatePresence } from "motion/react"`) for animation,
`lucide-react` icons, Storybook 11 (`@storybook/react-vite`). No other dependencies: charts, graphs
and diagrams are hand-written SVG.

## Files
```
src/components/<kebab-name>/
  <PascalName>.tsx          component(s), exported props types, JSDoc on every prop
  <PascalName>.stories.tsx  stories
  index.ts                  export * from "./<PascalName>";
```
`src/index.ts` is generated (`npm run gen:index`); never edit it. Reference implementation:
`src/components/button/`. Import shared code with the `@/` alias (`@/lib/cn`,
`@/components/button`). Reuse existing components where the recording clearly shows one
(e.g. `Button`) but do not depend on components that may not exist yet; inline small pieces instead.

## Styling
- Use token utilities only: `bg-canvas|surface|sunken|raised|overlay|hover`, `text-fg|fg-soft|muted|subtle|faint`,
  `border-line|line-strong`, `bg-solid text-solid-fg`, status `danger|success|warning|info|accent` (+`-bg`),
  radii `rounded-sm|md|lg|xl|2xl` (6/8/10/12/16px), `shadow-button|card|overlay`, `ease-out-quint`, `ease-spring`.
  If a recording needs a colour that has no token, use an arbitrary value (`bg-[#2a2a2d]`); do not edit `theme.css` or `globals.css`.
- Base text is Inter 14px/20px. Measure sizes from the full-res frames and halve them.
- Every interactive element: visible hover, `:focus-visible` ring (global default exists), disabled state,
  full keyboard support, correct ARIA (prefer Radix primitives over hand-rolled roles).
- Animations must match the recording's timing and easing as closely as can be judged from frames.
  Respect `prefers-reduced-motion` (a global override exists for CSS; use `useReducedMotion` for motion).
- Components are data-driven: content shown in the recording goes in via props with typed data
  structures; the story supplies the recording's exact copy as args. No hard-coded demo copy in components.
- Self-playing demos in the recordings (streams, progress, graph pulses) are real component behaviour
  driven by props/state (e.g. `autoPlay`, `status`), not story-only hacks.

## Stories
- `title: "<Group>/<Pascal Name>"`, group one of: `Primitives`, `Forms`, `Overlays`, `Navigation`,
  `Data`, `Charts`, `AI`, `Agents`.
- `tags: ["autodocs"]`, `satisfies Meta<typeof X>`, sensible `args`/`argTypes` controls,
  `fn()` from `storybook/test` for every callback.
- First story `Overview` reproduces the recording's composition 1:1 (same copy, same layout).
  Then one story per variant/state the recording shows (hover-only states need no story).
- The preview decorator already wraps stories in the 894x520 stage (`.ui-stage`, centred column).

## Tools
- `scripts/frames.sh components/<name> [fps]` → full-res frames in `.refs/components/<name>/` (2x scale).
- `scripts/shot.sh <story-id>` → 1788x1040 PNG of a story in `.refs/shots/`, directly comparable to the frames
  (Storybook must be running on :6006). `WAIT_MS=1500 scripts/shot.sh ...` to catch mid-animation.
- `npx tsc --noEmit` must be clean for your files.

## Extended scope (blocks, screens, motion, illustrations)
Recordings under `videos/{motion,illustrations,blocks,screens}/` follow the same rules. Folder layout is identical
(`src/<group>/<kebab-name>/{Pascal.tsx,Pascal.stories.tsx,index.ts}`), story groups `Motion`, `Illustrations`,
`Blocks`, `Screens`. Blocks/screens compose existing components from `@/components/*` rather than re-implementing them.
- Screens are recorded at **1788x1116 (894x558 CSS)**: set `parameters: { stage: "screen" }` in the story; for any
  recording whose height differs, `scripts/diff.sh` automatically screenshots at the recording's own height.
- Component recordings can also be taller than 520 (e.g. 546): trust `ffprobe`, not the 894x520 default.

## Quality gate: diff against the site (0.7)
The reference for every item is the live page, captured in `.refs/mirror/ref/<item>/`; the brief for working on one item is
`scripts/mirror/README.md` (local only, not in git). The gate is the **diff against that reference**, not a score:
1. `node scripts/mirror/capture.mjs kit =<item>` (Storybook on :6006), then `node scripts/mirror/diff.mjs <item>`
   (`--variant=light|classic`, `--only=pixel,dom,motion,inter`). `.refs/mirror/status.csv` keeps the latest line per item and variant.
2. **Pass = `dom`, `motion` and `inter` at 0.** `pixel` (SSIM against the reference) is only a check: a pixel below ~0.90
   with dom 0 means artwork the spec cannot describe (glyphs, gradients), not structure.
3. What is still open goes in `.refs/mirror/queue.md` as `- <item>: <what and why>`. Differences kept on purpose are written as
   `a11y: kept (...)` or `DECISION (user): ...`; they are accepted diff lines, not failures.
4. **Accessibility wins over the reference** (see "Accessibility"). Never copy the reference's CSS source: use measured values.
5. Before a release: `npm run typecheck`, `npm run build`, `node scripts/a11y.mjs`, `node scripts/responsive.mjs`,
   `node scripts/api-audit.mjs` over everything. Add every API or default-rendering change to `CHANGELOG.md`.

## Motion
`theme.css` carries the motion scale measured on the reference; use it instead of per-item numbers:
- hover / state change: 140 ms `ease` (the default of every `transition-*` utility, `--default-transition-duration`);
- press / pop: 180-220 ms `ease-out-quint`; enter: 260-360 ms `ease` or `ease-out-quint`; grow / draw: 420-900 ms `ease-grow`.
- Shared keyframes, in order of use: `ui-in`, `ui-out`, `ui-pop`, `ui-fade`, `ui-pixel`, `ui-draw` (needs `pathLength="1"`),
  `ui-shine`, `ui-sweep`, `ui-grow-x`, `ui-grow-y`, `ui-pulse`, `ui-ping`, `ui-glow`. Tune one use with the custom properties
  (`[--in-y:3px]`, `[--in-blur:4px]`, `[--pop-from:0.6]`) or an arbitrary animation; do not add a new `@keyframes` per item.
- Reduced motion: a global override in `theme.css` shortens every CSS animation and transition; JS-driven motion uses
  `useReducedMotion`. (Capturing the reference with `reducedMotion: 'reduce'` to replace the generic override is open.)

## Variants: light and classic
- `data-theme="light"` on any ancestor flips the colour tokens (`--color-white` itself becomes `#000`, so every `white/NN`
  utility follows). `data-style="classic"` selects the Classic look (opaque greys, one surface step up, 1 px rings).
- For values that are not tokens use the `light:` and `classic:` variants; do not branch in JS.
- Light is compared at rest only (`diff.mjs --variant=light`); semantic backgrounds and code colours are derived, not measured.
- Loading, empty and flat variants of the items are not built yet (0.8).

## Accessibility
- Text colour: `text-fg` (0.9), `text-fg-soft` (0.62), `text-muted` and `text-subtle` (both 0.5 on dark) are AA (4.5:1) on every
  dark surface including hover fills. `text-faint` (0.3) and `white/<=42` are for icons, dividers, placeholders and disabled
  states only: any text a user must read uses `muted` or above. In the light theme `muted` / `subtle` are 0.60 black and `text-white/50` text carries `light:text-black/60`; check it with `node scripts/a11y.mjs --globals=theme:light`. Items with a fixed dark surface in light are still open (a light variant to design).
- A control's accessible name starts with its visible text (WCAG 2.5.3): `aria-label` templates begin with the visible words.
  axe (`label-content-name-mismatch`) tokenises the visible text, ignores punctuation and joins adjacent elements WITHOUT a space,
  so put a `{" "}` text node between sibling spans (it renders nothing), keep the visible words contiguous and in order in the label,
  and keep letters drawn as SVG `<text>` inside decorative icons out of the control (`aria-hidden` sibling, or draw them as paths).
  Prefer no `aria-label` at all when the content already is the name. Check with `--settle=4000`: demos show later states.
- No `aria-expanded` / `aria-valuetext` on roles that do not allow them; no interactive roles nested in `role=button|slider`;
  `<header>` inside a card gets `role="none"` so it is not a page banner; every progressbar and dialog has a name.
- Check with `node scripts/a11y.mjs [filter] [--details=path]` (axe over every Overview story, plus a focus-style pass).

## Recording gate (history: items first built from recordings)
1. `scripts/diff.sh <story-id> <cat>/<name>` → best SSIM across all frames + best frame number.
   **>=0.97 pass**, 0.93-0.97 review, <0.93 fix. (Animated items: also try `WAIT_MS=500|2500|5500`.)
2. Only if < 0.97: `scripts/sheet.sh <story-id> <cat>/<name> <frame>` → one composite (ref | story | difference); open it once.
3. Measure with DOM (`getBoundingClientRect`/computed style) rather than re-screenshotting.
4. `node scripts/audit.mjs [filter]` (Storybook running) maintains `.refs/audit.csv`; it is the progress source of truth.

### How `scripts/compare.mjs` measures (so numbers are trusted correctly)
Many recordings are page captures: a docs toolbar (ending in a white "Copy" button) above a rounded canvas. `compare.mjs`
anchors on that button, starts 14px below it, ignores a 30px side rim, estimates the background inside the canvas only,
skips empty frames, then aligns both content bboxes and block-SSIM's the overlap. Perfect renders score ~0.99 vs the lossy
video, but 1px text shifts cost ~0.2, so **geometry (|dW|,|dH| <= 4px) is the pass gate; the score only ranks work**.
Status in `.refs/audit.csv`: pass = geometry ok and score >= 0.85; review = geometry ok or score >= 0.8; fix = otherwise.

## Final tooling notes (measurement + workflow)
- `scripts/recheck.sh <name> [WAIT_MS]`: re-shoot one item (any category) and print score + band differences. WAIT_MS >= 200 (0 hangs).
- `scripts/bandcheck.mjs [name]`: row-by-row structural check (text rows/elements) that ignores <=2px video blur; reliable for
  stacked layouts, not for multi-column/graph layouts (band pairing by order breaks there). Writes `.refs/bandcheck.csv` without args.
- `scripts/lowt.json`: items whose content is nearly canvas-coloured use a lower bbox threshold (skeleton, tab-overload, model-menu).
- Screens are compared FULL-FRAME (no bbox alignment) because they are full-bleed app screenshots; dW/dH are meaningless there.
- `audit.mjs` re-reads and merges `.refs/audit.csv` before an atomic write, so several agents may audit concurrently.
- Tailwind may not generate classes for brand-new files or new arbitrary values until `touch src/styles/globals.css` (mtime only).

## Structure added for the extended scope
- `src/screens/_layouts/`: AppShell, SettingsLayout, OnboardingLayout, ChatLayout. Screens render at native 1526x952 with
  `zoom: 0.586` (the recordings show a UI designed ~1.7x their size): native px = recording CSS px / 0.586.
- `src/screens/_shared/`, `src/illustrations/_parts/`: shared pieces (logos, tiles, beams, map, shells, charts). Edit with care:
  several items import them; re-audit their users after a change.
- Several blocks render at natural size inside a CSS `zoom` (prop `scale`), because their recordings are zoomed out.

## Package build (`npm run build`)
`scripts/build-lib.mjs` writes `dist/` (git-ignored): ESM per module via `vite.lib.config.ts`, `.d.ts` via
`tsconfig.build.json` (with `@/` rewritten to relative paths), and three stylesheets: `styles.css` (precompiled from
`src/styles/library.css`), `theme.css` and `fonts.css` (copied), plus `source/<folder-name>.css` per item: `@source`
lines for the item's folder and every kit folder its emitted JS imports (transitively). Folder names must therefore be
unique across `components|blocks|motion|illustrations|screens` (the build fails on a clash). Consequences for component code:
- Everything reachable from `src/index.ts` ships. Story-only helpers (`story-icons`, `missionData`) must stay out of it.
- Stay inside the dependency list: any new bare import becomes a runtime dependency of every consuming app.
- `.ui-stage` and anything else Storybook-only belongs in `globals.css`, never in `theme.css`.
How apps consume the package: see `README.md`.

## Content that is NOT from the recordings
Anything unreadable in a recording is marked in code, never presented as real data:
`// placeholder: unreadable in recording`, `// placeholder: not shown in recording`, `// estimated from recording`,
`// inferred from totals`, `// synthetic: not in recording`. Truncated text stays truncated (ellipsis), never "completed".

## Component API contract (every item: components, blocks, screens, motion, illustrations)
Goal: an app can drive any item completely: data in, actions out, state controllable, text translatable.
`node scripts/api-audit.mjs [filter] [--summary]` measures it per item (an item is done at zero findings; accept a finding on purpose with
`// api-audit-ignore <rule> <why>`). Work in batches and verify each one: `npx tsc --noEmit`, the audit, then
`node scripts/style-sig.mjs capture <file> <filter>` and `compare` against `.refs/api/sig-base-a.json` (must be identical apart from the
stories that already differ between `sig-base-a` and `sig-base-b`: those are noise), `node scripts/a11y.mjs <filter>`, `npm run gen:index`.

1. **Visual parity.** Never hide, remove or swap the element type of a control that renders today; only wire it to an optional callback.
   Controls that already hide without a callback keep doing so; do not add new ones. Fake controls inside decorative illustrations keep
   their element: without a callback they get `tabIndex={-1}` and `aria-hidden`, with one they become interactive.
2. **No default flips.** `autoPlay`, `scale`, the screen zoom and current behaviour stay. Add opt-in props instead (e.g. `fluid`).
3. **State is a triplet** `x` / `defaultX` / `onXChange`, built with `useControllableState` (`@/lib/use-controllable-state`): controlled when
   `x !== undefined` (so `null`/`false` are values), stable guarded setter, functional updates, `onChange` only on a real change. Never
   hand-roll `prop ?? inner`. A list the item mutates is `items` / `defaultItems` / `onItemsChange` plus an action callback per change; an
   item that leaves stays rendered until its exit animation ends. Hover, drag-in-progress and animation phases stay internal.
4. **Actions.** Every interactive control calls an `onX(id, item)` callback (id first, then the data object). Callbacks such as `onCopy`
   run in addition to the built-in behaviour, never instead of it. Optional callbacks may be omitted: the control still renders.
5. **`autoPlay` demos** run only when uncontrolled and never call action callbacks (`onApprove`, `onReject`, `onAssign`, ...); they may
   report state through `onXChange`.
6. **Text.** All UI text (visible copy, aria-labels, placeholders, empty and status words) lives in `labels?: Partial<XLabels>` merged as
   `{ ...defaultLabels, ...labels }` with the current English as default (reference: `flow-builder`). Entries with numbers or plurals are
   functions: `more: (n: number) => \`+${n} more\``. Do not use the name `labels` for anything else.
7. **Formatting.** Money and numbers take `locale` plus a `formatX` prop; no literal `"$"` or `"en-US"`.
8. **Root and ids.** The root element takes `className` and the rest of its HTML attributes. Internal ids come from `useId()` (no literal
   `id="..."`). Empty lists render an empty state (with a label) instead of throwing (`[0]!`).
9. **Renames** keep the old name as a deprecated alias for one release (DatePicker `onChange` -> `onValueChange`, `onPauseChange` ->
   `onPausedChange`). Rating's array `labels` becomes `valueLabels` (alias kept) so `labels` is always the text object.
10. **By kind.** Motion: `paused`, `speed`, `onComplete` for one-shot effects. Illustrations: `aria-hidden` by default, `label` switches to
    `role="img"`, copy via props, root takes HTML attributes. Screens: a `shell` object (`nav: {id,label,icon}[]` with ids separate from
    labels, `activeNavId`, `onNavigate`, `onSearch`, `user`, `brand`, `labels`), toolbar actions as `{ label, onClick, disabled }`,
    breadcrumbs as `{ id, label }[]`.

## Responsive contract (every item, 375 / 768 / 1280 / 1920 px)

Items were rebuilt from recordings at one size, so responsiveness is added **on top of** the reference render, never instead of it.
At the reference viewport (894 px, story stage 846 px wide) every item must stay pixel-identical (`scripts/sig-ab.sh` with
`SIG_IGNORE=maxWidth,minWidth`).

1. **Container queries, not viewport queries.** Items live in columns and sidebars of any width. Put `@container` on a root whose
   width comes from its parent (`w-full max-w-[X]`) and use Tailwind v4 `@max-*:` variants inside. Never put `@container` on a root
   sized by its content (inline-size containment collapses it).
2. **Everything lives inside a `@max-*:` variant** (or `max-[…px]:` for the stage screens), except `@container` and
   `w-[X]` -> `w-full max-w-[X]`. That keeps the reference render untouched by construction.
3. **Reflow before shrinking:** grids lose columns, rows get `flex-wrap` or stack, side panels move below. Content is never
   hidden, only moved.
4. **Wide data** (tables, timelines, boards): scroll horizontally inside the item (`overflow-x-auto`), never the page.
5. **Artwork and diagrams** (illustrations, motion, flame graph, flow builder): shrink with `useFitScale(designWidth)`
   (`@/lib/use-fit-scale`): CSS `zoom` only while the parent is narrower; adds no DOM.
6. **No stretching:** above its design width an item keeps its size. Only `fluid` screens fill 1280 / 1920.
7. **Screens:** stage mode (fixed 1526x952, zoom 0.586) switches itself to `fluid` below 880 px viewport; `fluid` (prop
   `shell.fluid`, or `<ScreenLayoutProvider fluid>` for the whole app) fills its parent at real size, shows the icon rail and
   stacks the right panel under the content below 768 px of container width. Shared frames (`AppShell`, `ProductApp`,
   `AgentFrame`, `SettingsLayout`, `ChatLayout`, `OnboardingLayout`) own this; a screen only adds its own `@max-*:` rules.
8. **Check:** `node scripts/responsive.mjs <story-id filter>` (needs Storybook on :6006). A story fails at a width on page overflow,
   content outside the viewport on either side, nowrap text clipped without an ellipsis, text squeezed into a sliver, or any
   console error. Screens are measured in both `stage` and `fluid` variants. `node scripts/responsive.mjs --report` prints
   failing/total per group x width from `.refs/responsive.csv`.
