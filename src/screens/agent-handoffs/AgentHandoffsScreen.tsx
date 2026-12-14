/**
 * Screen: agent handoffs / run (Northwind). Swimlane of agents (steps as cards, orthogonal hand-off connectors,
 * approval gate) that plays through its first steps, and a table of what changed hands between agents.
 * Reuses: screens/_shared/{agent-frame,use-sim-clock}, @/components/icon-button, lucide-react.
 */
import { useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, CircleDot, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { IconButton } from "@/components/icon-button";
import { AgentFrame, navSection, type AgentShell } from "../_shared/agent-frame";
import { useSimClock } from "../_shared/use-sim-clock";
import type { ShellProgress, ShellPromo } from "../app-shell/AppShellScreen";

export interface HandoffLane {
  id: string;
  name: string;
  role: string;
  color: string;
  /** 3x3 glyph rows. */
  glyph: string[];
  /** Custom mark replacing the glyph. */
  icon?: ReactNode;
  /** Opacity of the glyph dots, 0 to 1. Default 0.85. */
  glyphOpacity?: number;
}

export interface HandoffStep {
  id: string;
  lane: string;
  kind?: "start" | "task" | "gate" | "end";
  label?: string;
  /** Left edge in native px inside the lanes area. */
  x: number;
  /** Clock seconds when the step becomes active / how long it runs (`Infinity` = keeps running). */
  startAt: number;
  duration: number;
}

export interface HandoffEdge {
  from: string;
  to: string;
  /** x of the vertical segment, native px. */
  bendX: number;
}

export interface HandoffRow {
  id: string;
  from: { name: string; color: string; glyph: string[]; glyphOpacity?: number };
  to: { name: string; color: string; glyph: string[]; glyphOpacity?: number };
  what: string;
  state: string;
  stateTone: "done" | "live";
  at: string;
  /** Clock second when the row appears. */
  appearAt: number;
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentHandoffsLabels {
  /** Stop-run button. */
  stop: string;
  /** Accessible name of the "more" icon button. */
  more: string;
  /** Run state read next to the title. */
  runState: string;
  /** Accessible name of the handoffs table and its panel. */
  handoffs: string;
  /** Accessible name of the handle that resizes the handoffs panel. */
  resize: string;
  /** Prefix of the accessible name of a start step. */
  start: string;
  /** Prefix of the accessible name of an end step. */
  end: string;
  /** Step state: finished. */
  done: string;
  /** Step state: running. */
  running: string;
  /** Step state: waiting for its turn. */
  queued: string;
  /** Accessible name of a lane button: agent, role, number of tasks. */
  lane: (name: string, role: string, tasks: number) => string;
  /** Accessible name of a step: its label, the lane's agent, its state text. */
  step: (label: string, agent: string, state: string) => string;
  /** Accessible name of a handoff row. */
  row: (r: HandoffRow) => string;
}

const defaultLabels: AgentHandoffsLabels = {
  stop: "Stop run",
  more: "More",
  runState: "Running",
  handoffs: "Handoffs",
  resize: "Resize the handoffs",
  start: "Start",
  end: "End",
  done: "Done",
  running: "Running",
  queued: "Queued",
  lane: (name, role, tasks) => `${name}, ${role} – ${tasks} ${tasks === 1 ? "task" : "tasks"}`,
  step: (label, agent, state) => `${label} – ${agent}, ${state}`,
  row: (r) => `${r.from.name} to ${r.to.name}: ${r.what}, ${r.state}, ${r.at}`,
};

export interface AgentHandoffsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  title: string;
  lanes: HandoffLane[];
  steps: HandoffStep[];
  edges: HandoffEdge[];
  rows: HandoffRow[];
  columns: { from: string; to: string; what: string; state: string; at: string };
  /** Translated texts; English by default. */
  labels?: Partial<AgentHandoffsLabels>;
  footer: { promo: ShellPromo; progress: ShellProgress };
  autoPlay?: boolean;
  /** Clock seconds at load. */
  time?: number;
  /** Called when the "Stop run" button is pressed. */
  onStop?: () => void;
  /** Called when the "more" icon button is pressed. */
  onMore?: () => void;
  /** Called with the lane id when a lane's agent button is pressed. */
  onSelectLane?: (id: string) => void;
  /** Called with the step when a step is pressed. */
  onSelectStep?: (step: HandoffStep) => void;
  /** Called with the row when a handoff row is pressed. */
  onSelectRow?: (row: HandoffRow) => void;
}

/** Native px = reference stage px / 0.586. */
const LANE_H = 50.34;
const CARD_W = 95.6;
const CARD_H = 40.1;
const DOT = 17.9;
const GATE = 26.5;
/** Width of the swimlane drawing: 679 stage px. */
const DESIGN_W = 1158.7;
const GRID = "grid-cols-[240.3px_263.7px_384px_135.7px_1fr] gap-x-[17.07px]";
const NARROW = "@max-[72rem]/main";
const focusRing = "outline-none focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60";

/** Rounded orthogonal connector. */
function path(x1: number, y1: number, bx: number, x2: number, y2: number) {
  const r = 4;
  if (Math.abs(y2 - y1) < 1) return `M${x1},${y1} H${x2}`;
  const dy = y2 > y1 ? 1 : -1;
  return `M${x1},${y1} H${bx - r} Q${bx},${y1} ${bx},${y1 + dy * r} V${y2 - dy * r} Q${bx},${y2} ${bx + r},${y2} H${x2}`;
}

/** 3x3 pixel glyph made of boxes. */
function Glyph({ pattern, color, cell = 3.41, gap = 1.28, opacity = 0.85, className }: { pattern: string[]; color: string; cell?: number; gap?: number; opacity?: number; className?: string }) {
  return (
    <span aria-hidden className={cn("grid shrink-0", className)} style={{ opacity, gridTemplateColumns: `repeat(3,${cell}px)`, gridTemplateRows: `repeat(3,${cell}px)`, gap }}>
      {[0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => (pattern[y]?.[x] === "1" ? <i key={`${x}-${y}`} className="block rounded-[0.85px]" style={{ background: color }} /> : <span key={`${x}-${y}`} />)))}
    </span>
  );
}

/** Agent handoffs screen. */
export function AgentHandoffsScreen({ shell, title, lanes, steps, edges, rows, columns, labels: labelsProp, footer, autoPlay = true, time = 0, onStop, onMore, onSelectLane, onSelectStep, onSelectRow, ...rest }: AgentHandoffsScreenProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const fit = useFitScale<HTMLDivElement>(DESIGN_W);
  const t = useSimClock(autoPlay, time, 1, 99);
  const laneIdx = useMemo(() => Object.fromEntries(lanes.map((l, i) => [l.id, i])), [lanes]);
  const laneById = useMemo(() => Object.fromEntries(lanes.map((l) => [l.id, l])), [lanes]);
  const stepById = useMemo(() => Object.fromEntries(steps.map((s) => [s.id, s])), [steps]);
  const status = (s: HandoffStep): "pending" | "running" | "done" => (t < s.startAt ? "pending" : t < s.startAt + s.duration ? "running" : "done");
  const width = (s: HandoffStep) => (s.kind === "start" || s.kind === "end" ? DOT : s.kind === "gate" ? GATE : CARD_W);
  const cy = (laneId: string) => (laneIdx[laneId] ?? 0) * LANE_H + LANE_H / 2;
  const stateText = (s: HandoffStep) => ({ pending: labels.queued, running: labels.running, done: labels.done })[status(s)];
  const taskCount = (id: string) => steps.filter((s) => s.lane === id && s.kind !== "start" && s.kind !== "end").length;

  const [panelH, setPanelH] = useState<number | null>(null);
  const panelRef = useRef<HTMLElement>(null);
  const drag = useRef<{ y: number; h: number } | null>(null);
  const clampH = (h: number) => Math.max(120, Math.min(h, 1200));
  const onResizeDown = (e: PointerEvent<HTMLDivElement>) => {
    drag.current = { y: e.clientY, h: panelRef.current?.offsetHeight ?? 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onResizeMove = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) setPanelH(clampH(drag.current.h + drag.current.y - e.clientY));
  };
  const onResizeKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowUp" && e.key !== "ArrowDown") return;
    e.preventDefault();
    setPanelH(clampH((panelRef.current?.offsetHeight ?? 0) + (e.key === "ArrowUp" ? 24 : -24)));
  };

  return (
    <AgentFrame {...rest} shell={shell} brand="Northwind" activeId="Runs" nav={[navSection("a", ["Overview", "Agents", "Runs", "Workflows", "Tools"])]} footer={footer} contentClassName="overflow-y-auto">
      <div className="relative flex h-full min-h-0 flex-col">
        <header className="flex h-[70px] shrink-0 items-start justify-between px-[29.9px] pt-[21.3px]">
          <div className="relative flex h-[29.9px] items-center">
            <h1 className="text-[15.89px] font-medium leading-[20.5px] text-white">{title}</h1>
            <span role="status" className="sr-only left-0 top-[18.9px]">{labels.runState}</span>
          </div>
          <div className="flex items-center gap-[6.8px]">
            <button type="button" onClick={onStop} className={cn("inline-flex h-[30.7px] items-center gap-[6px] rounded-[5.97px] bg-surface pl-[11.1px] pr-[11.9px] text-[13.77px] font-medium leading-[17px] text-fg ring-card transition-colors hover:bg-white/5 [&_svg]:size-[16.2px] [&_svg]:text-subtle", focusRing)}>
              <CircleDot />
              {labels.stop}
            </button>
            <IconButton aria-label={labels.more} variant="secondary" size="lg" onClick={onMore}><MoreHorizontal /></IconButton>
          </div>
        </header>
        <div className="ml-[27.3px] mr-[41px] shrink-0">
          <div ref={fit.ref} className="relative" style={{ width: DESIGN_W, height: lanes.length * LANE_H, ...fit.style }}>
            {lanes.map((l, i) => (
              <div key={l.id} className={cn("absolute inset-x-0", i > 0 && "border-t-[0.85px] border-white/8")} style={{ top: i * LANE_H, height: LANE_H }}>
                <button type="button" aria-label={labels.lane(l.name, l.role, taskCount(l.id))} onClick={() => onSelectLane?.(l.id)} className={cn("flex h-full w-[112.6px] items-center rounded-[5.97px] pl-[4.3px] text-left [background-image:linear-gradient(to_right,rgb(20_20_22)_88%,transparent)]", focusRing)}>
                  {l.icon ? <span aria-hidden className="flex size-[12.8px] shrink-0 items-center justify-center">{l.icon}</span> : <Glyph pattern={l.glyph} color={l.color} opacity={l.glyphOpacity} />}
                  <span className="ml-[9.4px] block w-[75.1px] min-w-0 tracking-[-0.152px]">
                    <span className="block truncate text-[13.1px] font-medium leading-[16.2px] text-fg">{l.name}</span>{" "}
                    <span className="mt-[1.7px] block truncate text-[12.1px] leading-[14.5px] text-muted">{l.role}</span>
                  </span>
                </button>
              </div>
            ))}
            <svg aria-hidden className="pointer-events-none absolute left-0 top-0 overflow-visible" width={DESIGN_W} height={lanes.length * LANE_H} fill="none">
              {edges.map((e) => {
                const a = stepById[e.from];
                const b = stepById[e.to];
                const laneB = b && laneById[b.lane];
                if (!a || !b || !laneB || laneIdx[a.lane] === undefined) return null;
                const on = status(b) !== "pending";
                return (
                  <path
                    key={`${e.from}-${e.to}`}
                    d={path(a.x + width(a), cy(a.lane), e.bendX, b.x - 8.5, cy(b.lane))}
                    stroke={on ? laneB.color : "white"}
                    strokeOpacity={on ? 0.6 : 0.16}
                    strokeWidth="1.1"
                    strokeDasharray={on ? undefined : "5 4"}
                    className="transition-[stroke,stroke-opacity] duration-300"
                  />
                );
              })}
            </svg>
            <svg aria-hidden className="pointer-events-none absolute left-0 top-0 overflow-visible" width={DESIGN_W} height={lanes.length * LANE_H}>
              {edges.map((e) => {
                const a = stepById[e.from];
                const b = stepById[e.to];
                const laneB = b && laneById[b.lane];
                if (!a || !b || !laneB) return null;
                const on = status(b) !== "pending";
                const col = on ? laneB.color : "rgb(255 255 255 / 0.16)";
                const bx = b.x - 8.5;
                const by = cy(b.lane);
                return (
                  <g key={`${e.from}-${e.to}`} fill={col} fillOpacity={on ? 0.85 : 1}>
                    <path d={`M${bx},${by - 3.4} L${bx + 6.8},${by} L${bx},${by + 3.4}Z`} />
                    <circle cx={a.x + width(a)} cy={cy(a.lane)} r="3.4" fill="#141416" stroke={col} strokeOpacity={on ? 0.85 : 1} strokeWidth="1.1" />
                  </g>
                );
              })}
              {steps.filter((s) => s.kind === "gate" && laneById[s.lane]).map((s) => {
                const x = s.x + GATE / 2;
                const y = cy(s.lane);
                return <path key={s.id} d={`M${x},${y - 11.6} L${x + 11.6},${y} L${x},${y + 11.6} L${x - 11.6},${y}Z`} className="fill-hover" stroke="white" strokeOpacity="0.16" strokeWidth="1.7" strokeLinejoin="round" />;
              })}
            </svg>
            {steps.map((s) => {
              const st = status(s);
              const lane = laneById[s.lane];
              if (!lane) return null;
              const y = cy(s.lane);
              const base = { left: s.x, opacity: t >= 0.25 ? 1 : 0 };
              if (s.kind === "start" || s.kind === "end") {
                const prefix = s.kind === "start" ? labels.start : labels.end;
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`${prefix} – ${s.label ?? title} – ${lane.name}, ${stateText(s)}`}
                    onClick={() => onSelectStep?.(s)}
                    className={cn("absolute rounded-full", focusRing)}
                    style={{ ...base, top: y - DOT / 2, width: DOT, height: DOT }}
                  >
                    <span className={cn("block size-full rounded-full bg-hover", st === "pending" ? "shadow-[inset_0_0_0_5.1px_rgb(255_255_255/0.16)]" : "shadow-[inset_0_0_0_2.56px_rgb(255_255_255/0.32)]")} />
                  </button>
                );
              }
              if (s.kind === "gate") {
                return (
                  <button key={s.id} type="button" aria-label={labels.step(s.label ?? "", lane.name, stateText(s))} onClick={() => onSelectStep?.(s)} className={cn("absolute", focusRing)} style={{ ...base, top: y - GATE / 2, width: GATE, height: GATE }}>
                                        <span className="absolute left-1/2 top-[32.4px] -translate-x-1/2 whitespace-nowrap rounded-[5.1px] bg-hover px-[5.6px] py-[2.56px] text-[11.09px] font-medium leading-[13.7px] tracking-[-0.152px] text-muted ring-card-soft">{s.label}</span>
                  </button>
                );
              }
              const tint = (n: number) => `color-mix(in srgb, ${lane.color} ${n}%, transparent)`;
              return (
                <button
                  key={s.id}
                  type="button"
                  aria-label={labels.step(s.label ?? "", lane.name, stateText(s))}
                  onClick={() => onSelectStep?.(s)}
                  className={cn(
                    "absolute rounded-[7.7px] bg-hover px-[10.24px] text-left text-[12.1px] leading-[14.9px] tracking-[-0.152px]",
                    st === "pending" && "text-muted ring-card-soft",
                    st === "done" && "text-fg-soft ring-card-soft",
                    st === "running" && "text-white",
                    focusRing,
                  )}
                  style={{
                    ...base,
                    top: y - CARD_H / 2,
                    width: CARD_W,
                    height: CARD_H,
                    ...(st === "running" ? { boxShadow: `0 0 0 1.7px ${tint(47)}, 0 3.4px 13.7px -3.4px ${tint(30)}`, backgroundImage: `radial-gradient(90% 130% at 0% 0%, ${tint(30)}, ${tint(12)})` } : st === "done" ? { backgroundImage: `radial-gradient(90% 130% at 0% 0%, ${tint(24)}, ${tint(6)})` } : {}),
                  }}
                >
                  <span className="block">
                    {st === "done" && <Check className="mr-[6px] inline size-[12px] align-middle stroke-[2.2]" style={{ color: lane.color, opacity: 0.85 }} aria-hidden />}
                    {st === "running" && <Glyph pattern={["111", "111", "111"]} color={lane.color} cell={2.56} gap={1.28} className="mr-[5.1px] inline-grid align-middle" />}
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
        <div className="relative mt-[12.8px] flex min-h-0 flex-1 flex-col" style={panelH === null ? undefined : { flex: "none", height: panelH }}>
          <div role="separator" aria-orientation="horizontal" aria-label={labels.resize} aria-valuenow={Math.round(panelH ?? 0)} tabIndex={0} onPointerDown={onResizeDown} onPointerMove={onResizeMove} onPointerUp={() => (drag.current = null)} onKeyDown={onResizeKey} className={cn("absolute -top-[4.3px] z-10 h-[9.4px] w-full cursor-row-resize touch-none", focusRing)} />
          <section ref={panelRef} aria-label={labels.handoffs} className="flex min-h-0 flex-1 flex-col bg-sunken shadow-[inset_0_0.85px_0_0_rgb(255_255_255/0.14)]">
            <div role="table" aria-label={labels.handoffs} className="flex min-h-0 flex-1 flex-col pt-[2.6px]">
              <div role="row" className={cn("mx-[21.3px] grid h-[34.1px] shrink-0 items-center px-[8.5px] text-[12.71px] text-subtle", GRID, `${NARROW}:hidden`)}>
                <span role="columnheader">{columns.from}</span>
                <span role="columnheader">{columns.to}</span>
                <span role="columnheader">{columns.what}</span>
                <span role="columnheader">{columns.state}</span>
                <span role="columnheader" className="text-right">{columns.at}</span>
              </div>
              <div role="rowgroup" className="mx-[14.5px] min-h-0 flex-1 overflow-y-auto px-[6.8px]">
                {rows.filter((r) => t >= r.appearAt).map((r) => (
                  <div key={r.id} role="presentation" className="rounded-[5.97px] shadow-[inset_0_0.85px_0_0_rgb(255_255_255/0.08)]">
                    <div
                      role="row"
                      tabIndex={0}
                      aria-label={labels.row(r)}
                      onClick={() => onSelectRow?.(r)}
                      className={cn("grid h-[46.5px] items-center px-[8.5px] text-[13.77px] text-fg", GRID, focusRing, `${NARROW}:flex ${NARROW}:h-auto ${NARROW}:flex-wrap ${NARROW}:gap-x-5 ${NARROW}:gap-y-1 ${NARROW}:py-2.5`)}
                    >
                      <span role="cell" data-label={columns.from} className={cn("flex items-center gap-[11.1px]", `${NARROW}:before:text-[12.71px] ${NARROW}:before:text-subtle ${NARROW}:before:content-[attr(data-label)]`)}><Glyph pattern={r.from.glyph} color={r.from.color} opacity={r.from.glyphOpacity} className="ml-[1.7px]" />{r.from.name}</span>
                      <span role="cell" data-label={columns.to} className={cn("flex items-center gap-[10.24px]", `${NARROW}:before:text-[12.71px] ${NARROW}:before:text-subtle ${NARROW}:before:content-[attr(data-label)]`)}><ChevronRight aria-hidden className="size-[12.8px] shrink-0 stroke-[1.5] text-subtle" /><Glyph pattern={r.to.glyph} color={r.to.color} opacity={r.to.glyphOpacity} />{r.to.name}</span>
                      <span role="cell" data-label={columns.what} className={cn("text-subtle", `${NARROW}:order-last ${NARROW}:basis-full ${NARROW}:before:mr-2 ${NARROW}:before:text-[12.71px] ${NARROW}:before:content-[attr(data-label)]`)}>{r.what}</span>
                      <span role="cell" data-label={columns.state} className={cn("flex", `${NARROW}:items-center ${NARROW}:gap-2 ${NARROW}:before:text-[12.71px] ${NARROW}:before:text-subtle ${NARROW}:before:content-[attr(data-label)]`)}><span className={cn("rounded-[10.24px] px-[7.68px] py-[2.56px] text-[12.71px] font-medium leading-[16.2px]", r.stateTone === "live" ? "bg-[#4d8dff]/14 text-[#5ea2ff]" : "bg-white/6 text-subtle")}>{r.state}</span></span>
                      <span role="cell" data-label={columns.at} className={cn("flex items-center justify-end gap-[6.8px] text-subtle tabular-nums", `${NARROW}:ml-auto ${NARROW}:before:text-[12.71px] ${NARROW}:before:content-[attr(data-label)]`)}>{r.at}<ChevronDown aria-hidden className="size-[14.5px] shrink-0 stroke-[1.5]" /></span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </div>
      </div>
    </AgentFrame>
  );
}
