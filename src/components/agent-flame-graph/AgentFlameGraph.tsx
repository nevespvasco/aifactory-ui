import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { Play, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type FlameSpanKind = "agent" | "model" | "tool" | "error" | "other";
export type FlameMetric = "time" | "tokens" | "cost";

export interface FlameSpan {
  /** Stable id. */
  id: string;
  /** Name shown inside the block when it is wide enough (and in its accessible name). */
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
  /** Model an agent runs on, shown in its details ("Agent · claude-opus-4.5"). Defaults to its first model call. */
  model?: string;
  /**
   * Tokens used by the span. Agents without it add up their children. When no span of the run has tokens,
   * blocks take their share of the run total by duration.
   */
  tokens?: number;
  /** Cost of the span (same rules as `tokens`). */
  cost?: number;
  /** Tokens added per second while the span runs (on top of `tokens`). */
  tokensPerSecond?: number;
  /** Cost added per second while the span runs (on top of `cost`). */
  costPerSecond?: number;
  /** Nested spans, drawn one row below. */
  children?: FlameSpan[];
}

/** Every UI text of the flame graph, so it can be translated. */
export interface AgentFlameGraphLabels {
  /** Badge shown while the run is live. */
  live: string;
  /** Accessible name of the metric switch. */
  metric: string;
  /** Names of the three metrics (button text, and the token and cost rows of the details). */
  metrics: Record<FlameMetric, string>;
  /** Accessible name of the zoom breadcrumb. */
  zoom: string;
  /** Default label of the root breadcrumb (when `rootLabel` is not set). */
  run: string;
  /** Default hint next to the breadcrumb (when `hint` is not set). */
  hint: string;
  /** Default placeholder of the search field (when `searchPlaceholder` is not set). */
  searchPlaceholder: string;
  /** Accessible name of the search field. */
  search: string;
  /** Unit after the token count ("136.2K tokens"). */
  tokens: string;
  /** Accessible name of the plot, from the run title and the current breadcrumb. */
  plot: (title: string, crumb?: string) => string;
  /** Names of the span kinds, used in accessible names and the details. */
  kinds: Record<FlameSpanKind, string>;
  /** Suffix of a running span's accessible name. */
  running: string;
  /** Suffix of a failed span's accessible name. */
  failed: string;
  /** Status shown in the details of a running span. */
  statusRunning: string;
  /** Status shown in the details of a failed span. */
  statusFailed: string;
  /** Status shown in the details of a finished span. */
  statusDone: string;
  /** Row of the details: the span's whole duration. */
  total: string;
  /** Row of the details: time not spent in child spans. */
  self: string;
  /** Accessible name of the details popover. */
  details: (name: string) => string;
}

export interface AgentFlameGraphProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "onSelect"> {
  /** Run title. */
  title: ReactNode;
  /** Root span of the run. */
  root: FlameSpan;
  /** Seconds elapsed in the run (the playhead). With `live` + `autoPlay` this is the starting value. */
  elapsed: number;
  /** Total tokens used so far (defaults to the root span's tokens). */
  tokens?: number;
  /** Total cost so far, in `currency` units (defaults to the root span's cost). */
  cost?: number;
  /** The run is still in progress: shows the Live badge and the playhead. */
  live?: boolean;
  /** Advance the playhead while `live`, one step every 100 ms. */
  autoPlay?: boolean;
  /** Run seconds per real second while playing. */
  playbackRate?: number;
  /** Tokens added per second to `tokens` while playing. */
  tokensPerSecond?: number;
  /** Cost added per second to `cost` while playing. */
  costPerSecond?: number;
  /** Controlled metric that sizes the blocks. */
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
  /** Id of the span whose details are open, `null` for none (controlled). */
  selectedId?: string | null;
  /** Initial open details when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called when the details open on another span or close. */
  onSelectedIdChange?: (selectedId: string | null) => void;
  /** Search text (controlled). */
  query?: string;
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
  /** Called when the search text changes. */
  onQueryChange?: (query: string) => void;
  /** Called when a block is clicked (the graph also zooms to it and opens its details). */
  onSpanSelect?: (span: FlameSpan) => void;
  /** ISO 4217 currency code of `cost`. */
  currency?: string;
  /** BCP 47 locale for money. Without it money uses `en-US` (the original look). */
  locale?: string;
  /** Formats every amount of money. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatCost?: (amount: number) => string;
  /** Formats every token count. Defaults to "136.2K". */
  formatTokens?: (tokens: number) => string;
  /** Formats every duration given in seconds. Defaults to "3.9s", "17s", "1m 35s". */
  formatDuration?: (seconds: number) => string;
  /** Minimum number of rows the plot reserves. */
  minRows?: number;
  /** Override any UI text. */
  labels?: Partial<AgentFlameGraphLabels>;
}

const ROW = 22;
const AXIS = 24;
const TICK_MS = 100;
const HEADROOM = 1.06;
const GROW = "cubic-bezier(0.32,0.72,0,1)";

const kindStyle: Record<FlameSpanKind, string> = {
  agent:
    "bg-[linear-gradient(rgb(255_255_255/0.07),rgb(255_255_255/0.07))] [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.14)] light:bg-[linear-gradient(rgb(0_0_0/0.043),rgb(0_0_0/0.043))] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.1)]",
  model:
    "bg-[linear-gradient(rgb(129_129_255/0.16),rgb(129_129_255/0.16))] [box-shadow:inset_0_0_0_0.5px_rgb(129_129_255/0.38)] text-[#b9b9ff] light:bg-[linear-gradient(rgb(91_91_214/0.1),rgb(91_91_214/0.1))] light:[box-shadow:inset_0_0_0_0.5px_rgb(91_91_214/0.3)] light:text-[#4a4ac2]",
  tool:
    "bg-[linear-gradient(rgb(56_178_224/0.13),rgb(56_178_224/0.13))] [box-shadow:inset_0_0_0_0.5px_rgb(56_178_224/0.36)] text-[#7fcdec] light:bg-[linear-gradient(rgb(0_123_172/0.086),rgb(0_123_172/0.086))] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_123_172/0.28)] light:text-[#007bac]",
  error:
    "bg-[linear-gradient(rgb(255_53_35/0.17),rgb(255_53_35/0.17))] [box-shadow:inset_0_0_0_0.5px_rgb(255_107_95/0.4)] text-[#ff8a7a] light:bg-[linear-gradient(rgb(245_43_0/0.094),rgb(245_43_0/0.094))] light:[box-shadow:inset_0_0_0_0.5px_rgb(215_36_0/0.34)] light:text-[rgb(215_36_0/0.855)]",
  other:
    "bg-[linear-gradient(rgb(255_255_255/0.07),rgb(255_255_255/0.07))] [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.14)] text-white/62 light:bg-[linear-gradient(rgb(0_0_0/0.043),rgb(0_0_0/0.043))] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.1)]",
};

const defaultLabels: AgentFlameGraphLabels = {
  live: "Live",
  metric: "Size blocks by",
  metrics: { time: "Time", tokens: "Tokens", cost: "Cost" },
  zoom: "Zoom",
  run: "Run",
  hint: "Click a block to zoom in",
  searchPlaceholder: "Search",
  search: "Search blocks",
  tokens: "tokens",
  plot: (title, crumb = "Run") => `${title} – ${crumb}`,
  kinds: { agent: "Agent", model: "LLM call", tool: "Tool call", error: "Tool call", other: "Span" },
  running: "running",
  failed: "failed",
  statusRunning: "Running",
  statusFailed: "Failed",
  statusDone: "Done",
  total: "Total",
  self: "Self",
  details: (name) => `${name} details`,
};

const defaultFormatDuration = (s: number) => {
  if (s < 10) return `${Math.max(0, s).toFixed(1)}s`;
  const t = Math.round(s);
  if (t < 60) return `${t}s`;
  const m = Math.floor(t / 60);
  const r = t % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
};
const defaultFormatTokens = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1).replace(/\.0$/, "")}K` : `${Math.round(n)}`);

const TIME_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
const timeStep = (span: number) => TIME_STEPS.find((s) => span / s <= 7) ?? 7200;
const valueStep = (span: number) => {
  for (let p = Math.pow(10, Math.floor(Math.log10(Math.max(span, 1e-9)) - 1)); ; p *= 10)
    for (const m of [1, 2, 5]) if (span / (m * p) <= 7) return m * p;
};
const NICE = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];
const niceCeil = (v: number) => {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  return (NICE.find((n) => n * p >= v - 1e-9) ?? 10) * p;
};

/** 12px pixel-dot avatar for agent spans; cells blink in a diagonal wave while the agent runs. */
function PixelGlyph({ rows, pulse }: { rows: string[]; pulse?: boolean }) {
  const grid = [...Array(3 - Math.min(3, rows.length)).fill("000"), ...rows.slice(-3)];
  return (
    <span aria-hidden className="relative size-3 shrink-0">
      {grid.flatMap((row, r) =>
        [...row.padEnd(3, "0")].slice(0, 3).map((c, x) =>
          c === "0" ? null : (
            <i
              key={`${x}-${r}`}
              className={cn(
                "absolute size-[3px] rounded-[1px] bg-[#4d8dff]/85 light:bg-[rgb(0_96_226/0.78)]",
                c === "." && "opacity-40",
                pulse && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]",
              )}
              style={{ left: x * 4.5, top: r * 4.5, animationDelay: pulse ? `${(x + r) * 0.12}s` : undefined }}
            />
          ),
        ),
      )}
    </span>
  );
}

interface Node {
  span: FlameSpan;
  depth: number;
  start: number;
  end: number;
  live: boolean;
  tokens?: number;
  cost?: number;
  children: Node[];
  parent?: Node;
  x0: number;
  x1: number;
}

/**
 * Flame graph of an agent run: nested agents, model calls and tool calls on a time axis, with a live
 * playhead, a metric switch that resizes the blocks, search, click-to-zoom and span details.
 */
export function AgentFlameGraph({
  title,
  root,
  elapsed,
  tokens,
  cost,
  live = false,
  autoPlay = true,
  playbackRate = 1,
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
  selectedId: selectedIdProp,
  defaultSelectedId = null,
  onSelectedIdChange,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  onSpanSelect,
  minRows = 10,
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
  const [selectedId, setSelectedId] = useControllableState<string | null>({
    value: selectedIdProp,
    defaultValue: defaultSelectedId,
    onChange: onSelectedIdChange,
  });
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original output);
  // grouping stays off in that case because the original `toFixed(2)` never grouped.
  const formatCost =
    formatCostProp ??
    ((n: number) => {
      const digits = n > 0 && n < 0.01 ? 3 : 2;
      return new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
        useGrouping: locale !== undefined,
      }).format(n);
    });

  // Playhead: one step every 100 ms while live (timers, so it also advances in background tabs).
  const [extra, setExtra] = useState(0);
  useEffect(() => {
    setExtra(0);
    if (!live || !autoPlay) return;
    const id = window.setInterval(() => setExtra((e) => e + (TICK_MS / 1000) * playbackRate), TICK_MS);
    return () => window.clearInterval(id);
  }, [live, autoPlay, elapsed, playbackRate]);
  const now = elapsed + extra;

  // Labels fade in once mounted; a block shows once it has width.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const { nodes, top } = useMemo(() => {
    const out: Node[] = [];
    const walk = (s: FlameSpan, depth: number, parent?: Node): Node | null => {
      if (s.start > now) return null;
      const end = Math.min(s.end ?? now, now);
      const n: Node = { span: s, depth, start: s.start, end, live: live && (s.end === undefined || s.end > now), children: [], parent, x0: 0, x1: 0 };
      out.push(n);
      for (const c of s.children ?? []) {
        const k = walk(c, depth + 1, n);
        if (k) n.children.push(k);
      }
      // A running span with a known end has used its share so far; an open one adds its rate.
      const share = live && s.end !== undefined && s.end > now ? Math.max(0, now - s.start) / Math.max(1e-9, s.end - s.start) : 1;
      const own = (base: number | undefined, rate: number | undefined) =>
        base === undefined && !rate ? undefined : (base ?? 0) * share + (rate ?? 0) * Math.max(0, end - s.start);
      const sum = (key: "tokens" | "cost") =>
        n.children.some((c) => c[key] !== undefined) ? n.children.reduce((a, c) => a + (c[key] ?? 0), 0) : undefined;
      n.tokens = own(s.tokens, s.tokensPerSecond) ?? sum("tokens");
      n.cost = own(s.cost, s.costPerSecond) ?? sum("cost");
      return n;
    };
    const top = walk(root, 0);
    return { nodes: out, top };
  }, [root, now, live]);
  const rows = Math.max(minRows, ...nodes.map((n) => n.depth + 1));

  const runTime = top ? top.end - top.start || 1 : 1;
  const totalTokens = tokens !== undefined ? tokens + extra * tokensPerSecond : top?.tokens;
  const totalCost = cost !== undefined ? cost + extra * costPerSecond : top?.cost;
  const valueOf = (n: Node, m: FlameMetric) => {
    if (m === "time") return n.end - n.start;
    const v = m === "tokens" ? n.tokens : n.cost;
    if (v !== undefined) return v;
    if ((m === "tokens" ? top?.tokens : top?.cost) !== undefined) return 0;
    const total = m === "tokens" ? totalTokens : totalCost;
    return total === undefined ? 0 : ((n.end - n.start) / runTime) * total;
  };

  // Layout in metric units: time puts blocks where they ran, tokens and cost pack children left to right.
  if (top) {
    if (metric === "time") for (const n of nodes) [n.x0, n.x1] = [n.start, n.end];
    else {
      const place = (n: Node, x: number) => {
        n.x0 = x;
        n.x1 = x + valueOf(n, metric);
        let c = x;
        for (const k of n.children) {
          place(k, c);
          c = k.x1;
        }
      };
      place(top, 0);
    }
  }

  const zoomed = zoomId ? nodes.find((n) => n.span.id === zoomId) : undefined;
  const fullEnd = niceCeil(((top?.x1 ?? 1) - (top?.x0 ?? 0)) * HEADROOM);
  const domain: [number, number] = zoomed
    ? [zoomed.x0, Math.max(zoomed.x1 + (zoomed.live && metric === "time" ? (zoomed.x1 - zoomed.x0) * 0.08 : 0), zoomed.x0 + 1e-6)]
    : [top?.x0 ?? 0, (top?.x0 ?? 0) + fullEnd];

  // A change of domain (re-fit, zoom, metric) moves every block with the long ease, also the running ones.
  const domainKey = `${metric}:${domain[0].toFixed(6)}:${domain[1].toFixed(6)}`;
  const [moving, setMoving] = useState(false);
  const lastDomain = useRef(domainKey);
  useEffect(() => {
    if (lastDomain.current === domainKey) return;
    lastDomain.current = domainKey;
    setMoving(true);
    const id = window.setTimeout(() => setMoving(false), 450);
    return () => window.clearTimeout(id);
  }, [domainKey]);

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

  const scale = width / (domain[1] - domain[0]);
  const x = (v: number) => (v - domain[0]) * scale;

  const formatValue = (v: number, m: FlameMetric) => (m === "tokens" ? formatTokens(v) : m === "cost" ? formatCost(v) : formatDuration(v));
  const tickLabel = (v: number) => {
    if (Math.abs(v) < 1e-9) return "0";
    if (metric === "time" && formatDuration === defaultFormatDuration && Number.isInteger(v) && v < 10) return `${v}s`;
    return formatValue(v, metric);
  };
  const step = metric === "time" ? timeStep(domain[1] - domain[0]) : valueStep(domain[1] - domain[0]);
  const ticks: number[] = [];
  for (let v = Math.ceil(domain[0] / step - 1e-9) * step; v < domain[1] - 1e-9; v += step) ticks.push(+v.toFixed(9));

  const q = query.trim().toLowerCase();
  const nameOf = (s: FlameSpan) => s.label ?? t.kinds[s.kind];
  const crumb = zoomed ? nameOf(zoomed.span) : rootLabel;
  const titleText = typeof title === "string" ? title : rootLabel;
  const ariaOf = (n: Node) => {
    const s = n.span;
    const parts = [nameOf(s), t.kinds[s.kind]];
    if (n.live) parts.push(t.running);
    if (s.kind === "error") parts.push(t.failed);
    parts.push(formatDuration(n.end - n.start));
    if (n.tokens !== undefined) parts.push(`${formatTokens(n.tokens)} ${t.tokens}`);
    if (n.cost !== undefined) parts.push(formatCost(n.cost));
    return parts.join(", ");
  };

  // Details popover: anchored at the pointer, under the clicked block.
  const [anchorX, setAnchorX] = useState(0);
  const selected = selectedId ? nodes.find((n) => n.span.id === selectedId) : undefined;
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!selectedId) return;
    const close = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (el?.closest?.("[data-flame-block],[data-flame-details]") && rootRef.current?.contains(el)) return;
      setSelectedId(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [selectedId, setSelectedId]);

  const choose = (n: Node, ax: number) => {
    setAnchorX(ax);
    setZoomId(n.span.id === root.id ? null : n.span.id);
    setSelectedId(n.span.id);
    onSpanSelect?.(n.span);
  };

  // Roving focus over the blocks: arrows walk siblings and levels, Enter opens.
  const [focusId, setFocusId] = useState<string | null>(null);
  const blockRefs = useRef(new Map<string, HTMLDivElement>());
  const onBlockKey = (e: KeyboardEvent<HTMLDivElement>, n: Node) => {
    const siblings = n.parent?.children ?? [n];
    const i = siblings.indexOf(n);
    const go = (m?: Node) => {
      if (!m) return;
      e.preventDefault();
      setFocusId(m.span.id);
      blockRefs.current.get(m.span.id)?.focus();
    };
    if (e.key === "ArrowRight") go(siblings[i + 1]);
    else if (e.key === "ArrowLeft") go(siblings[i - 1]);
    else if (e.key === "ArrowDown") go(n.children[0]);
    else if (e.key === "ArrowUp") go(n.parent);
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      choose(n, x(n.x0) + Math.max(0, x(n.x1) - x(n.x0)) / 2);
    }
  };
  const tabId = focusId && nodes.some((n) => n.span.id === focusId) ? focusId : top?.span.id;

  const metrics: FlameMetric[] = ["time", "tokens", "cost"];
  const metricIndex = metrics.indexOf(metric);
  const metricRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selfOf = (n: Node) => {
    const covered = n.children.reduce((a, c) => a + (c.end - c.start), 0);
    return Math.max(0, n.end - n.start - covered);
  };
  const modelOf = (n: Node) => n.span.model ?? (n.span.kind === "agent" ? n.children.find((c) => c.span.kind === "model")?.span.label : undefined);

  return (
    <div
      ref={rootRef}
      className={cn("@container w-[756px] max-w-full rounded-[14px] bg-card ring-card", className)}
      onKeyDown={(e) => {
        if (e.key !== "Escape") return;
        if (selectedId) setSelectedId(null);
        else if (zoomId) setZoomId(null);
      }}
      {...props}
    >
      <style href="ui-agent-flame-graph" precedence="default">
        {
          "@keyframes ui-agent-flame-graph-crumb{from{opacity:0;transform:translateX(-4px)}}@keyframes ui-agent-flame-graph-tip{from{opacity:0;transform:translateY(-4px) scale(0.97)}}@keyframes ui-agent-flame-graph-sweep{from{opacity:1;transform:translateX(-100%)}to{opacity:1;transform:translateX(100%)}}@keyframes ui-agent-flame-graph-glow{from{opacity:1}to{opacity:0}}"
        }
      </style>
      <div className="flex min-h-16 items-center gap-4 px-4 py-3.5 @max-[520px]:flex-wrap">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-[13px] font-medium leading-5 text-white/92 light:text-black/88">{title}</h3>
            {live && (
              <span className="inline-flex h-[18px] shrink-0 items-center gap-[5px] rounded-[4px] bg-[#0077ff]/23 px-1.5 text-xs font-medium leading-4 text-[#70b8ff] light:bg-[rgb(0_143_245/0.098)] light:text-[rgb(0_109_203/0.95)]">
                <span aria-hidden className="size-1.5 animate-[ui-pulse_1.4s_ease-in-out_infinite] rounded-[50%] bg-current" />
                {t.live}
              </span>
            )}
          </div>
          <span
            className={cn(
              "block truncate text-xs leading-4 text-white/50 light:text-black/60 tabular-nums",
              live &&
                "animate-[ui-shine_1.4s_linear_infinite] bg-[linear-gradient(90deg,rgb(255_255_255/0.45)_0%,rgb(255_255_255/0.45)_44%,rgb(255_255_255/0.75)_50%,rgb(255_255_255/0.45)_56%,rgb(255_255_255/0.45)_100%)] bg-[length:200%_100%] bg-clip-text [-webkit-text-fill-color:transparent] light:bg-[linear-gradient(90deg,rgb(0_0_0/0.45)_0%,rgb(0_0_0/0.45)_44%,rgb(0_0_0/0.75)_50%,rgb(0_0_0/0.45)_56%,rgb(0_0_0/0.45)_100%)]",
            )}
          >
            {formatDuration(now)}
            {totalTokens !== undefined && <> · {formatTokens(totalTokens)} {t.tokens}</>}
            {totalCost !== undefined && <> · {formatCost(totalCost)}</>}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label={t.metric}
          className="relative flex h-7 w-[200px] shrink-0 rounded-[8px] bg-white/7 p-0.5"
        >
          <span
            aria-hidden
            className="absolute left-0.5 top-0.5 h-6 w-[calc((100%-4px)/3)] rounded-[6px] bg-card ring-card light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.1)] transition-transform duration-320 ease-[cubic-bezier(0.32,0.72,0,1)]"
            style={{ transform: `translateX(${metricIndex * 100}%)` }}
          />
          {metrics.map((m, i) => (
            <button
              key={m}
              ref={(el) => {
                metricRefs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={metric === m}
              tabIndex={metric === m ? 0 : -1}
              onClick={() => setMetric(m)}
              onKeyDown={(e) => {
                const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                const next = (i + d + metrics.length) % metrics.length;
                setMetric(metrics[next]);
                metricRefs.current[next]?.focus();
              }}
              className="relative h-6 flex-1 rounded-md text-xs font-medium leading-4 text-white/62 transition-colors duration-160 hover:text-white/88 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-white/30 aria-checked:text-white/88"
            >
              {t.metrics[m]}
            </button>
          ))}
        </div>
      </div>
      <span aria-hidden className="block h-[0.5px] bg-white/8" />

      <div className="flex h-11 items-center gap-3 pl-2.5 pr-4">
        <nav aria-label={t.zoom} className="flex min-w-0 flex-1 items-center">
          <span className="flex shrink-0 animate-[ui-agent-flame-graph-crumb_0.26s_cubic-bezier(0.32,0.72,0,1)_both]">
            <button
              type="button"
              onClick={() => setZoomId(null)}
              aria-current={zoomed ? undefined : "page"}
              className="flex h-6 items-center gap-[7px] rounded-md pl-[7px] pr-1.5 text-[13px] font-medium leading-5 text-white/92 light:text-black/88 focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-white/30"
            >
              <Play aria-hidden className="size-3 text-white/50" strokeWidth={2} />
              <span>{rootLabel}</span>
            </button>
          </span>
          {zoomed ? (
            <>
              <span aria-hidden className="mx-1 text-xs text-white/50 light:text-black/60">/</span>
              <span aria-current="page" className="truncate text-[13px] font-medium leading-5 text-white/62">
                {nameOf(zoomed.span)}
              </span>
            </>
          ) : (
            <span key="hint" className="ml-2 animate-[ui-agent-flame-graph-crumb_0.26s_ease_both] truncate text-xs leading-4 text-white/50 light:text-black/60">
              {hint}
            </span>
          )}
        </nav>
        <label
          htmlFor={searchId}
          className="flex h-7 w-[200px] shrink-0 items-center gap-[7px] rounded-[6px] bg-white/6 pl-[9px] pr-1 [box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0)] transition-[background-color,box-shadow] duration-160 focus-within:bg-card focus-within:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.24)] @max-[520px]:w-36"
        >
          <Search aria-hidden className="size-3.5 shrink-0 text-white/50" strokeWidth={1.75} />
          <input
            id={searchId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={searchPlaceholder}
            aria-label={t.search}
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-white/92 outline-none placeholder:text-white/50 [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
      </div>

      <div ref={plotRef} className="relative mx-3 mb-3.5" style={{ height: AXIS + rows * ROW }}>
        {ticks.map((v, i) => (
          <span
            key={`${metric}-${v}`}
            aria-hidden
            className={cn("absolute inset-y-0 left-0 w-[0.5px] animate-[ui-fade_0.32s_ease_both]", i === 0 && v === domain[0] ? "bg-white/12" : "bg-white/5")}
            style={{ transform: `translateX(${x(v)}px)` }}
          >
            <span className="absolute left-[5px] top-0.5 whitespace-nowrap text-xs leading-4 text-white/50 light:text-black/60 tabular-nums">{tickLabel(v)}</span>
          </span>
        ))}

        {live && metric === "time" && x(now) >= 0 && x(now) <= width && (
          <span
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 z-10 w-px bg-[#4d8dff]/60 transition-transform duration-140 ease-linear after:absolute after:left-[-2px] after:top-[19px] after:size-[5px] after:rounded-full after:bg-[#4d8dff] light:bg-[rgb(0_96_226/0.5)] light:after:bg-[rgb(0_96_226)]"
            style={{ transform: `translateX(${x(now)}px)` }}
          />
        )}

        <div
          role="tree"
          aria-label={t.plot(titleText, crumb)}
          className="absolute inset-x-0 bottom-0 overflow-hidden"
          style={{ top: AXIS }}
        >
          {nodes.map((n) => {
            const s = n.span;
            const left = x(n.x0);
            const raw = Math.max(0, (n.x1 - n.x0) * scale);
            const w = raw > 3 ? raw - 1 : raw;
            const showContent = w >= 40 && !!(s.label || s.icon || s.glyph);
            const chipValue = metric === "time" ? n.end - n.start : metric === "tokens" ? n.tokens : n.cost;
            const showChip = w >= 160;
            const match = !q || nameOf(s).toLowerCase().includes(q);
            const isSelected = selectedId === s.id;
            const widthEase = n.live && !moving ? "0.14s linear" : `0.45s ${GROW}`;
            return (
              <div
                key={s.id}
                ref={(el) => {
                  if (el) blockRefs.current.set(s.id, el);
                  else blockRefs.current.delete(s.id);
                }}
                role="treeitem"
                aria-level={n.depth + 1}
                aria-selected={isSelected}
                aria-label={ariaOf(n)}
                tabIndex={tabId === s.id ? 0 : -1}
                data-flame-block=""
                onFocus={() => setFocusId(s.id)}
                onClick={(e) => {
                  const box = plotRef.current?.getBoundingClientRect();
                  choose(n, box ? e.clientX - box.left : left + w / 2);
                }}
                onKeyDown={(e) => onBlockKey(e, n)}
                className={cn(
                  "absolute left-0 top-px h-5 cursor-pointer overflow-hidden rounded-[4px] bg-card outline-none",
                  "hover:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.32)] focus-visible:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.5)] light:hover:[box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.3)]",
                  kindStyle[s.kind],
                  isSelected && "[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.32)] light:[box-shadow:inset_0_0_0_1px_rgb(0_0_0/0.3)]",
                  "animate-[ui-grow-x_0.56s_cubic-bezier(0.32,0.72,0,1)_backwards]",
                  raw < 1 && "opacity-0",
                  n.live &&
                    "before:pointer-events-none before:absolute before:inset-0 before:animate-[ui-agent-flame-graph-sweep_0.56s_cubic-bezier(0.32,0.72,0,1)_backwards] before:bg-[linear-gradient(90deg,transparent,rgb(77_141_255/0.22),transparent)] before:opacity-0 after:pointer-events-none after:absolute after:inset-0 after:animate-[ui-agent-flame-graph-glow_0.56s_cubic-bezier(0.32,0.72,0,1)_backwards] after:rounded-[4px] after:opacity-0 after:[box-shadow:inset_0_0_0_1px_rgb(77_141_255/0.6)]",
                  q && !match && "opacity-25",
                )}
                style={{
                  width: w,
                  transform: `translate(${left}px, ${n.depth * ROW}px)`,
                  transition: `transform 0.45s ${GROW}, width ${widthEase}, box-shadow 0.16s ease, opacity 0.24s ease`,
                }}
              >
                {(s.label || s.icon || s.glyph) && (
                  <span
                    className={cn(
                      "absolute inset-y-0 left-0 flex min-w-0 items-center gap-[5px] pl-1.5 pr-1 transition-opacity duration-160",
                      mounted && showContent ? "opacity-100" : "opacity-0",
                    )}
                    style={{ width: w }}
                  >
                    {s.kind === "agent" && s.glyph ? (
                      <PixelGlyph rows={s.glyph} pulse={n.live} />
                    ) : s.icon ? (
                      <span aria-hidden className="flex size-3 shrink-0 items-center justify-center [&_svg]:size-3">
                        {s.icon}
                      </span>
                    ) : null}
                    {s.label && (
                      <span
                        className={cn(
                          "min-w-0 truncate text-xs leading-4",
                          s.kind === "agent" ? "font-medium text-white/82 light:text-black/78" : s.kind === "other" ? "text-white/62" : undefined,
                        )}
                      >
                        {s.label}
                      </span>
                    )}
                  </span>
                )}
                {chipValue !== undefined && (
                  <span
                    aria-hidden
                    // Generated content: the value repeats the accessible name, so it is not part of the visible label text.
                    data-value={formatValue(chipValue, metric)}
                    className={cn(
                      "absolute right-0.5 top-0.5 h-4 whitespace-nowrap rounded-[2px] bg-card px-1 text-xs leading-4 text-white/62 tabular-nums after:content-[attr(data-value)]",
                      !showChip && "hidden",
                    )}
                  />
                )}
              </div>
            );
          })}
        </div>

        {selected && (
          <div
            role="dialog"
            aria-label={t.details(nameOf(selected.span))}
            data-flame-details=""
            className="absolute z-20 w-[280px] max-w-full animate-[ui-agent-flame-graph-tip_0.16s_cubic-bezier(0.32,0.72,0,1)_both] rounded-[10px] bg-card p-3 shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_8px_24px_rgb(0_0_0/0.45)] light:shadow-[0_0_0_0.5px_rgb(0_0_0/0.1),0_8px_24px_rgb(0_0_0/0.12)]"
            style={{
              left: Math.max(0, Math.min(width - 280, anchorX - 136)),
              top: AXIS + 1 + selected.depth * ROW + 27.5,
            }}
          >
            <div className="flex items-center gap-2">
              {selected.span.kind === "agent" && selected.span.glyph ? (
                <PixelGlyph rows={selected.span.glyph} pulse={selected.live} />
              ) : selected.span.icon ? (
                <span aria-hidden className="flex size-3 shrink-0 items-center justify-center [&_svg]:size-3">
                  {selected.span.icon}
                </span>
              ) : null}
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium leading-5 text-white/92">{nameOf(selected.span)}</span>
              <span
                className={cn(
                  "shrink-0 rounded-[4px] px-1.5 text-xs font-medium leading-[18px]",
                  selected.live
                    ? "bg-[#0077ff]/23 text-[#70b8ff] light:bg-[rgb(0_143_245/0.098)] light:text-[rgb(0_109_203/0.95)]"
                    : selected.span.kind === "error"
                      ? "bg-[#ff3523]/17 text-[#ff8a7a] light:bg-[rgb(245_43_0/0.094)] light:text-[rgb(215_36_0/0.855)]"
                      : "bg-white/7 text-white/62",
                )}
              >
                {selected.live ? t.statusRunning : selected.span.kind === "error" ? t.statusFailed : t.statusDone}
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs leading-4 text-white/50 light:text-black/60">
              {t.kinds[selected.span.kind]}
              {modelOf(selected) && ` · ${modelOf(selected)}`}
            </p>
            <span aria-hidden className="my-2.5 block h-[0.5px] bg-white/8" />
            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs leading-[18px] tabular-nums">
              <dt className="text-white/50 light:text-black/60">{t.total}</dt>
              <dd className="text-right text-white/82">{formatDuration(selected.end - selected.start)}</dd>
              <dt className="text-white/50 light:text-black/60">{t.self}</dt>
              <dd className="flex justify-end gap-1 text-white/82">
                <span>{formatDuration(selfOf(selected))}</span>
                <span className="text-white/50 light:text-black/60">{`· ${Math.round((selfOf(selected) / Math.max(1e-9, selected.end - selected.start)) * 100)}%`}</span>
              </dd>
              {selected.tokens !== undefined && (
                <>
                  <dt className="text-white/50 light:text-black/60">{t.metrics.tokens}</dt>
                  <dd className="text-right text-white/82">{formatTokens(selected.tokens)}</dd>
                </>
              )}
              {selected.cost !== undefined && (
                <>
                  <dt className="text-white/50 light:text-black/60">{t.metrics.cost}</dt>
                  <dd className="text-right text-white/82">{formatCost(selected.cost)}</dd>
                </>
              )}
            </dl>
          </div>
        )}
      </div>
    </div>
  );
}
