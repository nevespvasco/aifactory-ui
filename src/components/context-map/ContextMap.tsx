import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

export type ContextMapKind = "system" | "tools" | "memory" | "file" | "chat" | "tool-result";

export interface ContextMapItem {
  /** Stable id. */
  id: string;
  /** Block title. */
  label: string;
  /** Category; sets the colour and the caption after the size. */
  kind: ContextMapKind;
  /** Size in tokens. */
  tokens: number;
  /** Optional mark before the label (e.g. a vendor glyph). */
  icon?: ReactNode;
  /** With `autoPlay`, when the block enters the window, in ms after mount. */
  at?: number;
  /** With `autoPlay`, later size changes (e.g. a growing chat). */
  updates?: { at: number; tokens: number }[];
}

/** Every piece of UI text except the per-kind captions (`kindLabels`), so the map can be translated. */
export interface ContextMapLabels {
  /** Default name of the unused region (when `freeLabel` is not set). */
  free: string;
  /** Accessible name of the map; sizes are already formatted ("42.4k"). */
  map: (title: string, used: string, limit: string) => string;
  /** Accessible name of a block. */
  item: (label: string, size: string, kind: string) => string;
  /** Accessible name of the free region. */
  freeItem: (free: string, size: string) => string;
}

export interface ContextMapProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Heading. */
  title?: string;
  /** Icon before the heading. */
  icon?: ReactNode;
  /** Agent whose context is shown. */
  agent?: { name: string; icon?: ReactNode };
  /** Called when the agent selector is pressed. */
  onAgentClick?: () => void;
  /** Blocks in insertion order. */
  items: ContextMapItem[];
  /** Window size in tokens. */
  limit: number;
  /** Plays `at` / `updates` timings. */
  autoPlay?: boolean;
  /** Note under the map. */
  note?: ReactNode;
  /** Label of the unused region (default `labels.free`). */
  freeLabel?: string;
  /** Override any UI text. */
  labels?: Partial<ContextMapLabels>;
  /** Captions per kind. */
  kindLabels?: Partial<Record<ContextMapKind, string>>;
  /** Called when a block is pressed. */
  onItemClick?: (id: string) => void;
  /** Map width in px. */
  width?: number;
  /** Map height in px. */
  height?: number;
}

const defaultLabels: ContextMapLabels = {
  free: "Free",
  map: (title, used, limit) => `${title}: ${used} of ${limit} used`,
  item: (label, size, kind) => `${label}, ${size}, ${kind}`,
  freeItem: (free, size) => `${free}, ${size}`,
};

const tones: Record<ContextMapKind, { box: string; label: string; sub: string }> = {
  system: { box: "bg-[#2a2a2c] border-[#343437]", label: "text-[#c8c8cc]", sub: "text-[#77777c]" },
  tools: { box: "bg-[#23323c] border-[#2e4753]", label: "text-[#5cc0e8]", sub: "text-[#4a8faa]" },
  memory: { box: "bg-[#372e45] border-[#4c3f60]", label: "text-[#d9c2f5]", sub: "text-[#9582ae]" },
  chat: { box: "bg-[#372e45] border-[#4c3f60]", label: "text-[#d9c2f5]", sub: "text-[#9582ae]" },
  file: { box: "bg-[#23344a] border-[#2f4a69]", label: "text-[#8cc4f8]", sub: "text-[#5a8ab8]" },
  "tool-result": { box: "bg-[#40312a] border-[#6a4a36]", label: "text-[#f5b062]", sub: "text-[#b98555]" },
};

const defaultKindLabels: Record<ContextMapKind, string> = {
  system: "System prompt",
  tools: "Tools",
  memory: "Memory",
  file: "File",
  chat: "Chat",
  "tool-result": "Tool result",
};

const fmt = (n: number) => {
  const k = n / 1000;
  return (k >= 100 ? Math.round(k).toString() : k.toFixed(1).replace(/\.0$/, "")) + "k";
};

interface Rect { x: number; y: number; w: number; h: number }

/** Binary treemap: split the list where the two halves are most balanced, cut along the longer side. */
function layout(items: { id: string; v: number }[], r: Rect, out: Map<string, Rect>) {
  if (!items.length) return;
  if (items.length === 1) {
    out.set(items[0].id, r);
    return;
  }
  const total = items.reduce((s, i) => s + i.v, 0);
  let acc = 0, k = 1, best = Infinity;
  for (let i = 0; i < items.length - 1; i++) {
    acc += items[i].v;
    const d = Math.abs(total / 2 - acc);
    if (d < best) { best = d; k = i + 1; }
  }
  const a = items.slice(0, k), b = items.slice(k);
  const f = a.reduce((s, i) => s + i.v, 0) / (total || 1);
  if (r.w > r.h) {
    layout(a, { ...r, w: r.w * f }, out);
    layout(b, { ...r, x: r.x + r.w * f, w: r.w * (1 - f) }, out);
  } else {
    layout(a, { ...r, h: r.h * f }, out);
    layout(b, { ...r, y: r.y + r.h * f, h: r.h * (1 - f) }, out);
  }
}

function useTween(target: number, animate: boolean, duration = 600) {
  const [v, setV] = useState(target);
  const ref = useRef(target);
  useEffect(() => {
    if (!animate) { ref.current = target; setV(target); return; }
    const from = ref.current, start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      ref.current = from + (target - from) * (1 - Math.pow(1 - p, 3));
      setV(ref.current);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, animate, duration]);
  return v;
}

const fade = { maskImage: "linear-gradient(90deg,#000 calc(100% - 14px),transparent)", WebkitMaskImage: "linear-gradient(90deg,#000 calc(100% - 14px),transparent)" };

/** Treemap of what occupies an agent's context window, with the free space alongside. */
export function ContextMap({
  title = "Context",
  icon,
  agent,
  onAgentClick,
  items,
  limit,
  autoPlay = false,
  note,
  freeLabel: freeLabelProp,
  labels: labelOverrides,
  kindLabels,
  onItemClick,
  width = 680,
  height = 280,
  className,
  style,
  ...rest
}: ContextMapProps) {
  const reduce = useReducedMotion();
  const t = { ...defaultLabels, ...labelOverrides };
  const freeLabel = freeLabelProp ?? t.free;
  // Animation clock: `autoPlay` only chooses where it starts.
  const startElapsed = autoPlay ? 0 : Infinity;
  const [elapsed, setElapsed] = useState(startElapsed);

  useEffect(() => {
    if (!autoPlay) { setElapsed(Infinity); return; }
    setElapsed(0);
    const times = new Set<number>();
    items.forEach((i) => { if (i.at) times.add(i.at); i.updates?.forEach((u) => times.add(u.at)); });
    const timers = [...times].map((t) => setTimeout(() => setElapsed((e) => Math.max(e, t)), t));
    return () => timers.forEach(clearTimeout);
  }, [autoPlay, items]);

  const current = useMemo(
    () =>
      items
        .filter((i) => (i.at ?? 0) <= elapsed)
        .map((i) => {
          const ups = (i.updates ?? []).filter((u) => u.at <= elapsed);
          return { ...i, tokens: ups.length ? ups[ups.length - 1].tokens : i.tokens };
        }),
    [items, elapsed],
  );

  const used = current.reduce((s, i) => s + i.tokens, 0);
  const shownUsed = useTween(used, !reduce);
  const kinds = { ...defaultKindLabels, ...kindLabels };

  const pad = 3.5, g = 1.5;
  const iw = width - 2 - pad * 2, ih = height - 2 - pad * 2;
  const usedW = Math.min(1, used / limit) * iw;
  const rects = useMemo(() => {
    const m = new Map<string, Rect>();
    layout(current.map((i) => ({ id: i.id, v: i.tokens })), { x: pad, y: pad, w: usedW, h: ih }, m);
    return m;
  }, [current, usedW, ih]);
  const move = "transition-[left,top,width,height,opacity] duration-[550ms] ease-out-quint motion-reduce:transition-none";

  return (
    <section {...rest} className={cn("max-w-full", className)} style={{ ...style, width }}>
      <header className="flex h-7 items-center gap-2.5">
        <span aria-hidden className="ml-0.5 [&_svg]:size-[0.875rem]">
          {icon ?? (
            <svg viewBox="0 0 14 14">
              <rect x="1" y="1" width="6.5" height="12" rx="1.6" fill="#4da3f5" />
              <rect x="9" y="1" width="4" height="5" rx="1.3" fill="#3973a2" />
              <rect x="9" y="7.5" width="4" height="5.5" rx="1.3" fill="#2a4f73" />
            </svg>
          )}
        </span>
        <h3 className="m-0 text-[0.8125rem] font-semibold text-fg">{title}</h3>
        {agent && (
          <button
            type="button"
            onClick={onAgentClick}
            className="-ml-0.5 inline-flex h-7 items-center gap-2 rounded-lg border border-line pl-2 pr-1.5 text-[0.8125rem] text-muted transition-colors duration-150 hover:bg-raised hover:text-fg"
          >
            {agent.icon && <span aria-hidden className="[&_svg]:size-[0.875rem]">{agent.icon}</span>}
            {agent.name}
            <span className="rounded-[0.3125rem] bg-[#2c2c2f] px-1.5 text-[0.71875rem] leading-[1.125rem] text-[#b4b4b8] tabular-nums">{fmt(limit)}</span>
            <ChevronDown aria-hidden className="size-3" strokeWidth={2.2} />
          </button>
        )}
        <span className="ml-auto text-[0.78125rem] tabular-nums text-subtle">
          <span className="font-medium text-fg">{fmt(shownUsed)}</span> / {fmt(limit)}
        </span>
        <span className="rounded-[0.3125rem] bg-[#252427] px-1.5 text-[0.75rem] font-medium leading-5 text-[#c4c4c8] tabular-nums">
          {Math.round((shownUsed / limit) * 100)}%
        </span>
      </header>

      <div
        role="list"
        aria-label={t.map(title, fmt(used), fmt(limit))}
        className="relative mt-[0.6875rem] overflow-hidden rounded-xl border border-line bg-[#1b1a1d]"
        style={{ height }}
      >
        {current.map((it) => {
          const r = rects.get(it.id)!;
          const tone = tones[it.kind];
          const w = r.w - g * 2;
          const Tag = onItemClick ? "button" : "div";
          return (
            <Tag
              key={it.id}
              role={onItemClick ? undefined : "listitem"}
              type={onItemClick ? "button" : undefined}
              onClick={onItemClick ? () => onItemClick(it.id) : undefined}
              aria-label={t.item(it.label, fmt(it.tokens), kinds[it.kind])}
              className={cn(
                "absolute animate-fade-in overflow-hidden rounded-lg border px-[0.5625rem] py-[0.4375rem] text-left",
                move,
                tone.box,
                onItemClick && "hover:brightness-125",
              )}
              style={{ left: r.x + g, top: r.y + g, width: Math.max(w, 0), height: Math.max(r.h - g * 2, 0) }}
            >
              <span className={cn("flex items-center gap-1.5 whitespace-nowrap text-[0.8125rem] font-medium leading-[1.0625rem]", tone.label)} style={fade}>
                {it.icon && <span aria-hidden className="shrink-0 [&_svg]:size-3">{it.icon}</span>}
                {it.label}
              </span>
              <span
                className={cn("block whitespace-nowrap text-[0.75rem] leading-[0.9375rem] tabular-nums transition-opacity duration-300", tone.sub, r.h - g * 2 < 46 && "opacity-0")}
                style={fade}
              >
                {fmt(it.tokens)}
                {w >= 120 && ` · ${kinds[it.kind]}`}
              </span>
            </Tag>
          );
        })}
        <div
          role="listitem"
          aria-label={t.freeItem(freeLabel, fmt(Math.max(limit - used, 0)))}
          className={cn("absolute overflow-hidden rounded-lg border border-dashed border-[#434347] px-[0.5625rem] py-[0.4375rem]", move)}
          style={{
            left: pad + usedW + g,
            top: pad + g,
            width: Math.max(iw - usedW - g * 2, 0),
            height: ih - g * 2,
            backgroundImage: "repeating-linear-gradient(135deg, transparent 0 8px, rgb(255 255 255 / 0.035) 8px 9px)",
          }}
        >
          <span className="block text-[0.8125rem] font-medium leading-[1.0625rem] text-subtle">{freeLabel}</span>
          <span className="block text-[0.75rem] leading-[0.9375rem] text-faint tabular-nums">{fmt(Math.max(limit - shownUsed, 0))}</span>
        </div>
      </div>
      {note && <p className="m-0 mt-[0.625rem] text-[0.75rem] text-subtle">{note}</p>}
    </section>
  );
}
