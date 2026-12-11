import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { motion, useReducedMotion } from "motion/react";
import { RotateCcw } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/* ------------------------------------------------------------------------------------------------
 * Types
 * ---------------------------------------------------------------------------------------------- */

export interface CriticalPathAgent {
  /** Stable id referenced by spans. */
  id: string;
  /** Display name in the left column. */
  name: string;
  /** Colour of the agent's dot glyph. */
  color: string;
  /** 3x3 dot mask, row by row, e.g. `"000111111"` (1 = dot). */
  pattern: string;
  /** Model mark shown at the right of the agent cell (e.g. a provider logo). */
  model?: ReactNode;
  /** Accessible name of the model mark. */
  modelLabel?: string;
}

/** `agent` = model work, `tool` = tool call, `wait` = idle / hand-off time. */
export type CriticalPathSpanKind = "agent" | "tool" | "wait";

export interface CriticalPathSpan {
  /** Stable id referenced by edges. */
  id: string;
  /** Row (agent) this span belongs to. */
  agentId: string;
  /** Start, in seconds from the beginning of the run. */
  start: number;
  /** End, in seconds from the beginning of the run. */
  end: number;
  /** Visual kind. Defaults to `agent`. */
  kind?: CriticalPathSpanKind;
  /** Text inside the block (truncated with an ellipsis when it does not fit). */
  label?: string;
  /** Icon shown at the start of the block (tool logos, etc.). */
  icon?: ReactNode;
  /** Draw an output port (small ring) at the end of the block. */
  port?: boolean;
  /** Let the user drag the end of this span to change its duration. */
  resizable?: boolean;
}

export interface CriticalPathEdge {
  /** Upstream span id. */
  from: string;
  /** Downstream span id. The downstream span cannot start before `from` ends (plus its original lag). */
  to: string;
  /** `flow` draws a connector; `seq` is a same-row continuation without a connector. Defaults to `flow`. */
  type?: "flow" | "seq";
  /** `drop` lands on the top of the target; `elbow` turns and enters the target from the left. Defaults to `drop`. */
  route?: "drop" | "elbow";
  /** Time (s) of the vertical lane the connector runs along. Defaults to the target's start + 3s. */
  lane?: number;
  /** Leave from the source's output port instead of its bottom edge. */
  fromPort?: boolean;
}

/** Every piece of UI text the chart builds itself (the reset button and agent column have their own props). */
export interface CriticalPathLabels {
  /** Computed subtitle; `busy` and `total` are already formatted durations (e.g. `1m 52s`). */
  subtitle: (spans: number, busy: string, total: string) => string;
  /** Accessible name of a span's resize handle; `name` is the span label or id. */
  endOf: (name: string) => string;
  /** Value text of a resize handle; `duration` is already formatted. */
  duration: (duration: string) => string;
  /** Tooltip of a span block; `duration` is already formatted. */
  spanTitle: (label: string, duration: string) => string;
}

export interface CriticalPathProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children" | "onAnimationStart" | "onDrag" | "onDragStart" | "onDragEnd"> {
  /** Run title shown in the header. */
  title: string;
  /** Rows, top to bottom. */
  agents: CriticalPathAgent[];
  /** Timed blocks. */
  spans: CriticalPathSpan[];
  /** Dependencies between spans. Drives scheduling and the computed critical path. */
  edges: CriticalPathEdge[];
  /** Overrides the computed subtitle (`Critical path · 8 spans · 1m 52s of 2m 06s`). */
  subtitle?: ReactNode;
  /** Header of the agent column. */
  agentColumnLabel?: string;
  /** Hint below the chart. */
  hint?: ReactNode;
  /** Label of the reset button. */
  resetLabel?: string;
  /** Seconds covered by the time axis. Defaults to 1.22x the initial run length. */
  scaleMax?: number;
  /** Seconds between axis ticks. */
  tickEvery?: number;
  /** Play the left-to-right reveal on mount. */
  autoPlay?: boolean;
  /** Called while a resizable span is dragged, with its new end (s). */
  onSpanChange?: (spanId: string, end: number) => void;
  /** Called when Reset is pressed. */
  onReset?: () => void;
  /** Dragged durations in seconds by span id (controlled). Missing spans keep their original duration. */
  durations?: Record<string, number>;
  /** Initial dragged durations when uncontrolled. */
  defaultDurations?: Record<string, number>;
  /** Called with the next durations when a span is resized or the chart is reset. */
  onDurationsChange?: (durations: Record<string, number>) => void;
  /** Override any UI text. */
  labels?: Partial<CriticalPathLabels>;
}

/* ------------------------------------------------------------------------------------------------
 * Layout constants (CSS px, measured from the reference recording)
 * ---------------------------------------------------------------------------------------------- */

const CARD_W = 756;
const AGENT_COL = 180.5;
const CHART_W = CARD_W - AGENT_COL;
const ROW_H = 36;
const BAR_H = 22;
const PORT_R = 3.5;
const CORNER = 5;
const MIN_DURATION = 2;

/* ------------------------------------------------------------------------------------------------
 * Scheduling + critical path
 * ---------------------------------------------------------------------------------------------- */

interface Scheduled extends CriticalPathSpan {
  row: number;
}

function formatDuration(seconds: number, pad = true) {
  const s = Math.round(seconds);
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (m === 0) return `${r}s`;
  if (!pad && r === 0) return `${m}m`;
  return `${m}m ${pad ? String(r).padStart(2, "0") : r}s`;
}

function schedule(
  spans: CriticalPathSpan[],
  edges: CriticalPathEdge[],
  agents: CriticalPathAgent[],
  durations: Record<string, number>,
) {
  const byId = new Map(spans.map((s) => [s.id, s]));
  const deps = new Map<string, string[]>();
  for (const e of edges) {
    if (!byId.has(e.from) || !byId.has(e.to)) continue;
    deps.set(e.to, [...(deps.get(e.to) ?? []), e.from]);
  }
  const rowOf = new Map(agents.map((a, i) => [a.id, i]));

  const out = new Map<string, Scheduled>();
  const visiting = new Set<string>();
  const place = (id: string): Scheduled => {
    const done = out.get(id);
    if (done) return done;
    const s = byId.get(id)!;
    const ds = visiting.has(id) ? [] : (deps.get(id) ?? []);
    visiting.add(id);
    let start = s.start;
    if (ds.length) {
      const baseMax = Math.max(...ds.map((d) => byId.get(d)!.end));
      const nowMax = Math.max(...ds.map((d) => place(d).end));
      start = s.start + (nowMax - baseMax);
    }
    const dur = durations[id] ?? s.end - s.start;
    const placed: Scheduled = { ...s, start, end: start + dur, row: rowOf.get(s.agentId) ?? 0 };
    out.set(id, placed);
    return placed;
  };
  spans.forEach((s) => place(s.id));

  // Critical path: walk binding predecessors back from the latest span that receives a hand-off.
  const flowTargets = new Set(edges.filter((e) => (e.type ?? "flow") === "flow").map((e) => e.to));
  let sink: Scheduled | undefined;
  for (const s of out.values()) if (flowTargets.has(s.id) && (!sink || s.end > sink.end)) sink = s;
  const critical = new Set<string>();
  const criticalEdges = new Set<string>();
  for (let cur = sink; cur && !critical.has(cur.id); ) {
    critical.add(cur.id);
    const ds = deps.get(cur.id) ?? [];
    if (!ds.length) break;
    const prev = ds.map((d) => out.get(d)!).reduce((a, b) => (b.end > a.end ? b : a));
    criticalEdges.add(`${prev.id}->${cur.id}`);
    cur = prev;
  }

  // Busy time on the critical path = union of its spans' intervals.
  const intervals = [...critical].map((id) => out.get(id)!).sort((a, b) => a.start - b.start);
  let busy = 0;
  let cursor = -Infinity;
  for (const s of intervals) {
    const from = Math.max(s.start, cursor);
    if (s.end > from) busy += s.end - from;
    cursor = Math.max(cursor, s.end);
  }
  const total = Math.max(0, ...[...out.values()].map((s) => s.end));
  return { placed: out, critical, criticalEdges, busy, total };
}

/* ------------------------------------------------------------------------------------------------
 * Pieces
 * ---------------------------------------------------------------------------------------------- */

function AgentDots({ color, pattern }: { color: string; pattern: string }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="shrink-0">
      {pattern
        .slice(0, 9)
        .split("")
        .map((bit, i) =>
          bit === "1" ? (
            <rect key={i} x={(i % 3) * 4.5} y={Math.floor(i / 3) * 4.5} width="3" height="3" rx="0.8" fill={color} />
          ) : null,
        )}
    </svg>
  );
}

const barStyles: Record<CriticalPathSpanKind, { base: string; critical: string }> = {
  agent: {
    base: "bg-[#242430] border-[#383646] text-[#8a86b2]",
    critical: "bg-[#2b2d43] border-[#524f7b] text-[#c4c1f0]",
  },
  tool: {
    base: "bg-[#1e272d] border-[#2c373f] text-[#6f9cab] [&_.cp-icon]:text-[#c8ccd0]",
    critical: "bg-[#1c3240] border-[#2f5a6b] text-[#8fd0f0] [&_.cp-icon]:text-[#4ea2f0]",
  },
  wait: {
    base: "bg-[#25252b] border-[#323238] text-muted",
    critical: "bg-[#25252b] border-[#323238] text-muted",
  },
};

const defaultLabels: CriticalPathLabels = {
  subtitle: (spans, busy, total) => `Critical path · ${spans} spans · ${busy} of ${total}`,
  endOf: (name) => `End of ${name}`,
  duration: (d) => `Duration ${d}`,
  spanTitle: (label, d) => `${label} · ${d}`,
};

const NO_DURATIONS: Record<string, number> = {};

/* ------------------------------------------------------------------------------------------------
 * Component
 * ---------------------------------------------------------------------------------------------- */

/**
 * Gantt-style agent timeline that computes and highlights the critical path through a multi-agent run.
 * Spans are scheduled from their dependencies, so dragging the end of a resizable span reflows
 * everything downstream and the critical path (solid connectors) is recomputed live.
 */
export function CriticalPath({
  title,
  agents,
  spans,
  edges,
  subtitle,
  agentColumnLabel = "Agent",
  hint,
  resetLabel = "Reset",
  scaleMax,
  tickEvery = 30,
  autoPlay = true,
  onSpanChange,
  onReset,
  durations: durationsProp,
  defaultDurations = NO_DURATIONS,
  onDurationsChange,
  labels: labelOverrides,
  className,
  ...rest
}: CriticalPathProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const animate = autoPlay && !reduce;
  const [durations, setDurations] = useControllableState<Record<string, number>>({
    value: durationsProp,
    defaultValue: defaultDurations,
    onChange: onDurationsChange,
  });
  const [introDone, setIntroDone] = useState(!animate);
  useEffect(() => {
    if (introDone) return;
    const t = setTimeout(() => setIntroDone(true), 1600);
    return () => clearTimeout(t);
  }, [introDone]);

  const baseTotal = useMemo(() => Math.max(0, ...spans.map((s) => s.end)), [spans]);
  const domain = scaleMax ?? baseTotal * 1.22;
  const pps = CHART_W / (domain || 1);
  const x = useCallback((t: number) => t * pps, [pps]);

  const { placed, critical, criticalEdges, busy, total } = useMemo(
    () => schedule(spans, edges, agents, durations),
    [spans, edges, agents, durations],
  );

  // Reveal timing: a sweep across the run's time axis.
  const delayOf = (t: number) => 0.22 + (t / (baseTotal || 1)) * 0.78;
  const baseStart = useMemo(() => new Map(spans.map((s) => [s.id, s.start])), [spans]);
  const revealAt = (id: string) => delayOf(baseStart.get(id) ?? 0);
  const BAR_DUR = 0.32;

  const ticks: number[] = [];
  for (let t = 0; t <= total + 0.001 && t < domain; t += tickEvery) ticks.push(t);

  const rowY = (row: number) => row * ROW_H + ROW_H / 2;
  const rowsH = agents.length * ROW_H;

  const setEnd = (span: Scheduled, end: number) => {
    const dur = Math.max(MIN_DURATION, Math.min(end - span.start, (domain - span.start)));
    setDurations((d) => ({ ...d, [span.id]: dur }));
    onSpanChange?.(span.id, span.start + dur);
  };

  /* ---- drag ---- */
  const drag = useRef<{ id: string; x0: number; end0: number } | null>(null);
  const onHandleDown = (e: ReactPointerEvent<HTMLDivElement>, s: Scheduled) => {
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: s.id, x0: e.clientX, end0: s.end };
  };
  const onHandleMove = (e: ReactPointerEvent<HTMLDivElement>, s: Scheduled) => {
    if (!drag.current || drag.current.id !== s.id) return;
    setEnd(s, drag.current.end0 + (e.clientX - drag.current.x0) / pps);
  };
  const onHandleUp = () => {
    drag.current = null;
  };
  const onHandleKey = (e: KeyboardEvent<HTMLDivElement>, s: Scheduled) => {
    const step = e.shiftKey ? 5 : 1;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") setEnd(s, s.end - step);
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") setEnd(s, s.end + step);
    else if (e.key === "Home") setEnd(s, s.start + MIN_DURATION);
    else return;
    e.preventDefault();
  };

  /* ---- connectors ---- */
  const connectors = edges.flatMap((e) => {
    const a = placed.get(e.from);
    const b = placed.get(e.to);
    if (!a || !b) return [];
    const key = `${e.from}->${e.to}`;
    const isCritical = criticalEdges.has(key);
    const delay = Math.max(revealAt(a.id), revealAt(b.id)) + BAR_DUR * 0.6;
    if ((e.type ?? "flow") === "seq") {
      if (a.port || x(b.start) - x(a.end) < 3) return [];
      const tx = x(b.start) - 0.5;
      const ty = rowY(b.row);
      return [{ key, isCritical, delay, d: "", arrow: `M${tx - 3.5} ${ty - 2.6}L${tx} ${ty}L${tx - 3.5} ${ty + 2.6}Z` }];
    }
    const route = e.route ?? "drop";
    const lx = x(e.lane ?? b.start + 3);
    const sy = rowY(a.row);
    const sx = x(a.end) + PORT_R;
    const ty = rowY(b.row);
    let d = "";
    if (e.fromPort) {
      const r = Math.min(CORNER, Math.abs(lx - sx));
      d = `M${sx} ${sy}H${lx - r}Q${lx} ${sy} ${lx} ${sy + r}`;
    } else {
      d = `M${lx} ${sy + BAR_H / 2}`;
    }
    let arrow: string;
    if (route === "drop") {
      const end = ty - BAR_H / 2 - 0.5;
      d += `V${end - 3}`;
      arrow = `M${lx - 3} ${end - 4.5}L${lx} ${end}L${lx + 3} ${end - 4.5}Z`;
    } else {
      const tx = x(b.start) - 0.5;
      const r = CORNER;
      d += `V${ty - r}Q${lx} ${ty} ${lx + r} ${ty}H${tx - 3}`;
      arrow = `M${tx - 4.5} ${ty - 3}L${tx} ${ty}L${tx - 4.5} ${ty + 3}Z`;
    }
    return [{ key, isCritical, delay, d, arrow }];
  });

  const placedList = spans.map((s) => placed.get(s.id)!);
  const resolvedSubtitle = subtitle ?? t.subtitle(critical.size, formatDuration(busy), formatDuration(total));

  const reset = () => {
    if (Object.keys(durations).length) setDurations({});
    onReset?.();
  };

  return (
    <motion.section
      {...rest}
      aria-label={title}
      initial={animate ? { opacity: 0 } : false}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className={cn(
        "relative w-[47.25rem] max-w-full overflow-hidden rounded-xl border border-white/[0.09] bg-surface text-fg",
        className,
      )}
    >
      {/* Header */}
      <header className="flex h-[3.78125rem] items-start justify-between border-b border-white/[0.06] pl-4 pr-3 pt-[0.78125rem]">
        <div className="min-w-0">
          <h3 className="text-[0.8125rem] leading-[1.125rem] font-medium text-fg">{title}</h3>
          <p className="text-[0.75rem] leading-4 text-muted" aria-live="polite">
            {resolvedSubtitle}
          </p>
        </div>
        <button
          type="button"
          onClick={reset}
          className="mt-[0.1875rem] inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.8125rem] text-muted transition-colors duration-150 ease-out-quint hover:bg-raised hover:text-fg [&_svg]:size-3"
        >
          <RotateCcw strokeWidth={1.75} aria-hidden />
          {resetLabel}
        </button>
      </header>

      {/* Column header */}
      <div className="relative flex h-[1.78125rem] border-b border-white/[0.06]">
        <div
          className="flex shrink-0 items-center border-r border-white/[0.11] pl-4 text-[0.625rem] font-medium tracking-[0.07em] text-subtle uppercase"
          style={{ width: AGENT_COL }}
        >
          {agentColumnLabel}
        </div>
        <div className="relative flex-1" aria-hidden>
          {ticks.map((t) => (
            <span
              key={t}
              className="absolute top-0 flex h-full items-center pl-[0.3125rem] text-[0.8125rem] text-muted"
              style={{ left: x(t) }}
            >
              <span className="absolute top-0 bottom-0 left-0 w-px bg-white/[0.04]" />
              {formatDuration(t, false)}
            </span>
          ))}
        </div>
      </div>

      {/* Rows */}
      <div className="relative" style={{ height: rowsH + 6 }}>
        {agents.map((a, i) => (
          <div
            key={a.id}
            className="absolute right-0 left-0 flex border-b border-white/[0.06]"
            style={{ top: i * ROW_H, height: ROW_H }}
          >
            <div
              className="relative flex shrink-0 items-center gap-2.5 border-r border-white/[0.11] pr-[2.5625rem] pl-[1.15625rem]"
              style={{ width: AGENT_COL }}
            >
              <AgentDots color={a.color} pattern={a.pattern} />
              <span className="min-w-0 truncate text-[0.8125rem] text-fg">{a.name}</span>
              {a.model && (
                <span
                  className="absolute top-1/2 right-[1.3125rem] flex size-4 -translate-y-1/2 items-center justify-center text-fg-soft [&_svg]:size-4"
                  role={a.modelLabel ? "img" : undefined}
                  aria-label={a.modelLabel}
                  aria-hidden={a.modelLabel ? undefined : true}
                >
                  {a.model}
                </span>
              )}
            </div>
          </div>
        ))}

        {/* Chart plane */}
        <div className="absolute top-0 bottom-0" style={{ left: AGENT_COL, width: CHART_W }}>
          {ticks.map((t) => (
            <span
              key={t}
              aria-hidden
              className="absolute top-0 bottom-0 w-px bg-white/[0.04]"
              style={{ left: x(t) }}
            />
          ))}

          {/* Connectors (under the blocks) */}
          <svg
            className="pointer-events-none absolute inset-0 overflow-visible"
            width={CHART_W}
            height={rowsH}
            aria-hidden
          >
            {connectors.map((c) => (
              <motion.g
                key={c.key}
                initial={animate ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ delay: animate ? c.delay : 0, duration: 0.25 }}
              >
                {c.d && (
                  <motion.path
                    key={c.isCritical ? "solid" : "dashed"}
                    d={c.d}
                    fill="none"
                    stroke={c.isCritical ? "#b4b4b9" : "#636368"}
                    strokeWidth={c.isCritical ? 1.6 : 1.3}
                    strokeDasharray={c.isCritical ? undefined : "4 3"}
                    strokeLinecap={c.isCritical ? "round" : "butt"}
                    strokeLinejoin="round"
                    initial={animate && c.isCritical ? { pathLength: 0 } : false}
                    animate={c.isCritical ? { pathLength: 1 } : undefined}
                    transition={{ delay: introDone ? 0 : c.delay, duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  />
                )}
                <path d={c.arrow} fill={c.isCritical ? "#b4b4b9" : "#636368"} />
              </motion.g>
            ))}
          </svg>

          {/* Blocks */}
          {placedList.map((s) => {
            const kind = s.kind ?? "agent";
            const isCritical = critical.has(s.id) && kind !== "wait";
            const left = x(s.start);
            const width = Math.max(4, x(s.end) - left);
            const delay = revealAt(s.id);
            return (
              <motion.div
                key={s.id}
                title={s.label ? t.spanTitle(s.label, formatDuration(s.end - s.start)) : undefined}
                initial={animate ? { clipPath: "inset(0px 100% 0px 0px)" } : false}
                animate={{ clipPath: "inset(0px 0% 0px 0px)" }}
                transition={{ delay: animate ? delay : 0, duration: BAR_DUR, ease: [0.22, 1, 0.36, 1] }}
                className={cn(
                  "absolute flex items-center gap-[0.3125rem] overflow-hidden rounded-[0.25rem] border px-[0.3125rem] text-[0.75rem] leading-none whitespace-nowrap transition-[filter] duration-150 hover:brightness-125",
                  s.icon && !s.label && "justify-center px-0",
                  isCritical ? barStyles[kind].critical : barStyles[kind].base,
                )}
                style={{ left, width, top: rowY(s.row) - BAR_H / 2, height: BAR_H }}
              >
                {s.icon && (
                  <span className="cp-icon flex size-3 shrink-0 items-center justify-center [&_svg]:size-full">
                    {s.icon}
                  </span>
                )}
                {s.label && <span className="min-w-0 truncate">{s.label}</span>}
              </motion.div>
            );
          })}

          {/* Ports */}
          <svg
            className="pointer-events-none absolute inset-0 overflow-visible"
            width={CHART_W}
            height={rowsH}
            aria-hidden
          >
            {placedList
              .filter((s) => s.port)
              .map((s) => {
                const hot = critical.has(s.id);
                return (
                  <motion.circle
                    key={s.id}
                    cx={x(s.end)}
                    cy={rowY(s.row)}
                    r={PORT_R}
                    fill="#1b1b1d"
                    stroke={hot ? "#c9c9ce" : "#7a7a80"}
                    strokeWidth={1.4}
                    initial={animate ? { opacity: 0, scale: 0.4 } : false}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: animate ? revealAt(s.id) + BAR_DUR * 0.7 : 0, duration: 0.2 }}
                    style={{ transformOrigin: `${x(s.end)}px ${rowY(s.row)}px` }}
                  />
                );
              })}
            {/* End-of-run marker */}
            <g>
              <line x1={x(total)} x2={x(total)} y1={-3.5} y2={rowsH + 6} stroke="#9a9a9e" strokeWidth={1.1} />
              <circle cx={x(total)} cy={-3.5} r={2} fill="#9a9a9e" />
            </g>
          </svg>

          {/* Resize handles */}
          {placedList
            .filter((s) => s.resizable)
            .map((s) => (
              <div
                key={s.id}
                role="slider"
                tabIndex={0}
                aria-label={t.endOf(s.label ?? s.id)}
                aria-valuemin={Math.round(s.start + MIN_DURATION)}
                aria-valuemax={Math.round(domain)}
                aria-valuenow={Math.round(s.end)}
                aria-valuetext={t.duration(formatDuration(s.end - s.start))}
                onPointerDown={(e) => onHandleDown(e, s)}
                onPointerMove={(e) => onHandleMove(e, s)}
                onPointerUp={onHandleUp}
                onPointerCancel={onHandleUp}
                onKeyDown={(e) => onHandleKey(e, s)}
                className="group absolute z-10 flex cursor-ew-resize touch-none items-center justify-center rounded-[0.1875rem] outline-none focus-visible:ring-2 focus-visible:ring-accent"
                style={{ left: x(s.end) - 6, width: 12, top: rowY(s.row) - BAR_H / 2 - 2, height: BAR_H + 4 }}
              >
                <span className="h-3 w-[0.1875rem] rounded-full bg-white/0 transition-colors duration-150 group-hover:bg-white/50 group-focus-visible:bg-white/60" />
              </div>
            ))}
        </div>
      </div>

      {/* Footer */}
      {hint && (
        <div className="flex h-6 items-center text-[0.75rem] text-subtle" style={{ paddingLeft: AGENT_COL }}>
          {hint}
        </div>
      )}
    </motion.section>
  );
}
