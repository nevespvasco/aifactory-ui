import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type TraceSpanKind = "agent" | "llm" | "tool";

export interface TraceSpan {
  /** Stable id. */
  id: string;
  /** Span name (agent, step or tool name). */
  name: string;
  /** Secondary text after the name: model, source or argument. Truncated to fit. */
  detail?: string;
  /** Sub-agent (grey bar), model call (purple) or tool call (teal). Drives the bar colour and the counters. */
  kind: TraceSpanKind;
  /** Mark shown in the 20px tile before the name (brand glyph or icon). */
  icon?: ReactNode;
  /** Start, in seconds from the beginning of the trace. The row appears once the playhead reaches it. */
  start: number;
  /**
   * Length in seconds. Optional for spans with children: it then ends with its last child.
   */
  duration?: number;
  /**
   * Own cost in dollars (children are added on top). Model calls bill a quarter up front and the rest as
   * they stream (settling in full when they finish); tool calls when they finish.
   */
  cost?: number;
  /** Own tokens. Model calls count 80% when they start (the prompt) and the rest as they stream; tool calls when they finish. */
  tokens?: number;
  /** Own prompt tokens, shown in the details. Defaults to 80% of `tokens`. */
  tokensIn?: number;
  /** Own completion tokens, shown in the details. Defaults to 20% of `tokens`. */
  tokensOut?: number;
  /** Input shown in the span's details (the prompt, query or task). */
  input?: ReactNode;
  /** Output shown in the span's details. */
  output?: ReactNode;
  /** Mark the span as failed: red bar, counted under Errors. */
  error?: boolean;
  /** Nested spans, drawn indented below. */
  children?: TraceSpan[];
}

/** Every UI text of the viewer that is not a prop of its own (title, badges, column header and counter labels have props). Entries with values are functions. */
export interface TraceWaterfallLabels {
  /** Accessible name of a collapsed span's toggle, e.g. "Expand Researcher". */
  expand: (name: string) => string;
  /** Accessible name of an expanded span's toggle, e.g. "Collapse Researcher". */
  collapse: (name: string) => string;
  /** Accessible name of the span tree when `title` is text, e.g. "Trace spans". */
  spansOf: (title: string) => string;
  /** Accessible name of the span tree otherwise. */
  spans: string;
  /** Accessible description of a span that is still running. */
  running: string;
  /** Kind of a root agent span. */
  agentRun: string;
  /** Kind of a nested agent span. */
  subAgent: string;
  /** Kind of a model call. */
  llmCall: string;
  /** Kind of a tool call. */
  toolCall: string;
  /** Status of a span that is still running. */
  statusRunning: string;
  /** Status of a finished span. */
  statusDone: string;
  /** Status of a failed span. */
  statusFailed: string;
  /** Accessible name of the details popover, e.g. "Orchestrator details". */
  detailsOf: (name: string) => string;
  /** Accessible name of the details close button. */
  closeDetails: string;
  /** Detail fields, in order: duration, started, cost, tokens in, tokens out, spans. */
  duration: string;
  started: string;
  cost: string;
  tokensIn: string;
  tokensOut: string;
  spanCount: string;
  /** Heading of the span's input in the details. */
  input: string;
  /** Heading of the span's output in the details. */
  output: string;
}

const defaultLabels: TraceWaterfallLabels = {
  expand: (name) => `Expand ${name}`,
  collapse: (name) => `Collapse ${name}`,
  spansOf: (title) => title,
  spans: "Spans",
  running: "running",
  agentRun: "Agent run",
  subAgent: "Sub-agent",
  llmCall: "LLM call",
  toolCall: "Tool call",
  statusRunning: "Running",
  statusDone: "Done",
  statusFailed: "Failed",
  detailsOf: (name) => `${name} details`,
  closeDetails: "Close details",
  duration: "Duration",
  started: "Started",
  cost: "Cost",
  tokensIn: "Tokens in",
  tokensOut: "Tokens out",
  spanCount: "Spans",
  input: "Input",
  output: "Output",
};

export interface TraceWaterfallProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Header title. */
  title?: ReactNode;
  /** Muted text after the title (the task being traced). */
  subtitle?: ReactNode;
  /** Root spans of the trace. */
  spans: TraceSpan[];
  /** Controlled playhead, in seconds. When set, `autoPlay` is ignored. */
  time?: number;
  /** Called with the new playhead (seconds) whenever it moves, including every tick of `autoPlay`. */
  onTimeChange?: (time: number) => void;
  /** Playhead to start from when uncontrolled. */
  initialTime?: number;
  /** Advance the playhead in real time until the trace ends. */
  autoPlay?: boolean;
  /** Trace seconds per real second while playing. */
  speed?: number;
  /** Restart from `initialTime` a moment after the trace ends. */
  loop?: boolean;
  /** Smallest visible time range, in seconds. */
  minRange?: number;
  /** Mark the slowest finished leaf span (needs at least two). */
  markSlowest?: boolean;
  /** Badge text while the trace is running. */
  liveLabel?: string;
  /** Badge text once every span has finished. */
  doneLabel?: string;
  /** Badge text on the slowest span. */
  slowestLabel?: string;
  /** Column header of the span tree. */
  spanLabel?: string;
  /** Labels of the six counters, in order: duration, cost, tokens, LLM calls, tool calls, errors. */
  statLabels?: [string, string, string, string, string, string];
  /** Called once when the playhead reaches the end of the trace. */
  onComplete?: () => void;
  /** Called when a span row is expanded or collapsed (`expanded` is the new state), with the span as third argument. */
  onToggleSpan?: (id: string, expanded: boolean, span?: TraceSpan) => void;
  /** Controlled ids of the collapsed spans. */
  collapsed?: string[];
  /** Ids of the spans that start collapsed (uncontrolled). */
  defaultCollapsed?: string[];
  /** Called with the new list of collapsed span ids. */
  onCollapsedChange?: (ids: string[]) => void;
  /** Controlled id of the span whose details are open (`null` for none). */
  selectedSpan?: string | null;
  /** Span whose details start open (uncontrolled). */
  defaultSelectedSpan?: string | null;
  /** Called when a row is clicked (details open) or the details close (`null`). */
  onSelectedSpanChange?: (id: string | null, span?: TraceSpan) => void;
  /** ISO 4217 code of the money. */
  currency?: string;
  /** BCP 47 locale of the default money formatter. Without it money renders as `en-US` (the original look). */
  locale?: string;
  /** Formats a cost in the counter and on the rows. Defaults to `Intl.NumberFormat` with `currency` and `locale` (rows show three decimals below one cent). */
  formatCost?: (value: number) => string;
  /** Formats a duration in seconds (`850ms`, `2.4s`, `12s`) in the counter and on the rows. */
  formatDuration?: (seconds: number) => string;
  /** Formats a token count (`1.2k`). */
  formatTokens?: (value: number) => string;
  /** Override any UI text. */
  labels?: Partial<TraceWaterfallLabels>;
}

/* ------------------------------------------------------------------ model */

interface FlatSpan {
  span: TraceSpan;
  depth: number;
  end: number;
  parent?: string;
  hasChildren: boolean;
}

function endOf(s: TraceSpan): number {
  if (s.duration != null) return s.start + s.duration;
  if (s.children?.length) return Math.max(...s.children.map(endOf));
  return s.start;
}

function flatten(spans: TraceSpan[], depth = 0, parent?: string, out: FlatSpan[] = []): FlatSpan[] {
  for (const s of spans) {
    out.push({ span: s, depth, end: endOf(s), parent, hasChildren: !!s.children?.length });
    if (s.children) flatten(s.children, depth + 1, s.id, out);
  }
  return out;
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

interface Usage {
  cost: number;
  tokensIn: number;
  tokensOut: number;
}

/** Own usage of a span at time `t`. */
function ownUsage(s: TraceSpan, end: number, t: number): Usage {
  if (t < s.start) return { cost: 0, tokensIn: 0, tokensOut: 0 };
  const p = end > s.start ? clamp01((t - s.start) / (end - s.start)) : 1;
  const cost = s.cost ?? 0;
  const total = s.tokens ?? (s.tokensIn ?? 0) + (s.tokensOut ?? 0);
  const tin = s.tokensIn ?? total * 0.8;
  const tout = s.tokensOut ?? total - tin;
  if (s.kind === "tool") return p >= 1 ? { cost, tokensIn: tin, tokensOut: tout } : { cost: 0, tokensIn: 0, tokensOut: 0 };
  if (s.kind === "llm") return { cost: p >= 1 ? cost : cost * (0.25 + 0.7 * p), tokensIn: tin, tokensOut: tout * p };
  return { cost: cost * p, tokensIn: tin * p, tokensOut: tout * p };
}

function usage(s: TraceSpan, t: number): Usage {
  const own = ownUsage(s, endOf(s), t);
  for (const c of s.children ?? []) {
    const u = usage(c, t);
    own.cost += u.cost;
    own.tokensIn += u.tokensIn;
    own.tokensOut += u.tokensOut;
  }
  return own;
}

function countStarted(s: TraceSpan, t: number): number {
  let n = 0;
  for (const c of s.children ?? []) if (c.start <= t) n += 1 + countStarted(c, t);
  return n;
}

/* ------------------------------------------------------------- formatting */

function fmtDuration(sec: number) {
  if (sec < 1) return `${Math.max(0, Math.round(sec * 1000))}ms`;
  const tenths = Math.round(sec * 10) / 10;
  if (tenths < 10) return `${tenths.toFixed(1)}s`;
  return `${Math.round(sec)}s`;
}

// api-audit-ignore format the default locale is a single named constant, kept so money renders as before
const DEFAULT_LOCALE = "en-US";

function fmtTokens(n: number) {
  if (Math.round(n) < 1000) return `${Math.round(n)}`;
  return `${(Math.round(n / 100) / 10).toFixed(1)}k`;
}

/* ----------------------------------------------------------------- styles */

const SPAN_COL = 256;
const EASE = "cubic-bezier(0.32,0.72,0.24,1)";

const KEYFRAMES =
  "@keyframes ui-trace-waterfall-row{from{opacity:0;transform:translateY(-4px);height:0}}" +
  "@keyframes ui-trace-waterfall-open{from{opacity:0;transform:translateY(-4px) scale(0.96)}}";

const HOVER_RING =
  "[box-shadow:inset_0_0_0_1px_color-mix(in_srgb,var(--color-white)_40%,transparent)] light:[box-shadow:inset_0_0_0_1px_color-mix(in_srgb,var(--color-white)_40%,transparent)]";

const barTone: Record<TraceSpanKind | "error", string> = {
  agent: "bg-white/7 light:bg-white/4 [box-shadow:var(--ring-inset)]",
  llm: "bg-[#b98af0]/16 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#b98af0_38%,transparent)] light:bg-[#a651f0]/10 light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#a651f0_30%,transparent)]",
  tool: "bg-[#5cc6ee]/13 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#5cc6ee_34%,transparent)] light:bg-[#14b3f0]/9 light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#14b3f0_28%,transparent)]",
  error: "bg-[#ff6b5c]/16 [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#ff6b5c_40%,transparent)]",
};

/** Shimmer on live text: a lighter band sweeps across the glyphs. */
const shine = (base: string) =>
  cn(
    "animate-[ui-shine_1.1s_linear_infinite] bg-[length:250%_100%] bg-clip-text [-webkit-text-fill-color:transparent]",
    base,
  );
const shineFg =
  "bg-[linear-gradient(90deg,rgb(255_255_255/0.9)_0%,rgb(255_255_255/0.9)_40%,white_50%,rgb(255_255_255/0.9)_60%,rgb(255_255_255/0.9)_100%)] light:bg-[linear-gradient(90deg,rgb(0_0_0/0.88)_0%,rgb(0_0_0/0.88)_40%,rgb(0_0_0/0.45)_50%,rgb(0_0_0/0.88)_60%,rgb(0_0_0/0.88)_100%)]";
const shineSoft =
  "bg-[linear-gradient(90deg,rgb(255_255_255/0.62)_0%,rgb(255_255_255/0.62)_40%,rgb(255_255_255/0.95)_50%,rgb(255_255_255/0.62)_60%,rgb(255_255_255/0.62)_100%)] light:bg-[linear-gradient(90deg,rgb(0_0_0/0.61)_0%,rgb(0_0_0/0.61)_40%,rgb(0_0_0/0.3)_50%,rgb(0_0_0/0.61)_60%,rgb(0_0_0/0.61)_100%)]";

/** Range multipliers within a decade: 1, 1.5, 2, 3, 4.5, 6, 9, then x10. */
const RANGE_LADDER = [1, 1.5, 2, 3, 4.5, 6, 9];

/** Visible range for a playhead: steps up the ladder whenever the playhead passes 78% of it. */
function rangeFor(now: number, min: number) {
  for (let i = 0; ; i++) {
    const r = min * RANGE_LADDER[i % RANGE_LADDER.length] * 10 ** Math.floor(i / RANGE_LADDER.length);
    if (now <= r * 0.78 || i > 60) return r;
  }
}

/** Slow start, slow finish: the rescale eases in before it settles. */
const easeInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const RESCALE_MS = 820;

/** Tick step: the smallest nice step giving at most ~5 ticks. */
function tickStep(range: number) {
  const steps = [1, 2, 3, 5, 10, 15, 20, 30, 60, 120, 300, 600, 1800, 3600];
  return steps.find((s) => range / s <= 5.2) ?? 3600;
}

/** Eases the displayed range towards its target whenever it rescales. `ticking` means something else re-renders often. */
function useAnimatedRange(target: number, animate: boolean, ticking: boolean) {
  const ref = useRef({ from: target, to: target, t0: 0 });
  const [, force] = useState(0);
  const now = performance.now();
  const a = ref.current;
  if (a.to !== target) {
    const p = Math.min(1, (now - a.t0) / RESCALE_MS);
    const current = a.from + (a.to - a.from) * easeInOutCubic(p);
    ref.current = { from: animate ? current : target, to: target, t0: now };
  }
  const b = ref.current;
  const p = Math.min(1, (now - b.t0) / RESCALE_MS);
  const value = b.from + (b.to - b.from) * easeInOutCubic(p);
  useEffect(() => {
    if (p >= 1 || ticking) return;
    const id = window.setTimeout(() => force((n) => n + 1), 32);
    return () => window.clearTimeout(id);
  });
  return value;
}

/* ------------------------------------------------------------------ icons */

function SparkMark() {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 shrink-0 text-[#4fb0fe] light:text-[#0060e2]/77" fill="currentColor">
      <path d="M6 1.5c.35 2.3 1.7 3.65 4 4-2.3.35-3.65 1.7-4 4-.35-2.3-1.7-3.65-4-4 2.3-.35 3.65-1.7 4-4Z" />
      <circle cx="11" cy="10.6" r="1.1" />
    </svg>
  );
}

function Spinner({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 12 12"
      fill="none"
      className={cn("size-3 shrink-0 animate-[spin_0.9s_linear_infinite] text-[#70b8ff] light:text-[#006dcb]/95", className)}
    >
      <circle cx="6" cy="6" r="4.75" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1.5" />
      <path d="M6 1.25a4.75 4.75 0 0 1 4.75 4.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function CloseMark() {
  return (
    <svg aria-hidden viewBox="0 0 14 14" fill="none" className="size-3.5">
      <path d="M3.5 3.5l7 7m0-7l-7 7" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
    </svg>
  );
}

/* -------------------------------------------------------------- component */

/** Trace viewer: a collapsible tree of spans against a time axis that rescales as a playhead advances, with live counters for duration, cost, tokens, LLM calls, tool calls and errors. */
export function TraceWaterfall({
  title = "Trace",
  subtitle,
  spans,
  time,
  initialTime = 0,
  autoPlay = true,
  speed = 6,
  loop = false,
  minRange = 10.3,
  markSlowest = true,
  liveLabel = "Live",
  doneLabel = "Done",
  slowestLabel = "Slowest",
  spanLabel = "Span",
  statLabels = ["Duration", "Cost", "Tokens", "LLM calls", "Tool calls", "Errors"],
  onComplete,
  onToggleSpan,
  onTimeChange,
  collapsed: collapsedProp,
  defaultCollapsed,
  onCollapsedChange,
  selectedSpan,
  defaultSelectedSpan = null,
  onSelectedSpanChange,
  currency = "USD",
  locale,
  formatCost,
  formatDuration = fmtDuration,
  formatTokens = fmtTokens,
  labels: labelOverrides,
  className,
  ...props
}: TraceWaterfallProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const money = useMemo(() => {
    const nf = (digits: number) =>
      new Intl.NumberFormat(locale ?? DEFAULT_LOCALE, {
        style: "currency",
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        useGrouping: locale !== undefined,
      });
    return { two: nf(2), three: nf(3) };
  }, [locale, currency]);
  const fmtTotalCost = formatCost ?? ((d: number) => money.two.format(d));
  const fmtRowCost = formatCost ?? ((d: number) => (d < 0.01 ? money.three.format(d) : money.two.format(d)));
  const reduce = useReducedMotion();
  const flat = useMemo(() => flatten(spans), [spans]);
  const total = useMemo(() => Math.max(0, ...flat.map((f) => f.end)), [flat]);

  const [playhead, setPlayhead] = useControllableState<number>({ value: time, defaultValue: initialTime, onChange: onTimeChange });
  const now = Math.min(playhead, total);
  const done = now >= total;
  const playing = time == null && autoPlay && !done;

  // Rows on screen at the first paint enter a beat later than rows that appear as the trace plays.
  const firstRows = useRef<Set<string> | null>(null);

  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  const firedRef = useRef(false);
  useEffect(() => {
    if (done && !firedRef.current) {
      firedRef.current = true;
      completeRef.current?.();
    } else if (!done) firedRef.current = false;
  }, [done]);

  // The clock starts at mount: the playhead is the time elapsed since then (times `speed`), read on a 64 ms tick.
  const playheadRef = useRef(playhead);
  playheadRef.current = playhead;
  const mountAt = useRef<number | null>(null);
  if (mountAt.current === null) mountAt.current = performance.now();
  useEffect(() => {
    if (time != null || !autoPlay) return;
    let anchor = { at: mountAt.current !== null && mountAt.current >= 0 ? mountAt.current : performance.now(), from: playheadRef.current };
    mountAt.current = -1;
    let endedAt = 0;
    const tick = () => {
      const ts = performance.now();
      if (playheadRef.current >= total) {
        if (!loop) return;
        if (!endedAt) endedAt = ts;
        if (ts - endedAt > 2000) {
          endedAt = 0;
          anchor = { at: ts, from: initialTime };
          setPlayhead(initialTime);
        }
        return;
      }
      setPlayhead(Math.min(total, anchor.from + ((ts - anchor.at) / 1000) * speed));
    };
    tick();
    const id = window.setInterval(tick, 64);
    return () => window.clearInterval(id);
  }, [time, autoPlay, speed, loop, total, initialTime]);

  const [collapsedList, setCollapsedList] = useControllableState<string[]>({
    value: collapsedProp,
    defaultValue: defaultCollapsed ?? [],
    onChange: onCollapsedChange,
  });
  const collapsed = useMemo(() => new Set(collapsedList), [collapsedList]);

  const byId = useMemo(() => new Map(flat.map((f) => [f.span.id, f])), [flat]);
  const [selected, setSelected] = useControllableState<string | null>({
    value: selectedSpan,
    defaultValue: defaultSelectedSpan,
    onChange: (id) => onSelectedSpanChange?.(id, id ? byId.get(id)?.span : undefined),
  });

  // Counters.
  const started = flat.filter((f) => f.span.start <= now);
  const totals = spans.reduce(
    (acc, s) => {
      const u = usage(s, now);
      return { cost: acc.cost + u.cost, tokens: acc.tokens + u.tokensIn + u.tokensOut };
    },
    { cost: 0, tokens: 0 },
  );
  const llmCalls = started.filter((f) => f.span.kind === "llm").length;
  const toolCalls = started.filter((f) => f.span.kind === "tool").length;
  const errors = started.filter((f) => f.span.error && f.end <= now).length;

  // Slowest finished leaf.
  const finishedLeaves = flat.filter((f) => !f.hasChildren && f.end <= now);
  const slowestId =
    markSlowest && finishedLeaves.length >= 2
      ? finishedLeaves.reduce((a, b) => (b.end - b.span.start > a.end - a.span.start ? b : a)).span.id
      : undefined;

  // Time axis.
  const targetRange = rangeFor(now, minRange);
  const range = useAnimatedRange(targetRange, !reduce, playing);
  const step = tickStep(targetRange);
  const ticks: number[] = [];
  for (let v = 0; v < range * 0.93; v += step) ticks.push(v);
  const pct = (v: number) => `${(v / range) * 100}%`;

  // Visible rows: started, and no collapsed ancestor.
  const hidden = (f: FlatSpan): boolean => {
    let p = f.parent;
    while (p) {
      if (collapsed.has(p)) return true;
      p = byId.get(p)?.parent;
    }
    return false;
  };
  const rows = started.filter((f) => !hidden(f));
  if (firstRows.current === null) firstRows.current = new Set(rows.map((f) => f.span.id));
  const toggle = (id: string, expand?: boolean) => {
    const isCollapsed = collapsed.has(id);
    const next = expand ?? isCollapsed;
    if (next !== isCollapsed) return;
    setCollapsedList(next ? collapsedList.filter((c) => c !== id) : [...collapsedList, id]);
    onToggleSpan?.(id, next, byId.get(id)?.span);
  };

  const kindLabel = (f: FlatSpan) =>
    f.span.kind === "llm" ? text.llmCall : f.span.kind === "tool" ? text.toolCall : f.depth === 0 ? text.agentRun : text.subAgent;
  const statusOf = (f: FlatSpan) => (now < f.end ? "running" : f.span.error ? "failed" : "done");
  const statusLabel = (st: string) =>
    st === "running" ? text.statusRunning : st === "failed" ? text.statusFailed : text.statusDone;

  const stats: string[] = [
    formatDuration(now),
    fmtTotalCost(totals.cost),
    formatTokens(totals.tokens),
    String(llmCalls),
    String(toolCalls),
    String(errors),
  ];

  const onRowKey = (e: KeyboardEvent<HTMLDivElement>, f: FlatSpan, kids: boolean) => {
    const id = f.span.id;
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelected(selected === id ? null : id);
    } else if (e.key === "Escape" && selected) {
      setSelected(null);
    } else if (e.key === "ArrowRight" && kids) {
      e.preventDefault();
      toggle(id, true);
    } else if (e.key === "ArrowLeft" && kids) {
      e.preventDefault();
      toggle(id, false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      const items = Array.from(e.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? []);
      const i = items.indexOf(e.currentTarget);
      items[i + (e.key === "ArrowDown" ? 1 : -1)]?.focus();
    }
  };

  const sel = selected ? rows.find((f) => f.span.id === selected) : undefined;
  const selIndex = sel ? rows.indexOf(sel) : -1;

  return (
    <div
      className={cn(
        "@container w-[47.25rem] max-w-full overflow-y-hidden overflow-x-auto rounded-xl bg-card text-fg ring-card",
        className,
      )}
      {...props}
    >
      <style href="ui-trace-waterfall" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="@max-[46rem]:min-w-[47.25rem]">
        {/* Header */}
        <div className="flex h-[45px] items-center border-b border-white/7 pl-[1.0625rem] pr-3.5">
          <SparkMark />
          <p className="ml-[0.5625rem] flex min-w-0 flex-1 text-[13px] leading-5">
            <span className="shrink-0 font-medium text-white">{title}</span>
            {subtitle && <span className="ml-2 min-w-0 flex-1 truncate text-white/50 light:text-black/60">{subtitle}</span>}
          </p>
          <span
            role="status"
            className={cn(
              "ml-2 inline-flex h-5 shrink-0 items-center gap-[5px] rounded-[5px] px-[7px] text-[12px] font-medium leading-5",
              done ? "bg-success-bg text-success" : "bg-[#0077ff]/23 text-[#70b8ff] light:bg-[#008ff5]/10 light:text-[#006dcb]/95",
            )}
          >
            <span
              aria-hidden
              className={cn(
                "size-1.5 rounded-[50%]",
                done ? "bg-success" : "animate-[ui-pulse_1.4s_ease-in-out_infinite] bg-[#70b8ff] light:bg-[#006dcb]/95",
              )}
            />
            {done ? doneLabel : liveLabel}
          </span>
        </div>

        {/* Counters */}
        <dl className="grid grid-cols-6 border-b border-white/7 py-3">
          {stats.map((v, i) => (
            <div
              key={i}
              className={cn("flex flex-col pb-[3px] pr-4", i === 0 ? "pl-[1.375rem]" : "border-l border-white/7 pl-4")}
            >
              <dt className="text-[10px] font-medium uppercase leading-4 tracking-[0.5px] text-white/50 light:text-black/60">{statLabels[i]}</dt>
              <dd className="mt-1 leading-[19px]">
                <span
                  className={cn(
                    "text-[15px] font-medium tabular-nums text-white/90",
                    i < 3 && !done && shine(shineFg),
                  )}
                >
                  {v}
                </span>
              </dd>
            </div>
          ))}
        </dl>

        {/* Waterfall */}
        <div className="relative pb-[18px]">
          {/* Grid lines (the first is the column divider) and the playhead. */}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0" style={{ left: SPAN_COL }}>
            {ticks.map((v) => (
              <span
                key={v}
                className={cn(
                  "absolute inset-y-0 w-[0.5px]",
                  "animate-[ui-fade_0.42s_ease_both]", v === 0 ? "bg-white/12" : "bg-white/5",
                )}
                style={{ left: pct(v) }}
              >
                <span className="absolute left-1.5 top-[7px] whitespace-nowrap text-[12px] leading-[15px] text-white/50 light:text-black/60 tabular-nums">
                  {v}s
                </span>
              </span>
            ))}
            <span
              className={cn(
                "absolute inset-y-0 w-px bg-[#4fb0fe]/55 light:bg-[#0060e2]/45",
                !done &&
                  "before:absolute before:left-1/2 before:top-[30px] before:size-[5px] before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-full before:bg-[#4fb0fe] light:before:bg-[#0060e2]",
              )}
              style={{ left: pct(now) }}
            />
          </div>

          {/* Axis header */}
          <div className="flex h-[1.875rem] items-center border-b border-white/7 pl-4 text-[10px] font-medium uppercase leading-4 tracking-[0.5px] text-white/50 light:text-black/60">
            {spanLabel}
          </div>

          {/* Rows */}
          <div
            role="tree"
            aria-label={typeof title === "string" ? text.spansOf(title) : text.spans}
            className="relative pt-1"
          >
            {rows.map((f, rowIndex) => {
              const s = f.span;
              const running = now < f.end;
              const elapsed = Math.min(now, f.end) - s.start;
              const u = usage(s, now);
              const kids = !!s.children?.some((c) => c.start <= now);
              const isCollapsed = collapsed.has(s.id);
              const isSelected = selected === s.id;
              const tone = barTone[s.error && !running ? "error" : s.kind];
              const barEnd = Math.min(now, f.end);
              const label = formatDuration(elapsed) + (u.cost >= 0.0005 ? ` · ${fmtRowCost(u.cost)}` : "");
              const st = statusOf(f);
              const initial = firstRows.current?.has(s.id) ?? false;
              const enter = initial ? "0.06s" : "0s";
              const barDelay = initial ? "0.12s" : "0.06s";
              return (
                <div
                  key={s.id}
                  role="treeitem"
                  aria-level={f.depth + 1}
                  aria-expanded={kids ? !isCollapsed : undefined}
                  aria-selected={isSelected}
                  aria-label={`${[s.name, s.detail, label, slowestId === s.id ? slowestLabel : null].filter(Boolean).join(" ")}, ${kindLabel(f)}, ${statusLabel(st)}`}
                  aria-description={running ? text.running : undefined}
                  tabIndex={(selected ? isSelected : rowIndex === 0) ? 0 : -1}
                  onClick={() => setSelected(isSelected ? null : s.id)}
                  onKeyDown={(e) => onRowKey(e, f, kids)}
                  className={cn(
                    "group/row relative flex h-[1.875rem] cursor-pointer overflow-hidden outline-none transition-colors focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60",
                    isSelected ? "bg-[#4fb0fe]/8" : "hover:bg-white/[0.025]",
                  )}
                  style={reduce ? undefined : { animation: `ui-trace-waterfall-row 0.42s ${EASE} ${enter} backwards` }}
                >
                  {/* Span cell */}
                  <div className="flex shrink-0 items-center pl-2.5 pr-4" style={{ width: SPAN_COL }}>
                    {f.depth > 0 && (
                      <span
                        aria-hidden
                        className="h-full shrink-0 bg-[repeating-linear-gradient(90deg,transparent_0px,transparent_7.5px,rgb(255_255_255/0.1)_7.5px,rgb(255_255_255/0.1)_8px,transparent_8px,transparent_14px)]"
                        style={{ width: f.depth * 14 }}
                      />
                    )}
                    <span className="flex w-5 shrink-0 items-center">
                      {kids && (
                        <span
                          aria-hidden
                          title={isCollapsed ? text.expand(s.name) : text.collapse(s.name)}
                          onClick={(e) => {
                            e.stopPropagation();
                            toggle(s.id);
                          }}
                          className="ml-0.5 flex text-white/50 light:text-black/60 transition-colors hover:text-white/90"
                        >
                          <ChevronDown
                            aria-hidden
                            className={cn("size-3 transition-transform duration-200 ease-out-quint", isCollapsed && "-rotate-90")}
                            strokeWidth={1.75}
                          />
                        </span>
                      )}
                    </span>
                    <span className="flex size-5 shrink-0 items-center justify-center rounded-[5px] bg-card text-white/62 ring-card [&_svg]:size-3">
                      {s.icon}
                    </span>
                    <span className="ml-2 flex min-w-0 flex-1 items-baseline text-[13px] leading-5">
                      <span className={cn("max-w-full shrink-0 truncate", kids ? "font-medium text-white" : "text-white/90")}>{s.name}</span>{" "}
                      {s.detail && <span className="ml-1.5 min-w-0 truncate text-[12px] text-white/50 light:text-black/60">{s.detail}</span>}
                    </span>
                    {running && !kids && <Spinner className="ml-2" />}
                  </div>{" "}

                  {/* Track cell */}
                  <div className="relative min-w-0 flex-1">
                    <span
                      className={cn(
                        "absolute top-2 h-3.5 overflow-hidden rounded-[4px] transition-shadow duration-[160ms]",
                        running && "after:absolute after:inset-y-0 after:right-0 after:w-6 after:bg-gradient-to-r after:from-transparent after:to-white/10",
                        tone,
                        isSelected && HOVER_RING,
                        !isSelected && "group-hover/row:[box-shadow:inset_0_0_0_1px_color-mix(in_srgb,var(--color-white)_40%,transparent)]",
                      )}
                      style={{
                        left: pct(s.start),
                        width: `max(3px, ${((barEnd - s.start) / range) * 100}%)`,
                        animation: reduce ? undefined : `ui-grow-x 0.56s ${EASE} ${barDelay} backwards`,
                      }}
                    >
                    </span>
                    <span
                      className={cn(
                        "absolute top-1.5 flex h-[18px] items-center gap-1.5 whitespace-nowrap rounded-[4px] px-1 text-[12px] leading-[15px] text-white/62 tabular-nums",
                        isSelected ? "bg-transparent" : "bg-card",
                      )}
                      style={{ left: `calc(${pct(barEnd)} + 2px)` }}
                    >
                      <span className={cn(running && shine(shineSoft))}>{label}</span>{" "}
                      {slowestId === s.id && (
                        <span className="inline-flex h-4 items-center rounded-[4px] bg-[#fb6a00]/14 light:bg-[#ff9c00]/16 light:text-[#9a5200] px-[5px] text-[10px] font-medium uppercase leading-3 tracking-[0.3px] text-[#ffb35c] animate-[ui-pop_0.26s_cubic-bezier(0.32,0.72,0.24,1)_both] [--pop-from:0.9]">
                          {slowestLabel}
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}

            {sel && (
              <Details
                f={sel}
                top={4 + (selIndex + 1) * 30 + 6}
                kind={kindLabel(sel)}
                status={statusOf(sel)}
                statusText={statusLabel(statusOf(sel))}
                fields={(() => {
                  const u = usage(sel.span, now);
                  return [
                    [text.duration, formatDuration(Math.min(now, sel.end) - sel.span.start)],
                    [text.started, `+${formatDuration(sel.span.start)}`],
                    [text.cost, fmtTotalCost(u.cost)],
                    [text.tokensIn, formatTokens(u.tokensIn)],
                    [text.tokensOut, formatTokens(u.tokensOut)],
                    [text.spanCount, String(countStarted(sel.span, now))],
                  ];
                })()}
                text={text}
                reduce={!!reduce}
                onClose={() => setSelected(null)}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Details({
  f,
  top,
  kind,
  status,
  statusText,
  fields,
  text,
  reduce,
  onClose,
}: {
  f: FlatSpan;
  top: number;
  kind: string;
  status: string;
  statusText: string;
  fields: string[][];
  text: TraceWaterfallLabels;
  reduce: boolean;
  onClose: () => void;
}) {
  const s = f.span;
  return (
    <div
      role="dialog"
      aria-label={text.detailsOf(s.name)}
      onKeyDown={(e) => e.key === "Escape" && onClose()}
      className="absolute z-10 w-80 origin-top-left rounded-[10px] bg-card px-3 pb-3 pt-[13px] shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]"
      style={{ left: SPAN_COL, top, animation: reduce ? undefined : `ui-trace-waterfall-open 0.22s ${EASE} both` }}
    >
      <div className="flex items-center gap-2.5">
        <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-card text-white/62 ring-card [&_svg]:size-[15px]">
          {s.icon}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[13px] font-medium leading-4 text-white">{s.name}</p>
          <p className="truncate text-[12px] leading-4 text-white/50 light:text-black/60">
            {kind}
            {s.detail && ` · ${s.detail}`}
          </p>
        </div>
        <span
          className={cn(
            "inline-flex h-[18px] shrink-0 items-center rounded-[4px] px-1.5 text-[11px] font-medium leading-[14px]",
            status === "running"
              ? "bg-[#0077ff]/23 text-[#70b8ff] light:bg-[#008ff5]/10 light:text-[#006dcb]/95"
              : status === "failed"
                ? "bg-danger-bg text-danger"
                : "bg-success-bg text-success",
          )}
        >
          {statusText}
        </span>
        <button
          type="button"
          aria-label={text.closeDetails}
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
          className="-ml-1 flex size-7 shrink-0 items-center justify-center rounded-md text-white/50 transition-colors hover:bg-white/5 hover:text-white/90"
        >
          <CloseMark />
        </button>
      </div>
      <dl className="mt-[11px] grid grid-cols-3 gap-x-2 gap-y-3 rounded-lg bg-white/3 p-2.5 ring-inset-soft">
        {fields.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="truncate text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-white/50 light:text-black/60">{k}</dt>
            <dd className="mt-1 text-[13px] font-medium leading-4 text-white/90 tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      {s.input != null && (
        <>
          <span className="mt-3 block text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-white/50 light:text-black/60">
            {text.input}
          </span>
          <p className="mt-1 text-[12px] leading-4 text-white/62">{s.input}</p>
        </>
      )}
      {s.output != null && (
        <>
          <span className="mt-3 block text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-white/50 light:text-black/60">
            {text.output}
          </span>
          <p className="mt-1 text-[12px] leading-4 text-white/62">{s.output}</p>
        </>
      )}
    </div>
  );
}
