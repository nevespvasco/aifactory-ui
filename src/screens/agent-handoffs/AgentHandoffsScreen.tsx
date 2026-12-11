/**
 * Screen: agent handoffs / run (Northwind). Swimlane of agents (steps as cards, orthogonal hand-off connectors,
 * approval gate) that plays through its first steps, and a table of what changed hands between agents.
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/{button,icon-button}, lucide-react.
 */
import { useMemo, type HTMLAttributes, type ReactNode } from "react";
import { Check, ChevronDown, ChevronRight, CircleDot, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { Button } from "@/components/button";
import { IconButton } from "@/components/icon-button";
import { AgentFrame, navSection, type AgentShell } from "../_shared/agent-frame";
import { PixelGlyph } from "../_shared/agent-bits";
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
  from: { name: string; color: string; glyph: string[] };
  to: { name: string; color: string; glyph: string[] };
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
}

const defaultLabels: AgentHandoffsLabels = { stop: "Stop run", more: "More" };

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
}

/** Width of the swimlane drawing (last step at x 1155 + its 16px dot). */
const DESIGN_W = 1175;
const LANE_H = 50.3;
const TOP = 72;
const BOX_W = 93;
const BOX_H = 38;
const cy = (laneIdx: number) => TOP + laneIdx * LANE_H + LANE_H / 2;

/** Rounded orthogonal connector. */
function path(x1: number, y1: number, bx: number, x2: number, y2: number) {
  const r = 6;
  if (Math.abs(y2 - y1) < 1) return `M${x1},${y1} H${x2}`;
  const dy = y2 > y1 ? 1 : -1;
  return `M${x1},${y1} H${bx - r} Q${bx},${y1} ${bx},${y1 + dy * r} V${y2 - dy * r} Q${bx},${y2} ${bx + r},${y2} H${x2}`;
}

/** Agent handoffs screen. */
export function AgentHandoffsScreen({ shell, title, lanes, steps, edges, rows, columns, labels: labelsProp, footer, autoPlay = true, time = 0, onStop, onMore, ...rest }: AgentHandoffsScreenProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const fit = useFitScale<HTMLDivElement>(DESIGN_W);
  const t = useSimClock(autoPlay, time, 1, 99);
  const laneIdx = useMemo(() => Object.fromEntries(lanes.map((l, i) => [l.id, i])), [lanes]);
  const laneById = useMemo(() => Object.fromEntries(lanes.map((l) => [l.id, l])), [lanes]);
  const stepById = useMemo(() => Object.fromEntries(steps.map((s) => [s.id, s])), [steps]);
  const status = (s: HandoffStep): "pending" | "running" | "done" => (t < s.startAt ? "pending" : t < s.startAt + s.duration ? "running" : "done");
  const width = (s: HandoffStep) => (s.kind === "start" || s.kind === "end" ? 16 : s.kind === "gate" ? 20 : BOX_W);
  const appear = (i: number) => t >= 0.25 + i * 0.14;
  const runningLanes = new Set(steps.filter((s) => status(s) === "running").map((s) => s.lane));

  return (
    <AgentFrame {...rest} shell={shell} brand="Northwind" activeId="Runs" nav={[navSection("a", ["Overview", "Agents", "Runs", "Workflows", "Tools"])]} footer={footer} contentClassName="overflow-y-auto">
      <div className="relative">
        <header className="flex h-[4.5rem] items-start justify-between px-5 pt-4">
          <span className="text-[1rem] font-medium text-fg">{title}</span>
          <div className="flex items-center gap-1.5">
            <Button variant="secondary" size="sm" leadingIcon={<CircleDot />} onClick={onStop}>{labels.stop}</Button>
            <IconButton aria-label={labels.more} variant="secondary" size="lg" onClick={onMore}><MoreHorizontal /></IconButton>
          </div>
        </header>
        <div ref={fit.ref} className="relative" style={{ height: lanes.length * LANE_H + 6, ...fit.style }}>
          {lanes.map((l, i) => (
            <div key={l.id} className="absolute inset-x-0 flex items-center border-b border-line/60" style={{ top: i * LANE_H, height: LANE_H }}>
              <div className="flex w-[8.125rem] items-center gap-2.5 pl-5">
                {l.icon ?? <PixelGlyph pattern={runningLanes.has(l.id) ? ["111", "111", "111"] : l.glyph} color={l.color} size={16} />}
                <div className="min-w-0 leading-[1.125rem]">
                  <div className="text-[0.875rem] text-fg">{l.name}</div>
                  <div className="truncate text-[0.75rem] text-muted">{l.role}</div>
                </div>
              </div>
            </div>
          ))}
          <svg className="absolute left-0 top-[-4.5rem] overflow-visible" width="1000" height="600" aria-hidden>
            {edges.map((e) => {
              const a = stepById[e.from];
              const b = stepById[e.to];
              const laneA = a && laneById[a.lane];
              if (!a || !b || !laneA || laneIdx[a.lane] === undefined || laneIdx[b.lane] === undefined) return null;
              const ya = cy(laneIdx[a.lane]!);
              const yb = cy(laneIdx[b.lane]!);
              const done = status(b) !== "pending";
              const col = laneA.color;
              return (
                <path
                  key={`${e.from}-${e.to}`}
                  d={path(a.x + width(a), ya, e.bendX, b.x - 1, yb)}
                  fill="none"
                  stroke={done ? col : "#5a5a60"}
                  strokeOpacity={done ? 0.8 : 0.7}
                  strokeWidth="1.3"
                  strokeDasharray={done ? undefined : "5 4"}
                  style={{ transition: "stroke 300ms" }}
                />
              );
            })}
          </svg>
          {steps.map((s, i) => {
            const st = status(s);
            const lane = laneById[s.lane];
            if (!lane) return null;
            const y = cy(laneIdx[s.lane]!) - TOP;
            const visible = appear(i);
            const common = { left: s.x, top: y, opacity: visible ? 1 : 0, transition: "opacity 250ms" } as const;
            if (s.kind === "start" || s.kind === "end") {
              return <span key={s.id} className={cn("absolute size-4 -translate-y-1/2 rounded-full border", st === "pending" ? "border-line-strong bg-raised" : "border-fg/40 bg-[#3a3a3e]")} style={common} />;
            }
            if (s.kind === "gate") {
              return (
                <div key={s.id} className="absolute" style={{ ...common, top: y }}>
                  <span className="absolute -translate-y-1/2 rotate-45 border border-line-strong bg-[#3a3a3e]" style={{ width: 16, height: 16, left: 2, top: 0 }} />
                  <span className="absolute left-1/2 top-[1.125rem] -translate-x-1/2 whitespace-nowrap rounded-md bg-[#2a2a2d] px-2 py-0.5 text-[0.75rem] text-muted">{s.label}</span>
                </div>
              );
            }
            return (
              <div
                key={s.id}
                className={cn(
                  "absolute flex -translate-y-1/2 items-center gap-1.5 rounded-lg border px-2 text-[0.8125rem] leading-[1.0625rem]",
                  st === "pending" && "border-line bg-[#232325] text-muted",
                  st === "done" && "border-line-strong bg-[#2b2b2e] text-fg",
                  st === "running" && "text-fg",
                )}
                style={{
                  ...common,
                  width: BOX_W,
                  height: BOX_H,
                  ...(st === "running" ? { borderColor: `${lane.color}66`, background: `${lane.color}1f` } : st === "done" ? { background: `color-mix(in srgb, ${lane.color} 12%, #262628)` } : {}),
                }}
              >
                {st === "done" && <Check className="size-3 shrink-0 stroke-[2]" style={{ color: lane.color }} />}
                {st === "running" && <PixelGlyph pattern={["111", "111", "111"]} color={lane.color} size={12} className="shrink-0" />}
                <span className={cn("line-clamp-2", st === "running" && "")}>{s.label}</span>
                {st !== "running" && <span className="absolute -right-[0.1875rem] top-1/2 size-[0.3125rem] -translate-y-1/2 rounded-full border border-line-strong bg-sunken" />}
              </div>
            );
          })}
        </div>
        <div role="table" className="mt-1 px-5">
          <div role="row" className="grid h-[3.25rem] grid-cols-[255px_280px_400px_150px_1fr] items-center text-[0.8125rem] text-[#909096] @max-[72rem]/main:hidden">
            <span role="columnheader">{columns.from}</span>
            <span role="columnheader">{columns.to}</span>
            <span role="columnheader">{columns.what}</span>
            <span role="columnheader">{columns.state}</span>
            <span role="columnheader" className="text-right">{columns.at}</span>
          </div>
          {rows.filter((r) => t >= r.appearAt).map((r) => (
            <div key={r.id} role="row" className="grid h-[2.9375rem] grid-cols-[255px_280px_400px_150px_1fr] items-center border-t border-line/60 text-[0.875rem] text-fg hover:bg-white/[0.02] @max-[72rem]/main:flex @max-[72rem]/main:h-auto @max-[72rem]/main:flex-wrap @max-[72rem]/main:gap-x-5 @max-[72rem]/main:gap-y-1 @max-[72rem]/main:py-2.5">
              <span role="cell" data-label={columns.from} className="flex items-center gap-2 @max-[72rem]/main:before:text-[0.75rem] @max-[72rem]/main:before:text-[#909096] @max-[72rem]/main:before:content-[attr(data-label)]"><PixelGlyph pattern={r.from.glyph} color={r.from.color} size={16} />{r.from.name}</span>
              <span role="cell" data-label={columns.to} className="flex items-center gap-2 @max-[72rem]/main:before:text-[0.75rem] @max-[72rem]/main:before:text-[#909096] @max-[72rem]/main:before:content-[attr(data-label)]"><ChevronRight className="size-3.5 text-[#909096]" /><PixelGlyph pattern={r.to.glyph} color={r.to.color} size={16} />{r.to.name}</span>
              <span role="cell" data-label={columns.what} className="text-muted @max-[72rem]/main:basis-full @max-[72rem]/main:order-last @max-[72rem]/main:before:mr-2 @max-[72rem]/main:before:text-[0.75rem] @max-[72rem]/main:before:text-[#909096] @max-[72rem]/main:before:content-[attr(data-label)]">{r.what}</span>
              <span role="cell" data-label={columns.state} className="@max-[72rem]/main:flex @max-[72rem]/main:items-center @max-[72rem]/main:gap-2 @max-[72rem]/main:before:text-[0.75rem] @max-[72rem]/main:before:text-[#909096] @max-[72rem]/main:before:content-[attr(data-label)]"><span className={cn("rounded-full px-2.5 py-0.5 text-[0.75rem]", r.stateTone === "live" ? "bg-info-bg text-info" : "bg-raised text-muted")}>{r.state}</span></span>
              <span role="cell" data-label={columns.at} className="flex items-center justify-end gap-3 text-muted @max-[72rem]/main:ml-auto @max-[72rem]/main:before:text-[0.75rem] @max-[72rem]/main:before:text-[#909096] @max-[72rem]/main:before:content-[attr(data-label)]">{r.at}<ChevronDown className="size-3.5 text-[#909096]" /></span>
            </div>
          ))}
        </div>
      </div>
    </AgentFrame>
  );
}
