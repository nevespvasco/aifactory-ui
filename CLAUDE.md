# aifactory-ui: map for agents

Dark-theme React 19 UI kit (Tailwind v4, Radix, Motion), published as `aifactory-ui`. Every item was
rebuilt from a screen recording and has Storybook stories.

## Where to look first

| Need | Read |
| --- | --- |
| Find a component: what exists, where it lives, what it exports, its story id | `CATALOG.md` (generated; `grep -i <word> CATALOG.md`) |
| Build, fix or measure an item: file layout, styling rules, stories, quality gate | `CONVENTIONS.md` |
| How apps install and use the package; dev commands | `README.md` |
| See everything rendered at once | Storybook → **Gallery / All components** (`npm run storybook`, :6006) |

Do not load `CATALOG.md` whole into context: grep it.

## Directory map

| Path | What is there |
| --- | --- |
| `src/components/<kebab>/` | Components. Storybook groups Primitives, Forms, Overlays, Navigation, Data, Charts, AI, Agents. |
| `src/blocks/<kebab>/` | Larger sections composed from components (dashboards, pricing, galleries). |
| `src/screens/<kebab>/` | Full app screens, rendered at native size with CSS `zoom` (see CONVENTIONS). |
| `src/motion/<kebab>/` | Animated backgrounds and effects. |
| `src/illustrations/<kebab>/` | Decorative product illustrations. |
| `src/screens/_layouts/` | Shared screen layouts (AppShell, SettingsLayout, OnboardingLayout, ChatLayout). |
| `src/screens/_shared/`, `src/illustrations/_parts/` | Shared pieces used by several items. Before editing one, `grep -rl <file> src` and re-check its users. |
| `src/lib/cn.ts` | `cn()` class-name helper (clsx + tailwind-merge). |
| `src/styles/` | `theme.css` (tokens), `fonts.css`, `library.css` (package stylesheet entry), `globals.css` (Storybook only). |
| `src/index.ts` | Generated barrel of every item. |
| `.storybook/` | Storybook config, plus `Gallery.stories.tsx` (all items in one page). |
| `scripts/` | Build, codegen and measuring tools; each file starts with a usage comment. |
| `videos/`, `jpg/` | Reference recordings and stills (local only, git-ignored). |
| `.refs/` | Measuring output: frames, shots, `audit.csv` (progress source of truth), a11y logs. Git-ignored. |
| `dist/` | Package build output (git-ignored). |

Each item folder holds `<Pascal>.tsx` (component, JSDoc on props), `<Pascal>.stories.tsx` and `index.ts`.
Inside the kit, import with the `@/` alias (`@/components/button`); apps import from the package root.

## Rules that are easy to break

- `src/index.ts` and `CATALOG.md` are generated: run `npm run gen:index` (it also regenerates the catalog) after
  adding, renaming or removing an item. Never edit either by hand.
- Do not edit `src/styles/theme.css` or `globals.css` for one item; use token utilities or an arbitrary value.
- Folder names must be unique across components, blocks, screens, motion and illustrations: the package build fails on a clash.
- Story-only helpers must stay out of anything `src/index.ts` exports: everything reachable from it ships.
- No new runtime dependencies: every bare import becomes a dependency of every consuming app.
- Local-only files never go to GitHub: `scripts/mirror/`, `.refs/`, `videos/`, `jpg/` and the local `mirror` branch. Do not
  commit, force-add or push them, and do not add exceptions for them to `.gitignore`. A local `pre-push` hook blocks it; never
  bypass it with `--no-verify`.

## API contract

Every item must be drivable from an app (data in, actions out, controllable state, translatable `labels`). The rules and the
verification routine are in `CONVENTIONS.md` -> "Component API contract"; `node scripts/api-audit.mjs <filter>` shows what is missing
per item. Use `useControllableState` from `@/lib/use-controllable-state` for every `x`/`defaultX`/`onXChange` pair.

## Responsive contract

Items must also work from 375 to 1920 px without changing at the reference viewport: container queries (`@container`, `@max-*:`),
reflow before shrinking, horizontal scroll inside wide data, `useFitScale` for artwork, `fluid` / `ScreenLayoutProvider` for
screens. Rules and the check (`node scripts/responsive.mjs <filter>`) are in `CONVENTIONS.md` -> "Responsive contract".

## Commands

`npm run storybook` · `npm run typecheck` · `npm run build` · `npm run gen:index` · `npm run gen:catalog`.
Measuring scripts (`shot.sh`, `diff.sh`, `recheck.sh`, `audit.mjs`, `a11y.mjs`) take a story id from `CATALOG.md` and
need Storybook running on :6006.
