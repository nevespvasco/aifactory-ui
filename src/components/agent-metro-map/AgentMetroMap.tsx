import { useEffect, useMemo, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export type MetroLabelPosition = "top" | "bottom" | "right" | "left" | "top-left" | "top-right";

export interface MetroStation {
  id: string;
  /** Step name. */
  label: string;
  /** Column on the map grid (fractions allowed). */
  x: number;
  /** Row on the map grid. */
  y: number;
  /** Where the label sits relative to the dot. */
  labelPosition?: MetroLabelPosition;
}

/** A stop on a line: a station id, or a bare grid point the line bends through without stopping. */
export type MetroStop = string | { x: number; y: number };

export interface MetroLine {
  id: string;
  /** Agent name shown in the legend. */
  name: string;
  /** Line colour (any CSS colour). */
  color: string;
  /** Model vendor mark shown in the legend chip. */
  icon?: ReactNode;
  /** Ordered stops. The line's train departs once every other line passing through its first station has arrived there. */
  stops: MetroStop[];
}

/** Every UI text of the map, so it can be translated. Entries with values are functions. */
export interface AgentMetroMapLabels {
  /** Accessible name of the map when it has no `title`. */
  agentMap: string;
  /** Accessible name of the legend list of lines. */
  lines: string;
  /** Accessible name of the drawing. */
  map: string;
  /** Accessible name of a station; `reached` is true once a train got there. */
  station: (label: string, reached: boolean) => string;
}

export interface AgentMetroMapProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Map title. */
  title?: string;
  lines: MetroLine[];
  stations: MetroStation[];
  /** Run the trains automatically. */
  autoPlay?: boolean;
  /** Restart from the beginning after the last train arrives. */
  loop?: boolean;
  /** Progress in hops when not auto-playing (0 = every train at its origin; fractions are mid-hop). */
  progress?: number;
  /** Seconds a hop takes (travel + dwell). */
  hopSeconds?: number;
  /** Seconds of each hop spent moving. */
  travelSeconds?: number;
  /** Seconds before the first departure (the map draws in during this time). */
  introSeconds?: number;
  /** Grid cell size in px. */
  cellWidth?: number;
  cellHeight?: number;
  /** Called when a station is activated. */
  onStationSelect?: (station: MetroStation) => void;
  /** Id of the line highlighted in the legend (controlled); `null` highlights none. */
  focusedLine?: string | null;
  /** Initially highlighted line id when uncontrolled. */
  defaultFocusedLine?: string | null;
  /** Called with the next highlighted line id (`null` when it is cleared) when a legend chip is pressed. */
  onFocusedLineChange?: (lineId: string | null) => void;
  /** Called when a legend chip is pressed, in addition to toggling the highlight. */
  onLineSelect?: (line: MetroLine) => void;
  /** Override any UI text. */
  labels?: Partial<AgentMetroMapLabels>;
}

const defaultLabels: AgentMetroMapLabels = {
  agentMap: "Agent map",
  lines: "Lines",
  map: "Map",
  station: (label, reached) => `${label}${reached ? " (reached)" : ""}`,
};

const PAD_X = 56;
const PAD_TOP = 56.5;
const PAD_BOTTOM = 43;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

interface Pt { x: number; y: number }

/** Agents as metro lines: shared stations are hand-offs, trains show where each agent currently is. */
export function AgentMetroMap({
  title,
  lines,
  stations,
  autoPlay = true,
  loop = false,
  progress = 0,
  hopSeconds = 1.7,
  travelSeconds = 0.9,
  introSeconds = 1.7,
  cellWidth = 77,
  cellHeight = 88,
  onStationSelect,
  focusedLine,
  defaultFocusedLine = null,
  onFocusedLineChange,
  onLineSelect,
  labels: labelOverrides,
  className,
  style,
  ...props
}: AgentMetroMapProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const reduced = useReducedMotion();
  const [focusLine, setFocusLine] = useControllableState<string | null>({
    value: focusedLine,
    defaultValue: defaultFocusedLine,
    onChange: onFocusedLineChange,
  });

  const model = useMemo(() => {
    const byId = new Map(stations.map((s) => [s.id, s]));
    const px = (p: Pt): Pt => ({ x: PAD_X + p.x * cellWidth, y: PAD_TOP + p.y * cellHeight });
    const built = lines.map((line) => {
      const pts: Pt[] = [];
      const stationAt: { id: string; index: number; dist: number }[] = [];
      let dist = 0;
      let d = "";
      const raw = line.stops
        .map((s) => (typeof s === "string" ? byId.get(s) : s))
        .filter((s): s is MetroStation | Pt => !!s);
      raw.forEach((s, i) => {
        const p = px(s);
        if (i > 0) dist += Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y);
        pts.push(p);
        const stop = line.stops[i];
        if (typeof stop === "string") stationAt.push({ id: stop, index: stationAt.length, dist });
        const isBend = typeof stop !== "string" && i > 0 && i < raw.length - 1;
        if (i === 0) d += `M${p.x} ${p.y}`;
        else if (isBend) {
          const a = pts[i - 1];
          const b = px(raw[i + 1]);
          const r = 12;
          const la = Math.hypot(p.x - a.x, p.y - a.y);
          const lb = Math.hypot(b.x - p.x, b.y - p.y);
          d += `L${p.x - ((p.x - a.x) / la) * r} ${p.y - ((p.y - a.y) / la) * r}Q${p.x} ${p.y} ${p.x + ((b.x - p.x) / lb) * r} ${p.y + ((b.y - p.y) / lb) * r}`;
        } else d += `L${p.x} ${p.y}`;
      });
      return { line, pts, stationAt, total: dist, d };
    });
    // Departure hop of each line: wait for every other line that passes through its origin.
    const start = new Map<string, number>(built.map((b) => [b.line.id, 0]));
    for (let pass = 0; pass < built.length; pass++) {
      for (const b of built) {
        const origin = b.stationAt[0]?.id;
        let s = 0;
        for (const o of built) {
          if (o === b) continue;
          const hit = o.stationAt.find((st) => st.id === origin);
          if (hit && hit.index > 0) s = Math.max(s, (start.get(o.line.id) ?? 0) + hit.index);
        }
        start.set(b.line.id, s);
      }
    }
    const lastHop = Math.max(0, ...built.map((b) => (start.get(b.line.id) ?? 0) + b.stationAt.length - 1));
    const count = new Map<string, number>();
    built.forEach((b) => b.stationAt.forEach((s) => count.set(s.id, (count.get(s.id) ?? 0) + 1)));
    const cols = Math.max(0, ...stations.map((s) => s.x));
    const rows = Math.max(0, ...stations.map((s) => s.y));
    return { built, start, lastHop, count, px, width: PAD_X * 2 + cols * cellWidth, height: PAD_TOP + rows * cellHeight + PAD_BOTTOM };
  }, [lines, stations, cellWidth, cellHeight]);

  // Seconds since mount. Interval-driven so it keeps running in throttled tabs.
  const fit = useFitScale<HTMLDivElement>(model.width - 3);
  const [clock, setClock] = useState(0);
  const endSeconds = introSeconds + model.lastHop * hopSeconds + 1.5;
  useEffect(() => {
    if (!autoPlay || reduced) return;
    const t0 = performance.now();
    const id = window.setInterval(() => {
      let t = (performance.now() - t0) / 1000;
      if (t > endSeconds) {
        if (loop) t %= endSeconds;
        else {
          t = endSeconds;
          window.clearInterval(id);
        }
      }
      setClock(t);
    }, 1000 / 60);
    return () => window.clearInterval(id);
  }, [autoPlay, reduced, loop, endSeconds]);

  // Global hop position: integer part = completed hops, fraction = travel progress of the current hop.
  let hop: number;
  let intro = 1;
  if (autoPlay && !reduced) {
    intro = Math.min(1, clock / Math.min(0.75, introSeconds || 0.001));
    const t = Math.max(0, clock - introSeconds);
    const k = Math.floor(t / hopSeconds);
    hop = Math.min(model.lastHop, k + ease(Math.min(1, (t - k * hopSeconds) / travelSeconds)));
  } else hop = reduced && autoPlay ? model.lastHop : Math.max(0, Math.min(model.lastHop, progress));

  const visited = new Map<string, string[]>(); // station id -> colours of lines that reached / are heading to it
  const trains = model.built.map((b) => {
    const s = model.start.get(b.line.id) ?? 0;
    const local = hop - s;
    const n = b.stationAt.length - 1;
    const started = local >= 0;
    const lp = Math.max(0, Math.min(n, local));
    const i = Math.min(n, Math.floor(lp));
    const f = lp - i;
    const from = b.stationAt[i];
    const to = b.stationAt[Math.min(n, i + 1)];
    const dist = from.dist + (to.dist - from.dist) * f;
    if (started) {
      const reach = f > 0 ? i + 1 : i;
      b.stationAt.slice(0, reach + 1).forEach((st) => visited.set(st.id, [...(visited.get(st.id) ?? []), b.line.color]));
    }
    return { ...b, started, dist, moving: f > 0 && f < 1, done: lp >= n && n > 0 };
  });

  const at = (b: (typeof trains)[number], dist: number): Pt => {
    let rest = Math.max(0, Math.min(b.total, dist));
    for (let i = 1; i < b.pts.length; i++) {
      const a = b.pts[i - 1];
      const c = b.pts[i];
      const l = Math.hypot(c.x - a.x, c.y - a.y);
      if (rest <= l || i === b.pts.length - 1) return { x: a.x + ((c.x - a.x) * rest) / (l || 1), y: a.y + ((c.y - a.y) * rest) / (l || 1) };
      rest -= l;
    }
    return b.pts[0];
  };

  const dimmed = (id: string) => focusLine !== null && focusLine !== id;
  const labelStyle = (s: MetroStation, p: Pt) => {
    switch (s.labelPosition ?? "top") {
      case "bottom": return { x: p.x, y: p.y + 24, anchor: "middle" as const };
      case "right": return { x: p.x + 17, y: p.y + 4, anchor: "start" as const };
      case "left": return { x: p.x - 17, y: p.y + 4, anchor: "end" as const };
      case "top-left": return { x: p.x - 8, y: p.y - 12, anchor: "end" as const };
      case "top-right": return { x: p.x + 9, y: p.y - 12, anchor: "start" as const };
      default: return { x: p.x, y: p.y - 16, anchor: "middle" as const };
    }
  };

  return (
    <section
      {...props}
      aria-label={title ?? t.agentMap}
      className={cn("max-w-full rounded-2xl border border-line bg-[#1c1c1e] shadow-card", className)}
      style={{ width: model.width - 1, ...style }}
    >
      <div className="px-[1.375rem] pt-5">
        {title && <h3 className="text-[0.875rem] font-medium leading-5 text-fg">{title}</h3>}
        <ul className="mt-[0.5rem] flex flex-wrap gap-[0.375rem]" aria-label={t.lines}>
          {lines.map((l) => (
            <li key={l.id}>
              <button
                type="button"
                aria-pressed={focusLine === l.id}
                onClick={() => {
                  setFocusLine((v) => (v === l.id ? null : l.id));
                  onLineSelect?.(l);
                }}
                className={cn(
                  "flex h-7 items-center gap-[0.4375rem] rounded-lg bg-[#262628] pl-[0.5625rem] pr-[0.5rem] text-[0.75rem] font-medium text-fg-soft shadow-button transition-[background-color,opacity,color] duration-150 hover:bg-[#2e2e31] hover:text-fg",
                  focusLine === l.id && "bg-[#2e2e31] text-fg",
                  dimmed(l.id) && "opacity-50",
                )}
              >
                <span className="h-[0.15625rem] w-3 rounded-full" style={{ background: l.color }} />
                {l.name}
                {l.icon && (
                  <span className="flex size-[1.125rem] items-center justify-center rounded-[0.3125rem] border border-line bg-[#1c1c1e]">
                    {l.icon}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div ref={fit.ref} className="relative mt-3" style={{ height: model.height, ...fit.style }}>
        <svg width={model.width} height={model.height} className="absolute left-0 top-0 max-w-none overflow-visible" role="group" aria-label={t.map}>
          {trains.map((b) => (
            <g key={b.line.id} fill="none" strokeLinecap="round" strokeLinejoin="round" className="transition-opacity duration-200" opacity={dimmed(b.line.id) ? 0.3 : 1}>
              <path d={b.d} stroke={b.line.color} strokeOpacity={0.28} strokeWidth={1.5} pathLength={1} strokeDasharray={`${intro} 1`} />
              {b.started && b.dist > 0 && (
                <path d={b.d} stroke={b.line.color} strokeWidth={2} pathLength={b.total} strokeDasharray={`${b.dist} ${b.total}`} />
              )}
              {b.moving && (() => {
                const p = at(b, b.dist);
                const q = at(b, b.dist + 22);
                return <path d={`M${p.x} ${p.y}L${q.x} ${q.y}`} stroke="#f2f2f4" strokeWidth={2} />;
              })()}
            </g>
          ))}
          {stations.map((s) => {
            const p = model.px(s);
            const hit = visited.get(s.id);
            const shared = (model.count.get(s.id) ?? 0) > 1;
            const owner = model.built.find((b) => b.stationAt.some((st) => st.id === s.id));
            const color = owner?.line.color ?? "#888";
            const lab = labelStyle(s, p);
            const fade = dimmed(owner?.line.id ?? "") && !model.built.some((b) => b.line.id === focusLine && b.stationAt.some((st) => st.id === s.id));
            return (
              <g
                key={s.id}
                role="button"
                tabIndex={0}
                aria-label={t.station(s.label, !!hit)}
                onClick={() => onStationSelect?.(s)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onStationSelect?.(s);
                  }
                }}
                className="group cursor-pointer outline-none transition-opacity duration-200"
                opacity={(fade ? 0.3 : 1) * intro}
              >
                <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={5}
                  fill="#1c1c1e"
                  stroke={hit ? (shared ? "#d6d6da" : color) : shared ? "#5c5c61" : color}
                  strokeOpacity={hit || shared ? 1 : 0.4}
                  strokeWidth={2}
                  className="transition-[stroke,stroke-opacity] duration-300 group-hover:[stroke-opacity:1] group-focus-visible:stroke-[#5b8def] group-focus-visible:[stroke-opacity:1]"
                />
                {!hit && !shared && <circle cx={p.x} cy={p.y} r={4} fill={color} fillOpacity={0.12} />}
                <text
                  x={lab.x}
                  y={lab.y}
                  textAnchor={lab.anchor}
                  className={cn("select-none text-[0.75rem] font-medium transition-[fill] duration-300 group-hover:fill-[#ececee]", hit ? "fill-[#ececee]" : "fill-[#77777c]")}
                >
                  {s.label}
                </text>
              </g>
            );
          })}
        </svg>
        {trains.map((b) => {
          if (!b.started || b.done) return null;
          const p = at(b, b.dist);
          return (
            <span
              key={b.line.id}
              aria-hidden
              className={cn("pointer-events-none absolute grid size-5 -translate-x-1/2 -translate-y-1/2 grid-cols-3 place-items-center gap-px rounded-[0.375rem] border p-[0.28125rem] shadow-[0_2px_6px_rgb(0_0_0/0.4)] transition-opacity duration-200", dimmed(b.line.id) && "opacity-30")}
              style={{
                left: p.x,
                top: p.y,
                background: `color-mix(in srgb, ${b.line.color} 28%, #222224)`,
                borderColor: `color-mix(in srgb, ${b.line.color} 40%, #222224)`,
                opacity: dimmed(b.line.id) ? undefined : Math.min(1, intro * 2),
              }}
            >
              {Array.from({ length: 9 }, (_, i) => (
                <span
                  key={i}
                  className="size-[0.125rem] rounded-[0.5px] animate-pulse-soft"
                  style={{ background: b.line.color, animationDelay: `${((i * 7) % 9) * -0.18}s` }}
                />
              ))}
            </span>
          );
        })}
      </div>
    </section>
  );
}
