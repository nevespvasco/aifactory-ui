import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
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
  /** Colour of the agent's dot glyph (any CSS colour, alpha included). */
  color: string;
  /** Dot colour in the light theme. Defaults to `color`. */
  lightColor?: string;
  /** 3x3 dot mask, row by row, e.g. `"000111111"` (1 = dot). */
  pattern: string;
  /** Model mark shown at the right of the agent cell (e.g. a provider logo). */
  model?: ReactNode;
  /** Model name shown next to the model mark in a span's detail card (e.g. `Sonnet 5`). */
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
  /** Name in the detail card, the block's accessible name and the After / Unblocks lists. Defaults to `label`, then `id`. */
  name?: string;
  /** Line under the agent row of the detail card (files touched, tool arguments, ...). */
  detail?: ReactNode;
  /** Icon shown at the start of the block (tool logos, etc.). */
  icon?: ReactNode;
  /** Draw an output port (small ring) at the end of the block. */
  port?: boolean;
  /** Let the user drag the end of this span (or press the arrow keys on it) to change its duration. */
  resizable?: boolean;
}

export interface CriticalPathEdge {
  /** Upstream span id. */
  from: string;
  /** Downstream span id. The downstream span cannot start before `from` ends (plus its original lag). */
  to: string;
  /**
   * `flow` draws a connector; `seq` is a same-row continuation without a connector; `order` only keeps the agent's
   * order on its row (it schedules and bounds slack, but is not listed in the detail card nor highlighted).
   * Defaults to `flow`.
   */
  type?: "flow" | "seq" | "order";
  /** `drop` lands on the top of the target; `elbow` turns and enters the target from the left. Defaults to `drop`. */
  route?: "drop" | "elbow";
  /** Time (s) of the vertical lane an `elbow` connector runs along. `drop` lanes sit just inside the target's start. */
  lane?: number;
  /** Leave from the source's output port instead of its bottom edge. */
  fromPort?: boolean;
}

/** Every piece of UI text the chart builds itself (the reset button and agent column have their own props). */
export interface CriticalPathLabels {
  /** Whole subtitle in one string; when set it replaces `criticalPath` + `subtitleStats`. */
  subtitle?: (spans: number, busy: string, total: string) => string;
  /** Lead of the subtitle (`Critical path`). */
  criticalPath: string;
  /** Rest of the subtitle; `busy` and `total` are already formatted durations (e.g. `1m 52s`). */
  subtitleStats: (spans: number, busy: string, total: string) => string;
  /** Accessible name of the chart group. */
  timeline: (title: string) => string;
  /** Tooltip of a span's resize handle; `name` is the span name. */
  endOf: (name: string) => string;
  /** Value text announced while a span is resized with the keyboard; `duration` is already formatted. */
  duration: (duration: string) => string;
  /**
   * Accessible name of a span block (it opens the detail card). `duration` is formatted, `agent` is the row's name and
   * `status` is `slackShort(...)` or `onCriticalPath`.
   */
  spanTitle: (label: string, duration: string, agent?: string, status?: string) => string;
  /** Slack in a block's accessible name (`4.4 s slack`). */
  slackShort: (time: string) => string;
  /** Status in a block's accessible name for a span on the critical path. */
  onCriticalPath: string;
  /** Kind shown at the top right of the detail card. */
  kind: Record<CriticalPathSpanKind, string>;
  /** Row titles of the detail card. */
  durationRow: string;
  slackRow: string;
  afterRow: string;
  unblocksRow: string;
  /** Slack sentence; `time` is already formatted (e.g. `1.6 s`). Only called when there is slack. */
  slack: (time: string) => string;
  /** Slack sentence for a span on the critical path. */
  noSlack: string;
  /** Text of an empty After / Unblocks row. Empty rows are left out of the card, so this is no longer shown. */
  none: string;
}

export interface CriticalPathProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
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
  /** Id of the span whose detail card is open, `null` for none (controlled). */
  selectedSpan?: string | null;
  /** Initially open span when uncontrolled. */
  defaultSelectedSpan?: string | null;
  /** Called with the span id when a card opens, `null` when it closes. */
  onSelectedSpanChange?: (spanId: string | null) => void;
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
 * Layout constants (CSS px, measured from the reference)
 * ---------------------------------------------------------------------------------------------- */

const CARD_W = 756;
const AGENT_COL = 180;
const CHART_W = 558;
const HEAD_H = 28;
const ROW_H = 36;
const BAR_H = 22;
const BAR_TOP = 7;
const HINT_H = 36;
const CORNER = 5;
const ARROW_W = 4;
const ARROW_L = 5;
const MIN_DURATION = 2;
const POP_W = 264;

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

function formatSeconds(seconds: number) {
  if (seconds >= 59.95) return formatDuration(seconds);
  return `${(Math.round(seconds * 10) / 10).toFixed(1).replace(/\.0$/, "")} s`;
}

function schedule(
  spans: CriticalPathSpan[],
  edges: CriticalPathEdge[],
  agents: CriticalPathAgent[],
  durations: Record<string, number>,
) {
  const byId = new Map(spans.map((s) => [s.id, s]));
  const valid = edges.filter((e) => byId.has(e.from) && byId.has(e.to));
  const deps = new Map<string, string[]>();
  for (const e of valid) deps.set(e.to, [...(deps.get(e.to) ?? []), e.from]);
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

  // Critical path: walk the binding predecessor back from the span that ends last.
  let sink: Scheduled | undefined;
  for (const s of out.values()) if (!sink || s.end > sink.end) sink = s;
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

  // Slack: how far a span's end can slip before it pushes the run's end. Latest finish is computed
  // backwards from successors, keeping each successor's fixed lag after its last dependency.
  const succs = new Map<string, string[]>();
  for (const e of valid) succs.set(e.from, [...(succs.get(e.from) ?? []), e.to]);
  const latest = new Map<string, number>();
  const latestFinish = (id: string, guard = new Set<string>()): number => {
    const known = latest.get(id);
    if (known !== undefined) return known;
    const next = guard.has(id) ? [] : (succs.get(id) ?? []);
    guard.add(id);
    let lf = total;
    for (const n of next) {
      const d = out.get(n)!;
      const lag = d.start - Math.max(...(deps.get(n) ?? []).map((x) => out.get(x)!.end));
      lf = Math.min(lf, latestFinish(n, guard) - (d.end - d.start) - lag);
    }
    guard.delete(id);
    latest.set(id, lf);
    return lf;
  };
  const slack = new Map<string, number>();
  for (const s of out.values()) slack.set(s.id, Math.max(0, latestFinish(s.id) - s.end));

  // What the detail card lists: hand-offs and same-row continuations, not plain row order.
  const listed = valid.filter((e) => e.type !== "order");
  const after = new Map<string, string[]>();
  for (const e of listed) after.set(e.to, [...(after.get(e.to) ?? []), e.from]);
  const order = new Map(spans.map((s, i) => [s.id, i]));
  const unblocks = new Map<string, string[]>();
  for (const e of listed) unblocks.set(e.from, [...(unblocks.get(e.from) ?? []), e.to]);
  for (const list of unblocks.values()) list.sort((a, b) => order.get(a)! - order.get(b)!);
  return { placed: out, critical, criticalEdges, busy, total, slack, after, unblocks };
}

/* ------------------------------------------------------------------------------------------------
 * Pieces
 * ---------------------------------------------------------------------------------------------- */

function AgentDots({ color, lightColor, pattern }: { color: string; lightColor?: string; pattern: string }) {
  return (
    <span
      aria-hidden
      className="relative size-4 shrink-0"
      style={{ "--dot": color, "--dot-light": lightColor ?? color } as CSSProperties}
    >
      {pattern
        .slice(0, 9)
        .split("")
        .map((bit, i) =>
          bit === "1" ? (
            <i
              key={i}
              className="absolute size-[3px] rounded-[1px] bg-(--dot) light:bg-(--dot-light)"
              style={{ left: 2 + (i % 3) * 4.5, top: 2 + Math.floor(i / 3) * 4.5 }}
            />
          ) : null,
        )}
    </span>
  );
}

const tint: Record<CriticalPathSpanKind, { fill: string; thin: string; thick: string; text: string }> = {
  agent: {
    fill: "bg-[#8484ff]/16 light:bg-[#5b5bd6]/10",
    thin: "[box-shadow:inset_0_0_0_0.5px_rgb(132_132_255/0.4)] light:[box-shadow:inset_0_0_0_0.5px_rgb(91_91_214/0.3)]",
    thick: "[box-shadow:inset_0_0_0_1px_rgb(132_132_255/0.4)] light:[box-shadow:inset_0_0_0_1px_rgb(91_91_214/0.3)]",
    text: "text-[#b9b9ff] light:text-[#4a4ac4]",
  },
  tool: {
    fill: "bg-[#28aae1]/14 light:bg-[#007bac]/[0.086]",
    thin: "[box-shadow:inset_0_0_0_0.5px_rgb(40_170_225/0.38)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_123_172/0.28)]",
    thick: "[box-shadow:inset_0_0_0_1px_rgb(40_170_225/0.38)] light:[box-shadow:inset_0_0_0_1px_rgb(0_123_172/0.28)]",
    text: "text-[#74c8ee] light:text-[#006a94]",
  },
  wait: {
    fill: "bg-white/6",
    thin: "[box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.14)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.14)]",
    thick: "[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.14)] light:[box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.14)]",
    text: "text-white/62",
  },
};

const defaultLabels: CriticalPathLabels = {
  criticalPath: "Critical path",
  subtitleStats: (spans, busy, total) => `· ${spans} spans · ${busy} of ${total}`,
  timeline: (title) => `${title} – timeline`,
  endOf: (name) => `End of ${name}`,
  duration: (d) => `Duration ${d}`,
  spanTitle: (label, d, agent, status) => [label, agent, d, status].filter(Boolean).join(", "),
  slackShort: (time) => `${time} slack`,
  onCriticalPath: "on the critical path",
  kind: { agent: "LLM call", tool: "Tool call", wait: "Wait" },
  durationRow: "Duration",
  slackRow: "Slack",
  afterRow: "After",
  unblocksRow: "Unblocks",
  slack: (time) => `Could take ${time} longer without delaying the run`,
  noSlack: "None – it is on the critical path",
  none: "Nothing",
};

const NO_DURATIONS: Record<string, number> = {};

const KEYFRAMES = "@keyframes ui-critical-path-grow{from{clip-path:inset(0 100% 0 0 round 4px)}to{clip-path:inset(0 0 0 0 round 4px)}}";

/* ------------------------------------------------------------------------------------------------
 * Component
 * ---------------------------------------------------------------------------------------------- */

/**
 * Gantt-style agent timeline that computes and highlights the critical path through a multi-agent run.
 * Spans are scheduled from their dependencies, so dragging the end of a resizable span reflows
 * everything downstream and the critical path (solid connectors) is recomputed live. Clicking a span
 * opens its detail card and dims everything it does not touch.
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
  selectedSpan: selectedProp,
  defaultSelectedSpan = null,
  onSelectedSpanChange,
  durations: durationsProp,
  defaultDurations = NO_DURATIONS,
  onDurationsChange,
  labels: labelOverrides,
  className,
  ...rest
}: CriticalPathProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [durations, setDurations] = useControllableState<Record<string, number>>({
    value: durationsProp,
    defaultValue: defaultDurations,
    onChange: onDurationsChange,
  });
  const [selected, setSelected] = useControllableState<string | null>({
    value: selectedProp,
    defaultValue: defaultSelectedSpan,
    onChange: onSelectedSpanChange,
  });

  const rootRef = useRef<HTMLDivElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const barRefs = useRef(new Map<string, HTMLDivElement>());

  const baseTotal = useMemo(() => Math.max(0, ...spans.map((s) => s.end)), [spans]);
  const domain = scaleMax ?? baseTotal * 1.22;
  const pps = CHART_W / (domain || 1);
  const x = useCallback((s: number) => Math.round(s * pps), [pps]);

  const { placed, critical, criticalEdges, busy, total, slack, after, unblocks } = useMemo(
    () => schedule(spans, edges, agents, durations),
    [spans, edges, agents, durations],
  );

  const rank = useMemo(() => {
    const ids = spans.map((s, i) => ({ id: s.id, start: s.start, i }));
    ids.sort((a, b) => a.start - b.start || a.i - b.i);
    return new Map(ids.map((s, i) => [s.id, i]));
  }, [spans]);

  const ticks: number[] = [];
  for (let s = 0; s <= total + 0.001 && s < domain; s += tickEvery) ticks.push(s);

  const nameOf = (id: string) => {
    const s = spans.find((v) => v.id === id);
    return s?.name ?? s?.label ?? id;
  };

  const rowY = (row: number) => HEAD_H + row * ROW_H + ROW_H / 2;
  const rowsH = agents.length * ROW_H;
  const groupH = HEAD_H + rowsH + HINT_H;

  const related = new Set<string>();
  if (selected && placed.has(selected)) {
    related.add(selected);
    (after.get(selected) ?? []).forEach((id) => related.add(id));
    (unblocks.get(selected) ?? []).forEach((id) => related.add(id));
  }
  const active = related.size > 0;

  const setEnd = (span: Scheduled, end: number) => {
    const dur = Math.max(MIN_DURATION, Math.min(end - span.start, domain - span.start));
    setDurations((d) => ({ ...d, [span.id]: dur }));
    onSpanChange?.(span.id, span.start + dur);
  };

  /* ---- drag ---- */
  const drag = useRef<{ id: string; x0: number; end0: number } | null>(null);
  const onHandleDown = (e: ReactPointerEvent<HTMLSpanElement>, s: Scheduled) => {
    e.preventDefault();
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { id: s.id, x0: e.clientX, end0: s.end };
  };
  const onHandleMove = (e: ReactPointerEvent<HTMLSpanElement>, s: Scheduled) => {
    if (!drag.current || drag.current.id !== s.id) return;
    setEnd(s, drag.current.end0 + (e.clientX - drag.current.x0) / pps);
  };
  const onHandleUp = () => {
    drag.current = null;
  };

  const onBarKey = (e: KeyboardEvent<HTMLDivElement>, s: Scheduled) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelected(selected === s.id ? null : s.id);
      return;
    }
    if (!s.resizable) return;
    const step = e.shiftKey ? 5 : 1;
    if (e.key === "ArrowLeft" || e.key === "ArrowDown") setEnd(s, s.end - step);
    else if (e.key === "ArrowRight" || e.key === "ArrowUp") setEnd(s, s.end + step);
    else if (e.key === "Home") setEnd(s, s.start + MIN_DURATION);
    else return;
    e.preventDefault();
  };

  /* ---- detail card placement ---- */
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const [scrollTick, setScrollTick] = useState(0);
  useLayoutEffect(() => {
    const root = rootRef.current;
    const bar = selected ? barRefs.current.get(selected) : undefined;
    const pop = popRef.current;
    if (!root || !bar || !pop) {
      setPos(null);
      return;
    }
    const r = root.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    const h = pop.offsetHeight;
    const barTop = b.top - r.top;
    const barBottom = b.bottom - r.top;
    let top = barBottom + 8.5;
    if (top + h + 8 > r.height && barTop - 7.5 - h >= 0) top = barTop - 7.5 - h;
    const left = Math.max(8, Math.min(b.left - r.left, r.width - POP_W - 8));
    setPos({ left, top });
  }, [selected, placed, scrollTick]);

  useEffect(() => {
    if (!selected) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      const el = popRef.current;
      if (!el) return;
      el.style.transition = "none";
      el.style.opacity = "0";
      el.style.transform = "translateY(-4px)";
      void el.offsetHeight;
      inner = requestAnimationFrame(() => {
        el.style.transition = "";
        el.style.opacity = "";
        el.style.transform = "";
      });
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [selected]);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: globalThis.KeyboardEvent) => e.key === "Escape" && setSelected(null);
    const onDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (popRef.current?.contains(target)) return;
      for (const el of barRefs.current.values()) if (el.contains(target)) return;
      setSelected(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [selected, setSelected]);

  /* ---- connectors ---- */
  const connectors = edges.flatMap((e) => {
    if ((e.type ?? "flow") !== "flow") return [];
    const a = placed.get(e.from);
    const b = placed.get(e.to);
    if (!a || !b) return [];
    const key = `${e.from}->${e.to}`;
    const sy = rowY(a.row);
    const ty = rowY(b.row);
    const sx = x(a.end) + 0.5;
    const route = e.route ?? "drop";
    const lx = route === "drop" ? x(b.start) + 8.5 : x(e.lane ?? b.start - 3) + 0.5;
    let d: string;
    if (e.fromPort ?? true) {
      const r = Math.min(CORNER, Math.abs(lx - sx));
      d = `M${sx} ${sy}H${lx - r}Q${lx} ${sy} ${lx} ${sy + r}`;
    } else {
      d = `M${lx} ${sy + BAR_H / 2}`;
    }
    let arrow: string;
    if (route === "drop") {
      const tip = ty - BAR_H / 2 - 0.5;
      d += `V${tip - ARROW_L}`;
      arrow = `M${lx - ARROW_W} ${tip - ARROW_L}L${lx} ${tip}L${lx + ARROW_W} ${tip - ARROW_L}Z`;
    } else {
      const tip = x(b.start) - 0.5;
      d += `V${ty - CORNER}Q${lx} ${ty} ${lx + CORNER} ${ty}H${tip - ARROW_L}`;
      arrow = `M${tip - ARROW_L} ${ty - ARROW_W}L${tip} ${ty}L${tip - ARROW_L} ${ty + ARROW_W}Z`;
    }
    const lit = !active || e.from === selected || e.to === selected;
    return [{ key, isCritical: criticalEdges.has(key), d, arrow, lit }];
  });

  const placedList = spans.map((s) => placed.get(s.id)!);
  const defaultSubtitle = labelOverrides?.subtitle ? (
    labelOverrides.subtitle(critical.size, formatDuration(busy), formatDuration(total))
  ) : (
    <>
      <span className="text-white/62">{t.criticalPath}</span>
      {` ${t.subtitleStats(critical.size, formatDuration(busy), formatDuration(total))}`}
    </>
  );
  const changed = Object.keys(durations).length > 0;

  const reset = () => {
    if (changed) setDurations({});
    onReset?.();
  };

  const sel = selected ? placed.get(selected) : undefined;
  const selAgent = sel ? agents.find((a) => a.id === sel.agentId) : undefined;
  const statusOf = (id: string) =>
    critical.has(id) ? t.onCriticalPath : t.slackShort(formatSeconds(slack.get(id) ?? 0));

  const svgClass = cn(
    "pointer-events-none absolute top-0 overflow-visible text-white/62",
    autoPlay && "animate-[ui-fade_0.4s_ease_0.52s_backwards]",
  );

  return (
    <div
      {...rest}
      ref={rootRef}
      className={cn("relative w-[756px] max-w-full rounded-[14px] bg-card text-fg ring-card", className)}
    >
      <style href="ui-critical-path-grow" precedence="default">
        {KEYFRAMES}
      </style>

      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/8 pt-3 pr-3 pb-3 pl-4">
        <div className="min-w-0 flex-1">
          <span className="block truncate text-[13px] leading-5 font-medium text-white/92 light:text-black/88">{title}</span>
          <span className="block truncate text-[12px] leading-4 text-white/50 light:text-black/60 tabular-nums" aria-live="polite">
            {subtitle ?? defaultSubtitle}
          </span>
        </div>
        <button
          type="button"
          onClick={reset}
          disabled={!changed}
          className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-[6px] bg-card pr-2.5 pl-2 text-[13px] leading-4 font-medium text-white/90 ring-card outline-none transition-opacity focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4d8dff] disabled:cursor-default disabled:opacity-45"
        >
          <RotateCcw className="size-3.5 text-white/50" strokeWidth={1.75} aria-hidden />
          {resetLabel}
        </button>
      </div>

      {/* Wide chart: scrolls sideways inside the card on narrow screens */}
      <div
        ref={scrollRef}
        className="overflow-x-auto rounded-b-[14px]"
        onScroll={() => selected && setScrollTick((n) => n + 1)}
      >
        <div
          role="group"
          aria-label={t.timeline(title)}
          className="relative"
          style={{ minWidth: CARD_W, height: groupH }}
        >
          <div className="absolute top-0 left-0 flex h-7 w-[168px] items-center pl-4 text-[10px] leading-3 font-medium tracking-[0.5px] text-white/50 light:text-black/60 uppercase">
            {agentColumnLabel}
          </div>

          <div className="absolute inset-x-0" style={{ top: HEAD_H }}>
            {agents.map((a, i) => (
              <div
                key={a.id}
                className={cn(
                  "flex h-9 items-center gap-2 border-t border-white/8 pl-4",
                  i === agents.length - 1 && "border-b",
                )}
              >
                <AgentDots color={a.color} lightColor={a.lightColor} pattern={a.pattern} />
                <span className="w-24 truncate text-[13px] leading-5 text-white/90">{a.name}</span>
                {a.model && (
                  <span aria-hidden className="flex size-3.5 shrink-0 items-center justify-center text-white/90 [&_svg]:size-full">
                    {a.model}
                  </span>
                )}
              </div>
            ))}
          </div>

          {ticks.map((s, i) => (
            <span
              key={s}
              aria-hidden
              className={cn("absolute w-[0.5px]", i === 0 ? "bg-white/12" : "bg-white/5")}
              style={{ left: AGENT_COL + x(s), top: HEAD_H, height: rowsH }}
            >
              <span className="absolute -top-[22px] left-[5px] text-[12px] leading-4 whitespace-nowrap text-white/50 light:text-black/60 tabular-nums">
                {formatDuration(s, false)}
              </span>
            </span>
          ))}

          <span
            aria-hidden
            className="absolute w-px bg-white/55 light:bg-black/50 before:absolute before:-top-[2px] before:left-1/2 before:size-[5px] before:-translate-x-1/2 before:rounded-full before:bg-inherit"
            style={{ left: AGENT_COL + x(total) - 0.5, top: HEAD_H - 4, height: rowsH + 10 }}
          />

          {/* Connectors (under the blocks) */}
          <svg className={svgClass} style={{ left: AGENT_COL }} width={CHART_W} height={groupH} aria-hidden>
            {connectors.map((c) => (
              <g
                key={c.key}
                className="transition-opacity duration-[240ms]"
                style={{ opacity: c.lit ? 1 : 0.25 }}
              >
                <path
                  d={c.d}
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity={c.isCritical ? 1 : 0.5}
                  strokeWidth={c.isCritical ? 1.5 : 1.25}
                  strokeDasharray={c.isCritical ? undefined : "4 3"}
                  strokeLinejoin="round"
                />
                <path d={c.arrow} fill="currentColor" fillOpacity={c.isCritical ? 1 : 0.5} />
              </g>
            ))}
          </svg>

          {/* Blocks */}
          {placedList.map((s) => {
            const kind = s.kind ?? "agent";
            const isCritical = critical.has(s.id);
            const isSelected = selected === s.id;
            const dimmed = active && !related.has(s.id);
            const left = x(s.start);
            const width = Math.max(2, x(s.end) - left);
            const agent = agents.find((a) => a.id === s.agentId);
            const strong = isCritical || isSelected;
            const fillOpacity = isSelected ? 1 : dimmed ? (isCritical ? 0.5 : 0.22) : isCritical ? 1 : 0.5;
            const contentOpacity = isSelected ? 1 : dimmed ? (isCritical ? 0.6 : 0.3) : isCritical ? 1 : 0.6;
            const durationText = formatSeconds(s.end - s.start);
            const iconOnly = Boolean(s.icon && !s.label);
            const style: CSSProperties = {
              left: AGENT_COL + left,
              width,
              top: HEAD_H + s.row * ROW_H + BAR_TOP,
              height: BAR_H,
            };
            if (autoPlay) style.animationDelay = `${0.08 + 0.032 * (rank.get(s.id) ?? 0)}s`;
            return (
              <div
                key={s.id}
                ref={(el) => {
                  if (el) barRefs.current.set(s.id, el);
                  else barRefs.current.delete(s.id);
                }}
                role="button"
                tabIndex={0}
                aria-label={t.spanTitle(nameOf(s.id), durationText, agent?.name, statusOf(s.id))}
                aria-expanded={isSelected}
                onClick={() => setSelected(isSelected ? null : s.id)}
                onKeyDown={(e) => onBarKey(e, s)}
                className={cn(
                  "group/bar absolute cursor-pointer rounded-[4px] bg-card outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#4d8dff]",
                  autoPlay && "animate-[ui-critical-path-grow_0.56s_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                )}
                style={style}
              >
                <span
                  className={cn(
                    "absolute inset-0 rounded-[4px] transition-[opacity,box-shadow] duration-[320ms] group-hover/bar:opacity-100!",
                    tint[kind].fill,
                    strong ? tint[kind].thick : tint[kind].thin,
                  )}
                  style={{ opacity: fillOpacity }}
                />
                {(s.icon || s.label) && (
                  <span
                    className={cn(
                      "absolute inset-y-0 flex items-center gap-[5px] overflow-hidden transition-opacity duration-[320ms] group-hover/bar:opacity-100!",
                      iconOnly ? "inset-x-0.5 justify-center" : "inset-x-1.5",
                    )}
                    style={{ opacity: contentOpacity }}
                  >
                    {s.icon && (
                      <span className="flex size-3 shrink-0 items-center justify-center text-white/90 [&_svg]:size-full">
                        {s.icon}
                      </span>
                    )}
                    {s.label && (
                      <span className={cn("min-w-0 truncate text-[12px] leading-4", tint[kind].text)}>{s.label}</span>
                    )}
                  </span>
                )}
              </div>
            );
          })}

          {/* Resize handles */}
          {placedList
            .filter((s) => s.resizable)
            .map((s) => (
              <span
                key={s.id}
                aria-hidden
                title={t.endOf(nameOf(s.id))}
                onPointerDown={(e) => onHandleDown(e, s)}
                onPointerMove={(e) => onHandleMove(e, s)}
                onPointerUp={onHandleUp}
                onPointerCancel={onHandleUp}
                className="group/handle absolute z-10 flex cursor-ew-resize touch-none items-center justify-center"
                style={{ left: AGENT_COL + x(s.end) - 6, width: 12, top: HEAD_H + s.row * ROW_H + BAR_TOP - 4, height: BAR_H + 8 }}
              >
                <span className="h-3 w-[3px] rounded-full bg-white/0 transition-colors group-hover/handle:bg-white/50" />
              </span>
            ))}

          {/* Ports */}
          <svg className={svgClass} style={{ left: AGENT_COL }} width={CHART_W} height={groupH} aria-hidden>
            {placedList
              .filter((s) => s.port)
              .map((s) => (
                <circle
                  key={s.id}
                  cx={x(s.end) + 0.5}
                  cy={rowY(s.row)}
                  r={3}
                  strokeWidth={1.5}
                  stroke="currentColor"
                  strokeOpacity={critical.has(s.id) ? 1 : 0.6}
                  className="fill-card transition-opacity duration-[240ms]"
                  style={{ opacity: active && !related.has(s.id) ? 0.25 : 1 }}
                />
              ))}
          </svg>

          {hint && (
            <div className="absolute pt-2.5" style={{ left: AGENT_COL, top: HEAD_H + rowsH, height: HINT_H }}>
              <span className="block text-[12px] leading-4 whitespace-nowrap text-white/50 light:text-black/60">{hint}</span>
            </div>
          )}
        </div>
      </div>

      {/* Detail card */}
      {sel && (
        <div
          ref={popRef}
          className={cn(
            "absolute z-20 w-[264px] rounded-[10px] bg-card px-3 pt-2.5 pb-[11px] text-[12px] leading-4 shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)] [transition:opacity_0.14s_ease,transform_0.16s_cubic-bezier(0.32,0.72,0.24,1)]",
          )}
          style={pos ? { left: pos.left, top: pos.top } : { left: 0, top: 0, visibility: "hidden" }}
        >
          <div className="flex h-5 items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-[13px] leading-5 font-medium text-white/92">{nameOf(sel.id)}</span>
            <span className="shrink-0 text-white/50 light:text-black/60">{t.kind[sel.kind ?? "agent"]}</span>
          </div>
          {selAgent && (
            <div className="mt-1 flex h-4 items-center gap-1.5">
              <AgentDots color={selAgent.color} lightColor={selAgent.lightColor} pattern={selAgent.pattern} />
              <span className="text-white/62">{selAgent.name}</span>
              {selAgent.model && (
                <>
                  <span aria-hidden className="text-white/50 light:text-black/60">
                    ·
                  </span>
                  <span aria-hidden className="flex size-3 items-center justify-center text-white/90 [&_svg]:size-full">
                    {selAgent.model}
                  </span>
                  {selAgent.modelLabel && <span className="text-white/62">{selAgent.modelLabel}</span>}
                </>
              )}
            </div>
          )}
          {sel.detail && <p className="mt-2 text-white/50 light:text-black/60">{sel.detail}</p>}
          <dl className="mt-2 flex flex-col gap-1 border-t border-white/8 pt-2">
            <div className="grid grid-cols-[64px_1fr] gap-x-2">
              <dt className="text-white/50 light:text-black/60">{t.durationRow}</dt>
              <dd className="text-white/90 tabular-nums">{formatSeconds(sel.end - sel.start)}</dd>
            </div>
            <div className="grid grid-cols-[64px_1fr] gap-x-2">
              <dt className="text-white/50 light:text-black/60">{t.slackRow}</dt>
              <dd className="text-white/90 tabular-nums">
                {critical.has(sel.id) ? t.noSlack : t.slack(formatSeconds(slack.get(sel.id) ?? 0))}
              </dd>
            </div>
            {(after.get(sel.id)?.length ?? 0) > 0 && (
              <div className="grid grid-cols-[64px_1fr] gap-x-2">
                <dt className="text-white/50 light:text-black/60">{t.afterRow}</dt>
                <dd className="text-white/90 tabular-nums">{after.get(sel.id)!.map(nameOf).join(", ")}</dd>
              </div>
            )}
            {(unblocks.get(sel.id)?.length ?? 0) > 0 && (
              <div className="grid grid-cols-[64px_1fr] gap-x-2">
                <dt className="text-white/50 light:text-black/60">{t.unblocksRow}</dt>
                <dd className="text-white/90 tabular-nums">{unblocks.get(sel.id)!.map(nameOf).join(", ")}</dd>
              </div>
            )}
          </dl>
        </div>
      )}
    </div>
  );
}
