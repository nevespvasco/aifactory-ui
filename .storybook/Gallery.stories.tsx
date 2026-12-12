import { useEffect, useMemo, useRef, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";

/*
 * Storybook-only page: every item's first story ("Overview") in one scrollable grid.
 * Each tile is its own lazy iframe, so overlays, toasts and timers stay isolated and the
 * tile renders exactly like the real story (same stage decorator). Lives in .storybook/
 * so it never reaches src/index.ts or the package build.
 */

const GALLERY_TITLE = "Gallery/All components";
const GALLERY_ID = "gallery-all-components--gallery";
const GROUPS = ["Primitives", "Forms", "Overlays", "Navigation", "Data", "Charts", "AI", "Agents", "Motion", "Illustrations", "Blocks", "Screens"];
const STAGE_W = 894;

type IndexEntry = { id: string; title: string; name: string; type: string };
type Item = { id: string; title: string; group: string; name: string; height: number };

function useItems() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetch("index.json")
      .then((r) => r.json() as Promise<{ entries: Record<string, IndexEntry> }>)
      .then(({ entries }) => {
        const byTitle = new Map<string, IndexEntry>();
        for (const e of Object.values(entries)) {
          if (e.type !== "story" || e.title === GALLERY_TITLE) continue;
          const current = byTitle.get(e.title);
          if (!current || (e.name === "Overview" && current.name !== "Overview")) byTitle.set(e.title, e);
        }
        const list = [...byTitle.values()].map((e) => {
          const [group = "Other", ...rest] = e.title.split("/");
          return { id: e.id, title: e.title, group, name: rest.join(" / ") || e.title, height: group === "Screens" ? 558 : 520 };
        });
        const rank = (g: string) => (GROUPS.indexOf(g) === -1 ? GROUPS.length : GROUPS.indexOf(g));
        list.sort((a, b) => rank(a.group) - rank(b.group) || a.name.localeCompare(b.name));
        setItems(list);
      })
      .catch((err: unknown) => setError(String(err)));
  }, []);
  return { items, error };
}

const css = `
.gal { min-height: 100vh; background: var(--color-canvas); color: var(--color-fg); font: 14px/20px var(--font-sans, Inter, sans-serif); }
.gal-bar { position: sticky; top: 0; z-index: 10; display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; padding: 12px 24px; background: color-mix(in srgb, var(--color-canvas) 88%, transparent); backdrop-filter: blur(10px); border-bottom: 1px solid var(--color-line); }
.gal-bar h1 { margin: 0 8px 0 0; font-size: 15px; font-weight: 600; }
.gal-count { color: var(--color-muted); font-variant-numeric: tabular-nums; }
.gal-input { width: 220px; height: 30px; padding: 0 10px; border-radius: 8px; border: 1px solid var(--color-line); background: var(--color-sunken); color: var(--color-fg); font: inherit; outline: none; }
.gal-input:focus-visible { border-color: var(--color-line-strong); }
.gal-chips { display: flex; flex-wrap: wrap; gap: 4px; }
.gal-chip { height: 26px; padding: 0 10px; border-radius: 999px; border: 1px solid var(--color-line); background: transparent; color: var(--color-fg-soft); font: inherit; font-size: 12px; cursor: pointer; }
.gal-chip:hover { background: var(--color-hover); }
.gal-chip[aria-pressed="true"] { background: var(--color-solid); color: var(--color-solid-fg); border-color: transparent; }
.gal-sizes { margin-left: auto; display: flex; gap: 4px; }
.gal-link { display: inline-flex; align-items: center; margin-left: 8px; text-decoration: none; }
.gal-section { padding: 20px 24px 8px; }
.gal-section h2 { margin: 0 0 12px; font-size: 13px; font-weight: 600; color: var(--color-fg-soft); }
.gal-section h2 span { margin-left: 6px; color: var(--color-subtle); font-weight: 400; }
.gal-section h2 { display: flex; align-items: baseline; }
.gal-more { margin-left: auto; padding: 2px 8px; border: 0; border-radius: 6px; background: transparent; color: var(--color-muted); font: inherit; font-size: 12px; font-weight: 400; cursor: pointer; }
.gal-more:hover { background: var(--color-hover); color: var(--color-fg); }
.gal-grid { display: grid; gap: 16px; }
.gal-tile { display: flex; flex-direction: column; gap: 6px; color: inherit; text-decoration: none; }
.gal-frame { position: relative; overflow: hidden; border-radius: 10px; border: 1px solid var(--color-line); background: var(--color-sunken); }
.gal-tile:hover .gal-frame { border-color: var(--color-line-strong); }
.gal-frame iframe { position: absolute; top: 0; left: 0; border: 0; transform-origin: 0 0; pointer-events: none; background: transparent; transition: opacity 200ms; }
.gal-name { font-size: 12px; line-height: 16px; color: var(--color-fg-soft); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.gal-tile:hover .gal-name { color: var(--color-fg); }
.gal-empty { padding: 48px 24px; color: var(--color-muted); }
`;

const SIZES = { S: 0.26, M: 0.36, L: 0.5 } as const;
type Size = keyof typeof SIZES;

/*
 * Load queue. In dev, Vite serves every module separately, so each tile's iframe makes hundreds of requests;
 * letting the browser start dozens at once fails with ERR_INSUFFICIENT_RESOURCES. Tiles near the viewport ask
 * for a slot, at most MAX_LOADING iframes load at a time, and a tile that scrolls away before its turn leaves
 * the queue.
 */
const MAX_LOADING = 3;
const SLOT_TIMEOUT_MS = 20_000;
const UNLOAD_DELAY_MS = 1500;
const slots = { active: 0, waiting: [] as Array<() => void> };

/** Calls `grant` when a slot is free; returns a function that leaves the queue if still waiting. */
function requestSlot(grant: () => void): () => void {
  if (slots.active < MAX_LOADING) {
    slots.active++;
    grant();
    return () => {};
  }
  slots.waiting.push(grant);
  return () => {
    const i = slots.waiting.indexOf(grant);
    if (i !== -1) slots.waiting.splice(i, 1);
  };
}

function releaseSlot() {
  const next = slots.waiting.shift();
  if (next) next();
  else slots.active = Math.max(0, slots.active - 1);
}

function Tile({ item, scale }: { item: Item; scale: number }) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [loaded, setLoaded] = useState(false);
  const holding = useRef(false);
  const w = Math.round(STAGE_W * scale);
  const h = Math.round(item.height * scale);

  const release = () => {
    if (!holding.current) return;
    holding.current = false;
    releaseSlot();
  };

  /*
   * Live only while near the viewport. Entering asks for a load slot; leaving gives up the place in line, or,
   * once loaded, removes the iframe after a short grace period (so a quick scroll back does not reload it).
   * Every live story runs its own React app, animations and timers, so keeping off-screen ones mounted is
   * what made the page slow.
   */
  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;
    let leave: (() => void) | null = null;
    let unloadTimer: ReturnType<typeof setTimeout> | undefined;
    const unload = () => {
      leave?.();
      leave = null;
      release();
      setSrc(null);
      setLoaded(false);
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          clearTimeout(unloadTimer);
          if (!leave) {
            leave = requestSlot(() => {
              leave = () => {};
              holding.current = true;
              setSrc(`iframe.html?id=${item.id}&viewMode=story`);
            });
          }
        } else if (leave) {
          clearTimeout(unloadTimer);
          unloadTimer = setTimeout(unload, UNLOAD_DELAY_MS);
        }
      },
      { rootMargin: "200px 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      clearTimeout(unloadTimer);
      leave?.();
    };
  }, [item.id]);

  // A slot is held until the iframe loads (or a timeout, so one stuck story cannot stall the queue).
  useEffect(() => {
    if (!src) return;
    const t = setTimeout(release, SLOT_TIMEOUT_MS);
    return () => {
      clearTimeout(t);
      release();
    };
  }, [src]);

  return (
    <a className="gal-tile" href={`./?path=/story/${item.id}`} target="_top" title={item.title}>
      <div ref={frameRef} className="gal-frame" style={{ width: w, height: h }}>
        {src && (
          <iframe
            src={src}
            title={item.title}
            tabIndex={-1}
            scrolling="no"
            onLoad={() => {
              setLoaded(true);
              release();
            }}
            style={{ width: STAGE_W, height: item.height, transform: `scale(${scale})`, opacity: loaded ? 1 : 0 }}
          />
        )}
      </div>
      <span className="gal-name" style={{ width: w }}>{item.name}</span>
    </a>
  );
}

function Gallery() {
  const { items, error } = useItems();
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<string | null>(null);
  const [size, setSize] = useState<Size>("M");
  const scale = SIZES[size];

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (items ?? []).filter((i) => (!group || i.group === group) && (!q || i.title.toLowerCase().includes(q)));
  }, [items, query, group]);

  const sections = useMemo(() => {
    const map = new Map<string, Item[]>();
    for (const i of visible) map.set(i.group, [...(map.get(i.group) ?? []), i]);
    return [...map.entries()];
  }, [visible]);

  const groups = useMemo(() => [...new Set((items ?? []).map((i) => i.group))], [items]);

  return (
    <div className="gal">
      <style>{css}</style>
      <div className="gal-bar">
        <h1>All components</h1>
        <span className="gal-count">{items ? `${visible.length} / ${items.length}` : "…"}</span>
        <input className="gal-input" type="search" placeholder="Filter by name…" value={query} onChange={(e) => setQuery(e.target.value)} aria-label="Filter components" />
        <div className="gal-chips" role="group" aria-label="Group">
          <button className="gal-chip" aria-pressed={group === null} onClick={() => setGroup(null)}>All</button>
          {groups.map((g) => (
            <button key={g} className="gal-chip" aria-pressed={group === g} onClick={() => setGroup(group === g ? null : g)}>{g}</button>
          ))}
        </div>
        <div className="gal-sizes" role="group" aria-label="Tile size">
          {(Object.keys(SIZES) as Size[]).map((s) => (
            <button key={s} className="gal-chip" aria-pressed={size === s} onClick={() => setSize(s)}>{s}</button>
          ))}
          {window.self !== window.top && (
            <a className="gal-chip gal-link" href={`iframe.html?id=${GALLERY_ID}&viewMode=story`} target="_blank" rel="noreferrer">Open full page ↗</a>
          )}
        </div>
      </div>
      {error && <p className="gal-empty">Could not load index.json: {error}</p>}
      {items && sections.length === 0 && <p className="gal-empty">Nothing matches “{query}”.</p>}
      {sections.map(([g, list]) => (
        <section key={g} className="gal-section">
          <h2>
            {g}<span>{list.length}</span>
            {group === g ? (
              <button className="gal-more" onClick={() => setGroup(null)}>← All sections</button>
            ) : (
              <button className="gal-more" onClick={() => { setGroup(g); window.scrollTo({ top: 0 }); }} aria-label={`Show all ${g}`}>Show all {g} →</button>
            )}
          </h2>
          <div className="gal-grid" style={{ gridTemplateColumns: `repeat(auto-fill, ${Math.round(STAGE_W * scale)}px)` }}>
            {list.map((i) => <Tile key={i.id} item={i} scale={scale} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

const meta = {
  title: GALLERY_TITLE,
  parameters: { stage: false, layout: "fullscreen", a11y: { disable: true } },
} satisfies Meta;

export default meta;

/** Every item's Overview story at once. Click a tile to open the story. */
export const Gallery_: StoryObj = { name: "All components", render: () => <Gallery /> };
