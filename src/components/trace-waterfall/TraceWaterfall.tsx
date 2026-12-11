import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronDown, Sparkle } from "lucide-react";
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
}

const defaultLabels: TraceWaterfallLabels = {
  expand: (name) => `Expand ${name}`,
  collapse: (name) => `Collapse ${name}`,
  spansOf: (title) => `${title} spans`,
  spans: "Spans",
  running: "running",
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

/** Own usage of a span at time `t`. */
function ownUsage(s: TraceSpan, end: number, t: number) {
  if (t < s.start) return { cost: 0, tokens: 0 };
  const p = end > s.start ? clamp01((t - s.start) / (end - s.start)) : 1;
  const cost = s.cost ?? 0;
  const tokens = s.tokens ?? 0;
  if (s.kind === "tool") return p >= 1 ? { cost, tokens } : { cost: 0, tokens: 0 };
  if (s.kind === "llm")
    return { cost: p >= 1 ? cost : cost * (0.25 + 0.7 * p), tokens: tokens * (0.8 + 0.2 * p) };
  return { cost: cost * p, tokens: tokens * p };
}

function usage(s: TraceSpan, t: number): { cost: number; tokens: number } {
  const own = ownUsage(s, endOf(s), t);
  for (const c of s.children ?? []) {
    const u = usage(c, t);
    own.cost += u.cost;
    own.tokens += u.tokens;
  }
  return own;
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

/** Text whose changed characters fade in, like a ticking counter (CSS @starting-style on remount). */
function Ticker({ value, className }: { value: string; className?: string }) {
  return (
    <span className={cn("tabular-nums", className)} role="img" aria-label={value}>
      {value.split("").map((ch, i) => (
        <span
          key={`${i}:${ch}`}
          aria-hidden
          className="transition-opacity duration-500 ease-out starting:opacity-30"
        >
          {ch}
        </span>
      ))}
    </span>
  );
}

/* ----------------------------------------------------------------- styles */

const SPAN_COL = 256;

const barStyle: Record<TraceSpanKind | "error", { fill: string; border: string; glow: string }> = {
  agent: { fill: "#2a2a2c", border: "#363638", glow: "#3a3a3d" },
  llm: { fill: "#352d42", border: "#45385a", glow: "#5e4a7e" },
  tool: { fill: "#23323a", border: "#2f4550", glow: "#33687a" },
  error: { fill: "#3d2a26", border: "#7a3f3a", glow: "#8a4540" },
};

/** Range multipliers within a decade: 1, 1.5, 2, 3, 4.5, 6, 9, then x10. */
const RANGE_LADDER = [1, 1.5, 2, 3, 4.5, 6, 9];

/** Visible range for a playhead: steps up the ladder whenever the playhead passes 82.5% of it. */
function rangeFor(now: number, min: number) {
  for (let i = 0; ; i++) {
    const r = min * RANGE_LADDER[i % RANGE_LADDER.length] * 10 ** Math.floor(i / RANGE_LADDER.length);
    if (now <= r * 0.825 || i > 60) return r;
  }
}

/** Slow start, slow finish: the rescale eases in before it settles. */
const easeInOutCubic = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

/** Tick step: the smallest nice step giving at most ~5 ticks. */
function tickStep(range: number) {
  const steps = [1, 2, 3, 5, 10, 15, 20, 30, 60, 120, 300, 600, 1800, 3600];
  return steps.find((s) => range / s <= 5.2) ?? 3600;
}

/** Eases the displayed range towards its target whenever it rescales. */
function useAnimatedRange(target: number, animate: boolean) {
  const ref = useRef({ from: target, to: target, t0: 0 });
  const [, force] = useState(0);
  const now = Date.now();
  const a = ref.current;
  if (a.to !== target) {
    const p = Math.min(1, (now - a.t0) / 600);
    const current = a.from + (a.to - a.from) * easeInOutCubic(p);
    ref.current = { from: animate ? current : target, to: target, t0: now };
  }
  const b = ref.current;
  const p = Math.min(1, (now - b.t0) / 600);
  const value = b.from + (b.to - b.from) * easeInOutCubic(p);
  useEffect(() => {
    if (p >= 1) return;
    const id = window.setTimeout(() => force((n) => n + 1), 16);
    return () => window.clearTimeout(id);
  });
  return value;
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

  const completeRef = useRef(onComplete);
  completeRef.current = onComplete;
  const firedRef = useRef(false);
  useEffect(() => {
    if (done && !firedRef.current) {
      firedRef.current = true;
      completeRef.current?.();
    } else if (!done) firedRef.current = false;
  }, [done]);

  useEffect(() => {
    if (time != null || !autoPlay) return;
    let last = Date.now();
    let restartAt = 0;
    const id = window.setInterval(() => {
      const ts = Date.now();
      const dt = Math.min(0.5, (ts - last) / 1000);
      last = ts;
      setPlayhead((t) => {
        if (t >= total) {
          if (!loop) return t;
          restartAt += dt;
          if (restartAt > 2) {
            restartAt = 0;
            return initialTime;
          }
          return t;
        }
        return Math.min(total, t + dt * speed);
      });
    }, 1000 / 60);
    return () => window.clearInterval(id);
  }, [time, autoPlay, speed, loop, total, initialTime]);

  const [collapsedList, setCollapsedList] = useControllableState<string[]>({
    value: collapsedProp,
    defaultValue: defaultCollapsed ?? [],
    onChange: onCollapsedChange,
  });
  const collapsed = useMemo(() => new Set(collapsedList), [collapsedList]);

  // Counters.
  const started = flat.filter((f) => f.span.start <= now);
  const totals = spans.reduce(
    (acc, s) => {
      const u = usage(s, now);
      return { cost: acc.cost + u.cost, tokens: acc.tokens + u.tokens };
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
  const range = useAnimatedRange(targetRange, !reduce);
  const step = tickStep(targetRange);
  const ticks: number[] = [];
  for (let v = 0; v < range * 0.93; v += step) ticks.push(v);
  const pct = (v: number) => `${(v / range) * 100}%`;

  // Visible rows: started, and no collapsed ancestor.
  const byId = useMemo(() => new Map(flat.map((f) => [f.span.id, f])), [flat]);
  const hidden = (f: FlatSpan): boolean => {
    let p = f.parent;
    while (p) {
      if (collapsed.has(p)) return true;
      p = byId.get(p)?.parent;
    }
    return false;
  };
  const rows = started.filter((f) => !hidden(f));
  const toggle = (id: string) => {
    const expanded = collapsed.has(id);
    setCollapsedList(expanded ? collapsedList.filter((c) => c !== id) : [...collapsedList, id]);
    onToggleSpan?.(id, expanded, byId.get(id)?.span);
  };

  const stats: string[] = [
    formatDuration(now),
    fmtTotalCost(totals.cost),
    formatTokens(totals.tokens),
    String(llmCalls),
    String(toolCalls),
    String(errors),
  ];

  return (
    <div
      className={cn(
        "@container w-[47.25rem] max-w-full overflow-y-hidden overflow-x-auto rounded-2xl border border-line bg-surface text-fg shadow-card",
        className,
      )}
      {...props}
    >
      {/* Header */}
      <div className="flex h-11 items-center gap-2.5 border-b border-line pl-[1.125rem] pr-[0.875rem]">
        <Sparkle aria-hidden className="size-3 shrink-0 fill-[#5aa7f5] text-[#5aa7f5]" strokeWidth={1.5} />
        <p className="min-w-0 truncate text-[0.875rem] leading-5">
          <span className="font-medium text-fg">{title}</span>
          {subtitle && <span className="ml-2 text-muted">{subtitle}</span>}
        </p>
        <span
          role="status"
          className={cn(
            "ml-auto inline-flex h-5 shrink-0 items-center gap-1.5 rounded-sm px-1.5 text-[0.8125rem] leading-5",
            done ? "bg-success-bg text-success" : "bg-[#14304e] text-[#6aaef5]",
          )}
        >
          <span
            aria-hidden
            className={cn(
              "size-[0.3125rem] rounded-full",
              done ? "bg-success" : "animate-pulse-soft bg-[#4a8ad8]",
            )}
          />
          {done ? doneLabel : liveLabel}
        </span>
      </div>

      {/* Counters */}
      <dl className="grid grid-cols-6 border-b border-line">
        {stats.map((v, i) => (
          <div key={i} className={cn("relative pb-[0.5625rem] pl-[1.0625rem] pt-3", i === 0 && "pl-[1.375rem]")}>
            {i > 0 && <span aria-hidden className="absolute bottom-[0.8125rem] left-0 top-[0.6875rem] w-px bg-line" />}
            <dt className="text-[0.6875rem] font-medium uppercase leading-4 tracking-[0.06em] text-muted">
              {statLabels[i]}
            </dt>
            <dd className="mt-1.5 text-[1rem] leading-6 text-fg">
              <Ticker value={v} />
            </dd>
          </div>
        ))}
      </dl>

      {/* Waterfall */}
      <div className="relative @max-[46rem]:min-w-[47.25rem]" role="tree" aria-label={typeof title === "string" ? text.spansOf(title) : text.spans}>
        {/* Grid lines, divider and playhead span header + body. */}
        <div aria-hidden className="pointer-events-none absolute inset-y-0 right-0" style={{ left: SPAN_COL }}>
          <span className="absolute inset-y-0 left-0 w-px bg-line-strong" />
          {ticks.slice(1).map((v) => (
            <span key={v} className="absolute inset-y-0 w-px bg-white/[0.035]" style={{ left: pct(v) }} />
          ))}
          <span
            className="absolute inset-y-0 w-px bg-[#3f6e98]"
            style={{ left: pct(now) }}
          >
            {!done && (
              <span className="absolute left-1/2 top-[1.875rem] size-[0.375rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#4eb3ff]" />
            )}
          </span>
        </div>

        {/* Axis header */}
        <div className="flex h-[1.875rem] border-b border-line">
          <div
            className="flex shrink-0 items-center pl-4 text-[0.6875rem] font-medium uppercase tracking-[0.06em] text-muted"
            style={{ width: SPAN_COL }}
          >
            {spanLabel}
          </div>
          <div className="relative flex-1">
            {ticks.map((v) => (
              <span
                key={v}
                className="absolute top-1/2 -translate-y-1/2 pl-[0.375rem] text-[0.8125rem] leading-5 text-muted tabular-nums"
                style={{ left: pct(v) }}
              >
                {v}s
              </span>
            ))}
          </div>
        </div>

        {/* Rows */}
        <div className="relative py-1">
          {rows.map((f) => {
              const s = f.span;
              const running = now < f.end;
              const elapsed = Math.min(now, f.end) - s.start;
              const u = usage(s, now);
              const isCollapsed = collapsed.has(s.id);
              const style = barStyle[s.error && !running ? "error" : s.kind];
              const barEnd = Math.min(now, f.end);
              const label =
                formatDuration(elapsed) + (u.cost >= 0.0005 ? ` · ${fmtRowCost(u.cost)}` : "");
              return (
                <div
                  key={s.id}
                  role="treeitem"
                  aria-level={f.depth + 1}
                  aria-expanded={f.hasChildren ? !isCollapsed : undefined}
                  aria-description={running ? text.running : undefined}
                  // Rows grow in from zero height when they first appear (CSS @starting-style).
                  className="relative flex h-[1.875rem] overflow-hidden transition-[height] duration-300 ease-out-quint starting:h-0"
                >
                  {/* Span cell */}
                  <div className="relative flex shrink-0 items-center pr-4" style={{ width: SPAN_COL }}>
                    {Array.from({ length: f.depth }, (_, d) => (
                      <span
                        key={d}
                        aria-hidden
                        className="absolute inset-y-0 w-px bg-line"
                        style={{ left: 18 + d * 14 }}
                      />
                    ))}
                    <div className="flex shrink-0 items-center" style={{ paddingLeft: 12 + f.depth * 14 }}>
                      {f.hasChildren ? (
                        <button
                          type="button"
                          aria-label={isCollapsed ? text.expand(s.name) : text.collapse(s.name)}
                          onClick={() => toggle(s.id)}
                          className="flex size-3 items-center justify-center rounded-[0.1875rem] text-subtle transition-colors hover:text-fg"
                        >
                          <ChevronDown
                            className={cn(
                              "size-3 transition-transform duration-200 ease-out-quint",
                              isCollapsed && "-rotate-90",
                            )}
                            strokeWidth={1.75}
                          />
                        </button>
                      ) : (
                        <span className="w-3" />
                      )}
                      <span className="ml-1.5 flex size-5 items-center justify-center rounded-[0.3125rem] border border-line bg-[#212123] [&_svg]:size-[0.8125rem]">
                        {s.icon}
                      </span>
                    </div>
                    <p className="ml-2 min-w-0 flex-1 truncate text-[0.8125rem] leading-5">
                      <span className={cn("text-fg", f.hasChildren && "font-medium")}>{s.name}</span>
                      {s.detail && <span className="ml-1.5 text-[0.78125rem] text-muted">{s.detail}</span>}
                    </p>
                    {running && !f.hasChildren && (
                      <span
                        aria-hidden
                        className="ml-2 size-[0.625rem] shrink-0 animate-spin rounded-full border-[1.5px] border-[#5aa7f5]/30 border-r-[#5aa7f5]"
                      />
                    )}
                  </div>

                  {/* Track cell */}
                  <div className="relative min-w-0 flex-1">
                    <div
                      className="absolute top-1/2 h-[0.875rem] -translate-y-1/2 overflow-hidden rounded-[0.3125rem] border"
                      style={{
                        left: pct(s.start),
                        width: `max(4px, ${((barEnd - s.start) / range) * 100}%)`,
                        background: style.fill,
                        borderColor: style.border,
                      }}
                    >
                      {running && (
                        <>
                          <span
                            className="absolute inset-0"
                            style={{
                              background: `linear-gradient(90deg, transparent 0, transparent 55%, ${style.glow} 100%)`,
                            }}
                          />
                          <span
                            className="absolute inset-0 animate-shimmer bg-[length:200%_100%]"
                            style={{
                              backgroundImage:
                                "linear-gradient(90deg, transparent 0%, transparent 40%, rgb(0 0 0 / 0.28) 50%, transparent 60%, transparent 100%)",
                            }}
                          />
                        </>
                      )}
                    </div>
                    <span
                      className="absolute top-1/2 flex -translate-y-1/2 items-center gap-2 whitespace-nowrap pl-[0.375rem] text-[0.8125rem] leading-5 text-muted"
                      style={{ left: pct(barEnd) }}
                    >
                      <Ticker value={label} />
                      {slowestId === s.id && (
                        <motion.span
                          initial={reduce ? false : { opacity: 0, scale: 0.9 }}
                          animate={{ opacity: 1, scale: 1 }}
                          transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                          className="inline-flex h-[1.125rem] items-center rounded-[0.25rem] bg-[#3a2a1a] px-1.5 text-[0.6875rem] font-medium uppercase tracking-[0.04em] text-[#eaa25a]"
                        >
                          {slowestLabel}
                        </motion.span>
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
        </div>
      </div>
    </div>
  );
}
