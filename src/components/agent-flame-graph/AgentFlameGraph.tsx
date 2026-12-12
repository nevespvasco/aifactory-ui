import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { Play, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type FlameSpanKind = "agent" | "model" | "tool" | "error" | "other";
export type FlameMetric = "time" | "tokens" | "cost";

export interface FlameSpan {
  /** Stable id. */
  id: string;
  /** Name shown inside the block when it is wide enough (and always in its tooltip). */
  label?: string;
  /** What the span is: sub-agent, model call, tool call, failed tool call, or anything else. */
  kind: FlameSpanKind;
  /** Start, in seconds from the beginning of the run. */
  start: number;
  /** End in seconds. Omit while the span is still running: it then follows the playhead. */
  end?: number;
  /** Brand/tool mark for model and tool spans. */
  icon?: ReactNode;
  /**
   * Pixel glyph for agent spans: rows of a 3x3 grid, `1` = lit, `.` = dim, `0` = empty
   * (e.g. `["010", "111", "111"]`).
   */
  glyph?: string[];
  /** Tokens used by the span (defaults to its share of the run total by duration). */
  tokens?: number;
  /** Cost of the span (defaults to its share of the run total by duration). */
  cost?: number;
  /** Nested spans, drawn one row below. */
  children?: FlameSpan[];
}

/** Every UI text of the flame graph, so it can be translated. */
export interface AgentFlameGraphLabels {
  /** Badge shown while the run is live. */
  live: string;
  /** Accessible name of the metric switch. */
  metric: string;
  /** Names of the three metrics (button text). */
  metrics: Record<FlameMetric, string>;
  /** Accessible name of the zoom breadcrumb. */
  zoom: string;
  /** Default label of the root breadcrumb (when `rootLabel` is not set). */
  run: string;
  /** Default hint next to the breadcrumb (when `hint` is not set). */
  hint: string;
  /** Default placeholder of the search field (when `searchPlaceholder` is not set). */
  searchPlaceholder: string;
  /** Unit after the token count in the header ("136.2K tokens"). */
  tokens: string;
  /** Accessible name of the plot. */
  plot: (title: string) => string;
  /** Names of the span kinds, used when a span has no `label`. */
  kinds: Record<FlameSpanKind, string>;
  /** Suffix of a running span's accessible description. */
  running: string;
}

export interface AgentFlameGraphProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "onSelect"> {
  /** Run title. */
  title: ReactNode;
  /** Root span of the run. */
  root: FlameSpan;
  /** Seconds elapsed in the run (the playhead). With `live` + `autoPlay` this is the starting value. */
  elapsed: number;
  /** Total tokens used so far. */
  tokens?: number;
  /** Total cost so far, in `currency` units. */
  cost?: number;
  /** The run is still in progress: shows the Live badge and the playhead. */
  live?: boolean;
  /** Advance the playhead in real time while `live`. */
  autoPlay?: boolean;
  /** Tokens added per second while playing. */
  tokensPerSecond?: number;
  /** Cost added per second while playing. */
  costPerSecond?: number;
  /** Controlled metric of the segmented control. */
  metric?: FlameMetric;
  /** Initial metric when uncontrolled. */
  defaultMetric?: FlameMetric;
  /** Called when the metric changes. */
  onMetricChange?: (metric: FlameMetric) => void;
  /** Label of the root breadcrumb (default `labels.run`). */
  rootLabel?: string;
  /** Hint next to the breadcrumb while not zoomed (default `labels.hint`). */
  hint?: string;
  /** Placeholder of the search field (default `labels.searchPlaceholder`). */
  searchPlaceholder?: string;
  /** Id of the span the graph is zoomed to, `null` for the whole run (controlled). */
  zoomId?: string | null;
  /** Initial zoomed span when uncontrolled. */
  defaultZoomId?: string | null;
  /** Called when the zoomed span changes. */
  onZoomIdChange?: (zoomId: string | null) => void;
  /** Search text (controlled). */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called when the search text changes. */
  onQueryChange?: (query: string) => void;
  /** Called when a block is clicked (the graph also zooms to it). */
  onSpanSelect?: (span: FlameSpan) => void;
  /** ISO 4217 currency code of `cost`. */
  currency?: string;
  /** BCP 47 locale for money. Without it money uses `en-US` (the original look). */
  locale?: string;
  /** Formats every amount of money. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatCost?: (amount: number) => string;
  /** Formats every token count. Defaults to "136.2K". */
  formatTokens?: (tokens: number) => string;
  /** Formats every duration given in seconds. Defaults to "1m 5s". */
  formatDuration?: (seconds: number) => string;
  /** Minimum number of rows the plot reserves. */
  minRows?: number;
  /** Override any UI text. */
  labels?: Partial<AgentFlameGraphLabels>;
}

const ROW = 22;
const BAR = 20;
const AXIS = 23.5;

const kindStyle: Record<FlameSpanKind, string> = {
  agent: "bg-[#2c2c2e] border-[#3b3b3e] text-fg",
  model: "bg-[#2c2b45] border-[#46436a] text-[#b4b0f5]",
  tool: "bg-[#1f3038] border-[#2b4a55] text-[#6cc3d6]",
  error: "bg-[#46201f] border-[#70302d] text-[#f07a6e]",
  other: "bg-[#2c2c2e] border-[#3b3b3e] text-muted",
};

const defaultLabels: AgentFlameGraphLabels = {
  live: "Live",
  metric: "Metric",
  metrics: { time: "time", tokens: "tokens", cost: "cost" },
  zoom: "Zoom",
  run: "Run",
  hint: "Click a block to zoom in",
  searchPlaceholder: "Search",
  tokens: "tokens",
  plot: (title) => `${title} flame graph`,
  kinds: { agent: "agent", model: "model", tool: "tool", error: "error", other: "other" },
  running: "running",
};

const defaultFormatDuration = (s: number) => {
  const t = Math.max(0, Math.floor(s));
  if (t < 60) return `${t}s`;
  const m = Math.floor(t / 60);
  const r = t % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
};
const defaultFormatTokens = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}K` : `${Math.round(n)}`);

const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
const tickStep = (span: number) => STEPS.find((s) => span / s <= 7) ?? 7200;

/** 12px pixel-dot avatar for agent spans. */
function PixelGlyph({ rows, pulse }: { rows: string[]; pulse?: boolean }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="shrink-0">
      {rows.flatMap((row, y) =>
        [...row].map((c, x) =>
          c === "0" ? null : (
            <rect
              key={`${x}-${y}`}
              x={x * 4.250}
              y={y * 4.250 + (3 - rows.length) * 4.250}
              width="3.200"
              height="3.200"
              rx="0.6"
              fill="#4d84ea"
              opacity={c === "." ? 0.4 : 1}
              className={pulse ? "animate-pulse-soft" : undefined}
              style={pulse ? { animationDelay: `${((x * 3 + y * 5) % 7) * -0.23}s` } : undefined}
            />
          ),
        ),
      )}
    </svg>
  );
}

interface Laid {
  span: FlameSpan;
  depth: number;
  start: number;
  end: number;
  live: boolean;
}

/**
 * Flame graph of an agent run: nested agents, model calls and tool calls on a time axis, with a live
 * playhead, a metric switch, search, and click-to-zoom.
 */
export function AgentFlameGraph({
  title,
  root,
  elapsed,
  tokens,
  cost,
  live = false,
  autoPlay = true,
  tokensPerSecond = 0,
  costPerSecond = 0,
  metric: metricProp,
  defaultMetric = "time",
  onMetricChange,
  rootLabel: rootLabelProp,
  hint: hintProp,
  searchPlaceholder: searchPlaceholderProp,
  zoomId: zoomIdProp,
  defaultZoomId = null,
  onZoomIdChange,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  onSpanSelect,
  minRows = 9,
  currency = "USD",
  locale,
  formatCost: formatCostProp,
  formatTokens = defaultFormatTokens,
  formatDuration = defaultFormatDuration,
  labels: labelOverrides,
  className,
  ...props
}: AgentFlameGraphProps) {
  const searchId = useId();
  const t: AgentFlameGraphLabels = { ...defaultLabels, ...labelOverrides };
  const rootLabel = rootLabelProp ?? t.run;
  const hint = hintProp ?? t.hint;
  const searchPlaceholder = searchPlaceholderProp ?? t.searchPlaceholder;
  const [metric, setMetric] = useControllableState<FlameMetric>({ value: metricProp, defaultValue: defaultMetric, onChange: onMetricChange });
  const [query, setQuery] = useControllableState({ value: queryProp, defaultValue: defaultQuery, onChange: onQueryChange });
  const [zoomId, setZoomId] = useControllableState<string | null>({ value: zoomIdProp, defaultValue: defaultZoomId, onChange: onZoomIdChange });
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original output);
  // grouping stays off in that case because the original `toFixed(2)` never grouped.
  const formatCost =
    formatCostProp ??
    ((n: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: locale !== undefined,
      }).format(n));

  // Playhead: real-time while live. Timers (not rAF) so it also advances in background tabs.
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    setExtra(0);
    if (!live || !autoPlay) return;
    const t0 = Date.now();
    const id = window.setInterval(() => setExtra((Date.now() - t0) / 1000), 33);
    return () => window.clearInterval(id);
  }, [live, autoPlay, elapsed]);
  const now = elapsed + extra;

  // Flatten the tree; spans that have not started yet are hidden, running ones follow the playhead.
  const laid = useMemo(() => {
    const out: Laid[] = [];
    const walk = (s: FlameSpan, depth: number) => {
      if (s.start > now) return;
      const isLive = live && (s.end === undefined || s.end > now);
      out.push({ span: s, depth, start: s.start, end: Math.min(s.end ?? now, now), live: isLive });
      s.children?.forEach((c) => walk(c, depth + 1));
    };
    walk(root, 0);
    return out;
  }, [root, now, live]);
  const rows = Math.max(minRows, ...laid.map((l) => l.depth + 1));

  // Time domain: fits the run with some headroom and re-fits when the playhead gets close to the edge.
  const fit = (t: number, k: number) => Math.max(5, Math.round((t * k) / 5) * 5);
  const [autoEnd, setAutoEnd] = useState(() => fit(elapsed, 1.09));
  useEffect(() => setAutoEnd(fit(elapsed, 1.09)), [elapsed]);
  useEffect(() => {
    if (now > autoEnd * 0.95) setAutoEnd(fit(now, 1.26));
  }, [now, autoEnd]);

  const zoomed = zoomId ? laid.find((l) => l.span.id === zoomId) : undefined;
  const target: [number, number] = zoomed
    ? [zoomed.start, Math.max(zoomed.end, zoomed.start + 1) + (zoomed.live ? (zoomed.end - zoomed.start) * 0.08 : 0)]
    : [0, autoEnd];

  // Ease the visible domain towards the target (zoom and re-fit animate, ~0.5s).
  const [view, setView] = useState<[number, number]>(target);
  const targetRef = useRef(target);
  targetRef.current = target;
  useEffect(() => {
    const id = window.setInterval(() => {
      setView((v) => {
        const [a, b] = targetRef.current;
        if (Math.abs(v[0] - a) < 0.01 && Math.abs(v[1] - b) < 0.01) return v[0] === a && v[1] === b ? v : [a, b];
        const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
        const k = reduce ? 1 : 0.2;
        return [v[0] + (a - v[0]) * k, v[1] + (b - v[1]) * k];
      });
    }, 33);
    return () => window.clearInterval(id);
  }, []);

  const plotRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(732);
  useLayoutEffect(() => {
    const el = plotRef.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = width / (view[1] - view[0]);
  const x = (t: number) => (t - view[0]) * scale;

  const total = now - root.start || 1;
  const totalTokens = (tokens ?? 0) + extra * tokensPerSecond;
  const totalCost = (cost ?? 0) + extra * costPerSecond;
  const unit = metric === "tokens" ? totalTokens / total : metric === "cost" ? totalCost / total : 1;
  const formatMetric = (v: number) => (metric === "tokens" ? formatTokens(v) : metric === "cost" ? formatCost(v) : formatDuration(v));
  const valueOf = (l: Laid) => {
    if (metric === "tokens" && l.span.tokens !== undefined) return l.span.tokens;
    if (metric === "cost" && l.span.cost !== undefined) return l.span.cost;
    return (l.end - l.start) * unit;
  };

  const step = tickStep(target[1] - target[0]);
  const ticks: number[] = [];
  for (let t = Math.ceil(view[0] / step) * step; t <= view[1] + 0.001; t += step) ticks.push(t);

  const q = query.trim().toLowerCase();

  return (
    <div
      className={cn("w-[47.4375rem] max-w-full animate-[flame-in_0.5s_var(--ease-out-quint)_both] rounded-[0.875rem] border border-line bg-[#1c1c1e] text-[0.8125rem] leading-5", className)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && zoomId) setZoomId(null);
      }}
      {...props}
    >
      <style>{"@keyframes flame-in{from{opacity:0;filter:blur(6px)}to{opacity:1;filter:blur(0)}}"}</style>
      <div className="flex h-16 items-center justify-between border-b border-line px-4">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-medium leading-[1.125rem] text-fg">{title}</h3>
            {live && (
              <span className="inline-flex h-[1.0625rem] items-center gap-[0.3125rem] rounded-[0.25rem] bg-[#14324e] px-1.5 text-xs font-medium text-[#6db1f5]">
                <span aria-hidden className="size-[0.3125rem] animate-pulse-soft rounded-full bg-current" />
                {t.live}
              </span>
            )}
          </div>
          <p className="mt-px truncate text-xs leading-[1.0625rem] tracking-[0.01em] text-subtle tabular-nums">
            {formatDuration(now)}
            {tokens !== undefined && <> · {formatTokens(totalTokens)} {t.tokens}</>}
            {cost !== undefined && <> · {formatCost(totalCost)}</>}
          </p>
        </div>
        <ToggleGroup.Root
          type="single"
          value={metric}
          onValueChange={(v) => v && setMetric(v as FlameMetric)}
          aria-label={t.metric}
          className="flex h-7 shrink-0 items-center rounded-md bg-[#2c2c2e] p-0.5"
        >
          {(["time", "tokens", "cost"] as const).map((m) => (
            <ToggleGroup.Item
              key={m}
              value={m}
              className="h-6 w-[4.0625rem] rounded-[0.375rem] text-xs font-medium capitalize text-fg-soft transition-colors duration-150 hover:text-fg data-[state=on]:bg-[#1c1c1e] data-[state=on]:text-fg data-[state=on]:shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_1px_2px_rgb(0_0_0/0.4)]"
            >
              {t.metrics[m]}
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>

      <div className="flex h-[2.65625rem] items-center pl-[1.0625rem] pr-4">
        <nav aria-label={t.zoom} className="flex min-w-0 items-center text-[0.8125rem]">
          <button
            type="button"
            onClick={() => setZoomId(null)}
            aria-current={zoomed ? undefined : "page"}
            className="-ml-1 flex h-6 items-center gap-2 rounded-sm px-1 font-medium text-fg transition-colors duration-150 hover:bg-white/5"
          >
            <Play aria-hidden className="size-[0.6875rem] text-muted" strokeWidth={2} />
            {rootLabel}
          </button>
          {zoomed ? (
            <>
              <span aria-hidden className="mx-1.5 text-faint">/</span>
              <span aria-current="page" className="truncate font-medium text-fg-soft">{zoomed.span.label ?? t.kinds[zoomed.span.kind]}</span>
            </>
          ) : (
            <span className="ml-2.5 truncate text-xs text-subtle">{hint}</span>
          )}
        </nav>
        <label
          htmlFor={searchId}
          className="ml-auto flex h-7 w-[12.5rem] shrink-0 items-center gap-[0.4375rem] rounded-md bg-[#29292b] pl-[0.5625rem] pr-2 transition-shadow duration-150 focus-within:shadow-[0_0_0_1px_rgb(255_255_255/0.16)]"
        >
          <Search aria-hidden className="size-[0.875rem] shrink-0 text-muted" strokeWidth={1.75} />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={searchPlaceholder}
            className="h-full min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
      </div>

      <div
        ref={plotRef}
        role="group"
        aria-label={t.plot(typeof title === "string" ? title : t.run)}
        className="relative mx-3 mb-[0.8125rem] mt-[0.125rem] overflow-hidden border-l border-[#343437]"
        style={{ height: AXIS + rows * ROW + 21.5 }}
      >
        {ticks.map((t) => (
          <div key={`${step}-${t}`} aria-hidden className="absolute inset-y-0 animate-fade-in" style={{ left: x(t) - 1 }}>
            {t > view[0] + 0.001 && <div className="absolute inset-y-0 left-0 w-px bg-[#262628]" />}
            <span className="absolute left-[0.3125rem] top-0 whitespace-nowrap text-xs leading-[1.125rem] text-subtle tabular-nums">
              {t === 0 ? "0" : formatMetric(metric === "time" ? t : t * unit)}
            </span>
          </div>
        ))}

        {laid.map((l) => {
          const left = x(l.start) - 0.5;
          const w = Math.max(2.5, x(l.end) - x(l.start) - 3);
          if (left > width || left + w < 0) return null;
          const s = l.span;
          const showContent = w >= 40 && !!(s.label || s.icon);
          const showChip = s.kind === "agent" && w >= 140;
          const match = !q || (s.label ?? "").toLowerCase().includes(q);
          const value = formatMetric(valueOf(l));
          const name = s.label ?? t.kinds[s.kind];
          const kindName = t.kinds[s.kind];
          return (
            <button
              key={s.id}
              type="button"
              title={`${name} · ${value}`}
              aria-label={showContent ? undefined : `${name}, ${kindName}, ${value}${l.live ? `, ${t.running}` : ""}`}
              aria-description={showContent ? `${kindName}${l.live ? `, ${t.running}` : ""}` : undefined}
              onClick={() => {
                setZoomId(s.id === root.id ? null : s.id);
                onSpanSelect?.(s);
              }}
              className={cn(
                "absolute flex items-center overflow-hidden border text-left transition-[opacity,filter] duration-200 hover:brightness-125 focus-visible:z-10 focus-visible:outline-offset-0",
                w < 12 ? "rounded-[0.1875rem]" : "rounded-[0.3125rem]",
                kindStyle[s.kind],
                l.live && s.kind === "model" && "bg-linear-to-r from-[#2c2b45] to-[#3f3d6c]",
                l.live && s.kind === "agent" && "bg-linear-to-r from-[#2c2c2e] from-60% to-[#39393c]",
                q && !match && "opacity-25",
                q && match && "brightness-125",
              )}
              style={{ left, width: w, top: AXIS + l.depth * ROW, height: BAR }}
            >
              {showContent && (
                <span className="flex min-w-0 flex-1 items-center gap-[0.3125rem] pl-[0.3125rem] pr-1">
                  {s.kind === "agent" && s.glyph ? (
                    <PixelGlyph rows={s.glyph} pulse={l.live} />
                  ) : s.icon ? (
                    <span className="flex size-3 shrink-0 items-center justify-center [&_svg]:size-3">{s.icon}</span>
                  ) : null}
                  {s.label && <span className="truncate text-xs leading-[1.125rem]">{s.label}</span>}
                </span>
              )}
              {showChip && (
                <span className="mr-[0.125rem] shrink-0 rounded-[0.1875rem] bg-[#1d1d1f] px-[0.3125rem] text-xs leading-4 tracking-[0.02em] text-fg-soft/90 tabular-nums">
                  {value}
                </span>
              )}
            </button>
          );
        })}

        {live && x(now) >= 0 && x(now) <= width && (
          <div aria-hidden className="pointer-events-none absolute inset-y-0 w-px bg-[#4470d8]/80" style={{ left: x(now) - 0.5 }}>
            <span className="absolute -left-[0.125rem] top-[1.21875rem] size-[0.3125rem] rounded-full bg-[#4d84ea]" />
          </div>
        )}
      </div>
    </div>
  );
}
