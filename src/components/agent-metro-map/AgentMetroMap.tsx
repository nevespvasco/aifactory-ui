import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { cubicBezier, useReducedMotion } from "motion/react";
import { Popover } from "radix-ui";
import { X } from "lucide-react";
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
  /** Model name shown in the detail panel (see `openLine`), e.g. "Gemini 3 Pro". */
  model?: string;
  /** Vendor mark in front of `model` in the detail panel. Falls back to `icon`. */
  modelIcon?: ReactNode;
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
  /** Badge on the station a line's train is at, in the detail panel. */
  now: string;
  /** Accessible name of the detail panel's close button. */
  close: string;
  /** Accessible name of the list of stops in the detail panel. */
  stops: string;
  /** Accessible name of a legend chip: where the line's train is (`index` stops reached out of `total`). */
  line: (name: string, model: string | undefined, station: string, index: number, total: number) => string;
  /** Accessible name of the detail panel (default: the line name followed by "line"). */
  panel: (name: string) => string;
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
  /** Seconds between the trains leaving their stations (labels update) and the markers starting to move. Default 0.35. */
  launchLagSeconds?: number;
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
  /**
   * Id of the line whose detail panel is open (controlled); `null` closes it. Separate from `focusedLine`: the panel
   * shows the line's model and its stops (reached ones in the line colour, the current one marked `labels.now`, later
   * ones faded) and dims the other lines. Pressing a legend chip only opens it when this prop, `defaultOpenLine` or
   * `onOpenLineChange` is set, so maps that do not use it behave as before.
   */
  openLine?: string | null;
  /** Initially open line id when uncontrolled. Closed by default. */
  defaultOpenLine?: string | null;
  /** Called with the next open line id (`null` when the panel closes: ×, Esc or outside press). */
  onOpenLineChange?: (lineId: string | null) => void;
  /** Called with the station each line's train is working toward (`lineId` -> `stationId`; the last stop once it arrived, absent while the line has not started) on mount and whenever one changes. */
  onCurrentStationsChange?: (current: Record<string, string>) => void;
  /** Override any UI text. */
  labels?: Partial<AgentMetroMapLabels>;
}

const defaultLabels: AgentMetroMapLabels = {
  agentMap: "Agent map",
  lines: "Lines",
  map: "Map",
  station: (label, reached) => `${label}${reached ? " (reached)" : ""}`,
  now: "Now",
  close: "Close",
  stops: "Stops",
  line: (name, model, station, index, total) => `${name} line, ${model ? `${model} – ` : ""}at ${station}, ${index} of ${total} stations`,
  panel: (name) => `${name} line`,
};

/** A line colour mixed into the panel background, for stops the train has not reached. */
const tint = (color: string, percent: number) => `color-mix(in srgb, ${color} ${percent}%, #1c1c1e)`;
const PAD_X = 34;
const PAD_TOP = 52;
const PAD_BOTTOM = 52;
const TRACKING = "tracking-[-0.15px]";
const WHITE62 = "color-mix(in srgb, var(--color-white) 62%, transparent)";
/** Station ring: the line colour (or white for a hand-off) once reached, a quiet mix of it with the surface before. */
const ringColor = (color: string, shared: boolean, reached: boolean) =>
  shared ? (reached ? WHITE62 : `color-mix(in srgb, ${WHITE62} 40%, var(--color-surface))`) : reached ? color : `color-mix(in srgb, ${color} 30%, var(--color-surface))`;
const ease = cubicBezier(0.45, 0, 0.3, 1);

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
  launchLagSeconds = 0.35,
  cellWidth = 77,
  cellHeight = 88,
  onStationSelect,
  focusedLine,
  defaultFocusedLine = null,
  onFocusedLineChange,
  onLineSelect,
  openLine: openLineProp,
  defaultOpenLine,
  onOpenLineChange,
  onCurrentStationsChange,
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
  const [openId, setOpenId] = useControllableState<string | null>({
    value: openLineProp,
    defaultValue: defaultOpenLine ?? null,
    onChange: onOpenLineChange,
  });
  // The legend only opens the panel for apps that use the open-line API, so existing maps keep their behaviour.
  const openable = openLineProp !== undefined || defaultOpenLine !== undefined || onOpenLineChange !== undefined;
  const [hovered, setHovered] = useState<string | null>(null);
  const [pointed, setPointed] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const panelId = useId();
  const anchorRef = useRef<HTMLElement | null>(null);
  const outsideRef = useRef(false);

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
  const fit = useFitScale<HTMLDivElement>(model.width - 1);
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
  let departed = false;
  if (autoPlay && !reduced) {
    departed = clock >= introSeconds;
    const t = Math.max(0, clock - introSeconds - launchLagSeconds);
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
    const lpState = departed && started ? Math.max(lp, 0.0001) : lp;
    const i = Math.min(n, Math.floor(lp));
    const f = lp - i;
    const fState = lpState - Math.floor(lpState);
    const from = b.stationAt[i];
    const to = b.stationAt[Math.min(n, i + 1)];
    const dist = from.dist + (to.dist - from.dist) * f;
    // Index of the last station the train reached or is leaving for; -1 before the line starts.
    const reach = started ? (fState > 0 ? i + 1 : i) : -1;
    // Index of the station the train is working toward (the next stop once it left one, the last stop once it finished).
    const heading = started ? Math.min(n, Math.floor(lpState) + 1) : -1;
    // The open line also lights the station its train is heading for, so the map agrees with its detail panel.
    const lit = b.line.id === openId ? heading : reach;
    if (started) b.stationAt.slice(0, lit + 1).forEach((st) => visited.set(st.id, [...(visited.get(st.id) ?? []), b.line.color]));
    return { ...b, started, dist, heading, current: b.stationAt[heading]?.id, moving: f > 0 && f < 1, done: lp >= n && n > 0 };
  });

  const currentKey = trains.map((b) => `${b.line.id}\u0000${b.current ?? ""}`).join("\u0001");
  const onCurrentRef = useRef(onCurrentStationsChange);
  onCurrentRef.current = onCurrentStationsChange;
  useEffect(() => {
    onCurrentRef.current?.(Object.fromEntries(trains.flatMap((b) => (b.current ? [[b.line.id, b.current] as const] : []))));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `currentKey` is the serialised `trains[].current`.
  }, [currentKey]);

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

  const openTrain = openId === null ? undefined : trains.find((b) => b.line.id === openId);
  const detail = openTrain?.line.id ?? null;
  const animated = autoPlay && !reduced;
  // Opening a line's panel dims the other lines the same way a legend highlight does.
  const emphasis = detail ?? focusLine ?? hovered;
  const dimmed = (id: string) => emphasis !== null && emphasis !== id;
  const labelBox = (s: MetroStation, p: Pt) => {
    switch (s.labelPosition ?? "top") {
      case "bottom": return { left: p.x, top: p.y + 12, transform: "translate(-50%,0)" };
      case "right": return { left: p.x + 13, top: p.y, transform: "translate(0,-50%)" };
      case "left": return { left: p.x - 13, top: p.y, transform: "translate(-100%,-50%)" };
      case "top-left": return { left: p.x - 6, top: p.y - 8, transform: "translate(-100%,-100%)" };
      case "top-right": return { left: p.x + 5, top: p.y - 8, transform: "translate(0,-100%)" };
      default: return { left: p.x, top: p.y - 12, transform: "translate(-50%,-100%)" };
    }
  };

  return (
    <>
      <style href="ui-agent-metro-map-pixel" precedence="default">{"@keyframes ui-ammc-pixel{0%,100%{opacity:1}50%{opacity:.2}}"}</style>
    <section
      {...props}
      ref={sectionRef}
      aria-label={title ?? t.agentMap}
      className={cn("max-w-full rounded-[14px] bg-surface p-[22px] pb-[18px] ring-card-soft", className)}
      style={{ width: model.width + 43, ...style }}
    >
      <div>
        {title && <h3 className={cn("text-[13px] font-medium leading-4 text-white", TRACKING)}>{title}</h3>}
        <Popover.Root
          open={!!openTrain}
          modal={false}
          onOpenChange={(o) => {
            if (!o) setOpenId(null);
          }}
        >
          <Popover.Anchor virtualRef={anchorRef} />
          <ul className="mt-2.5 flex flex-wrap gap-1.5" aria-label={t.lines}>
            {lines.map((l) => {
              const open = detail === l.id;
              const tr = trains.find((b) => b.line.id === l.id);
              const idx = Math.max(0, tr?.heading ?? 0);
              const stationName = (id: string | undefined) => stations.find((st) => st.id === id)?.label ?? id ?? "";
              return (
                <li key={l.id}>
                  <button
                    ref={(el) => {
                      // Keep the last open chip after the panel closes, so focus can return to it.
                      if (open && el) anchorRef.current = el;
                    }}
                    type="button"
                    data-metro-chip=""
                    aria-label={t.line(l.name, l.model, stationName(tr?.stationAt[idx]?.id), idx, tr?.stationAt.length ?? 0)}
                    aria-pressed={focusLine === l.id}
                    onMouseEnter={() => {
                      setHovered(l.id);
                      setPointed(l.id);
                    }}
                    onMouseLeave={() => {
                      setHovered(null);
                      setPointed(null);
                    }}
                    onFocus={() => setHovered(l.id)}
                    onBlur={() => setHovered(null)}
                    aria-haspopup={openable ? "dialog" : undefined}
                    aria-expanded={openable ? open : undefined}
                    aria-controls={open ? panelId : undefined}
                    onClick={() => {
                      setFocusLine((v) => (v === l.id ? null : l.id));
                      if (openable) setOpenId((v) => (v === l.id ? null : l.id));
                      onLineSelect?.(l);
                    }}
                    className={cn(
                      "flex h-7 items-center gap-[7px] rounded-[7px] bg-[#2c2c2f] pl-[9px] pr-2 text-xs font-medium text-white/90 outline-none transition-[opacity,box-shadow] [transition-duration:260ms,200ms] [transition-timing-function:ease] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5b8def]",
                      TRACKING,
                      pointed === l.id || detail === l.id || focusLine === l.id ? "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_3px_rgb(0_0_0/0.5)]" : "ring-card-soft",
                      dimmed(l.id) && "opacity-45",
                    )}
                  >
                    <span className="h-[3px] w-3 rounded-[2px]" style={{ background: l.color }} />
                    <span>{l.name}</span>
                    {l.icon && (
                      <span className="flex size-[18px] items-center justify-center rounded-[5px] bg-[#2c2c2f] ring-card-strong [&_svg]:size-[11px]">
                        {l.icon}
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
          {openTrain && (
            <Popover.Content
              id={panelId}
              side="bottom"
              align="center"
              sideOffset={10}
              collisionPadding={0}
              collisionBoundary={sectionRef.current}
              aria-label={t.panel(openTrain.line.name)}
              onOpenAutoFocus={(e) => {
                e.preventDefault();
                outsideRef.current = false;
                (e.currentTarget as HTMLElement | null)?.focus({ preventScroll: true });
              }}
              onCloseAutoFocus={(e) => {
                e.preventDefault();
                if (!outsideRef.current) anchorRef.current?.focus({ preventScroll: true });
              }}
              onInteractOutside={(e) => {
                // A legend chip handles its own press (it toggles or switches the open line).
                if ((e.target as HTMLElement | null)?.closest?.("[data-metro-chip]")) e.preventDefault();
                else outsideRef.current = true;
              }}
              className="z-50 w-64 max-w-[var(--radix-popover-content-available-width)] origin-[var(--radix-popover-content-transform-origin)] animate-[ui-in_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-scale:0.98] [--in-y:-3px] rounded-[8px] bg-surface px-2.5 pb-[11px] pt-[9px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_12px_28px_-10px_rgb(0_0_0/0.6)] outline-none"
            >
              <div className="flex h-[22px] items-center gap-1.5 pl-0.5">
                <span aria-hidden className="grid size-4 shrink-0 grid-cols-3 place-content-center place-items-center gap-[1.5px]">
                  {Array.from({ length: 9 }, (_, i) => (
                    <i key={i} className="size-[3px] rounded-[1px]" style={{ background: openTrain.line.color }} />
                  ))}
                </span>
                <h4 id={`${panelId}-title`} className={cn("m-0 text-[13px] font-medium leading-5 text-white", TRACKING)}>
                  {openTrain.line.name}
                </h4>
                <Popover.Close aria-label={t.close} className="-mr-1 ml-auto grid size-[22px] place-items-center rounded-md text-white/50 outline-none focus-visible:ring-2 focus-visible:ring-[#5b8def]">
                  <X className="size-3" strokeWidth={1.75} aria-hidden />
                </Popover.Close>
              </div>
              {(openTrain.line.model || openTrain.line.modelIcon || openTrain.line.icon) && (
                <div className={cn("mt-[7px] flex h-[18px] items-center gap-1.5 text-xs leading-[18px] text-white/50 light:text-black/60", TRACKING)}>
                  {(openTrain.line.modelIcon ?? openTrain.line.icon) && (
                    <span className="flex size-[18px] shrink-0 items-center justify-center rounded-[5px] bg-[#2c2c2f] ring-card-strong [&_svg]:size-[11px]">
                      {openTrain.line.modelIcon ?? openTrain.line.icon}
                    </span>
                  )}
                  {openTrain.line.model && <span>{openTrain.line.model}</span>}
                </div>
              )}
              <ol className="m-0 mt-2 list-none border-t border-white/8 p-0 pt-1.5" aria-label={t.stops}>
                {openTrain.stationAt.map((st, k) => {
                  const cur = Math.max(0, openTrain.heading);
                  const reached = k <= cur;
                  const now = k === cur;
                  const color = openTrain.line.color;
                  const label = stations.find((s) => s.id === st.id)?.label ?? st.id;
                  return (
                    <li key={`${st.id}-${k}`} aria-current={now ? "step" : undefined} className={cn("relative flex h-[22px] items-center pl-[21px] transition-colors", reached ? "text-white/90" : "text-white/50 light:text-black/60")}>
                      <span
                        aria-hidden
                        className="absolute left-[2px] top-1/2 size-[11px] -translate-y-1/2 rounded-full bg-[#2c2c2f] transition-[color,box-shadow]"
                        style={{ boxShadow: `inset 0 0 0 2.5px ${reached ? color : tint(color, 30)}` }}
                      />
                      <span className={cn("text-xs leading-[18px] transition-colors", TRACKING, now && "font-medium")}>{label}</span>
                      {now && (
                        <span className={cn("ml-2 inline-flex h-[18px] items-center rounded-[5px] bg-[#4d8dff]/14 px-1.5 text-[11px] leading-none text-[#7fb0ff]", TRACKING)}>
                          {t.now}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ol>
            </Popover.Content>
          )}
        </Popover.Root>
      </div>

      <div ref={fit.ref} className="relative mt-4" style={{ width: model.width - 1, height: model.height, ...fit.style }}>
        <svg width={model.width} height={model.height} className="absolute left-0 top-0 max-w-none overflow-visible" role="group" aria-label={t.map}>
          {trains.map((b, li) => (
            <g key={b.line.id} fill="none" strokeLinecap="round" strokeLinejoin="round" className={cn("transition-opacity duration-[260ms]", dimmed(b.line.id) && "opacity-25", animated && "animate-[ui-fade_0.5s_ease_backwards]")}
              style={animated ? { animationDelay: `${0.08 + 0.09 * li}s` } : undefined}
            >
              <path d={b.d} stroke={b.line.color} strokeOpacity={0.28} strokeWidth={1.5} />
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
            const fade = emphasis !== null && !model.built.some((b) => b.line.id === emphasis && b.stationAt.some((st) => st.id === s.id));
            const grow = emphasis !== null && !fade;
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
                className="group cursor-pointer outline-none"
              >
                <circle cx={p.x} cy={p.y} r={14} fill="transparent" />
                <circle
                  cx={p.x}
                  cy={p.y}
                  r={5}
                  strokeWidth={2}
                  opacity={fade ? 0.35 : 1}
                  style={{ "--st": ringColor(color, shared, !!hit), transformBox: "fill-box", transformOrigin: "center", transform: grow ? "scale(1.15)" : undefined } as CSSProperties}
                  className={cn("fill-surface [stroke:var(--st)] transition-[stroke,opacity,transform] [transition-duration:200ms,260ms,200ms] [transition-timing-function:ease,ease,cubic-bezier(0.32,0.72,0.24,1)] group-focus-visible:[stroke:#5b8def]", animated && "animate-[ui-fade_0.4s_ease_0.3s_backwards]")}
                />
                {!hit && !shared && <circle cx={p.x} cy={p.y} r={4} fill={color} fillOpacity={fade ? 0.04 : 0.12} className="transition-[fill-opacity] duration-[260ms]" />}
              </g>
            );
          })}
        </svg>
        <div className="pointer-events-none absolute inset-0" aria-hidden>
          {stations.map((s) => {
            const p = model.px(s);
            const hit = visited.has(s.id);
            const heading = trains.some((b) => b.started && !b.done && b.current === s.id);
            const owner = model.built.find((b) => b.stationAt.some((st) => st.id === s.id));
            const fade = emphasis !== null && !model.built.some((b) => b.line.id === emphasis && b.stationAt.some((st) => st.id === s.id));
            return (
              <span key={s.id} className={cn("absolute size-0 transition-opacity duration-[260ms]", fade && "opacity-35")} style={{ left: p.x, top: p.y }}>
                <span
                  className={cn(
                    "absolute whitespace-nowrap rounded-[4px] bg-surface px-[3px] text-xs/4 font-medium transition-colors duration-200",
                    TRACKING,
                    heading ? "text-white" : hit ? "text-white/90" : "text-white/50 light:text-black/60",
                  )}
                  style={labelBox(s, { x: 0, y: 0 })}
                >
                  {s.label}
                </span>
              </span>
            );
          })}
        </div>
        {trains.map((b) => {
          if (!b.started || b.done) return null;
          const p = at(b, b.dist);
          return (
            <span
              key={b.line.id}
              aria-hidden
              className={cn("pointer-events-none absolute left-0 top-0 grid size-5 grid-cols-3 place-content-start place-items-start gap-px rounded-[6px] p-[5px] bg-[#2c2c2f] transition-opacity duration-[260ms]", dimmed(b.line.id) && "opacity-30")}
              style={{
                transform: `translate(${p.x - 10}px, ${p.y - 10}px)`,
                backgroundImage: `linear-gradient(color-mix(in srgb, ${b.line.color} 13%, transparent), color-mix(in srgb, ${b.line.color} 13%, transparent))`,
                boxShadow: `0 0 0 0.5px color-mix(in srgb, ${b.line.color} 42%, transparent), 0 1px 3px rgb(0 0 0 / 0.08)`,
                              }}
            >
              {Array.from({ length: 9 }, (_, i) => (
                <i
                  key={i}
                  className="size-[2.5px] animate-[ui-ammc-pixel_1.2s_ease-in-out_infinite_both] rounded-[1px]"
                  style={{ background: b.line.color, animationDelay: `${((i % 3) + Math.floor(i / 3)) * 0.12}s` }}
                />
              ))}
            </span>
          );
        })}
      </div>
    </section>
    </>
  );
}
