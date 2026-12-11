import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ToggleGroup } from "radix-ui";
import { motion, useReducedMotion } from "motion/react";
import { ArrowLeftRight, ChevronUp, CircleX, Clock, Database, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ToolCallKind = "llm" | "tool";
export type ToolCallFilter = "all" | "llm" | "tools" | "errors" | "retries";
export type ToolCallSort = "asc" | "desc";

export interface ToolCallAgent {
  /** Display name, e.g. "Coder". */
  name: string;
  /** Glyph colour. */
  color: string;
  /** 3x3 dot glyph as 9 opacities (row-major, 0 hides a dot). */
  glyph: number[];
}

export interface NetworkToolCall {
  /** Stable id. */
  id: string;
  /** Tool or model name, e.g. "github.search_code". */
  name: string;
  /** Arguments / prompt summary shown dimmed after the name. */
  detail?: string;
  /** Provider glyph shown in the tile before the name. */
  icon?: ReactNode;
  /** Model call or tool call. */
  kind: ToolCallKind;
  /** Key into `agents`. */
  agent: string;
  /** Start, in session seconds. */
  start: number;
  /** Duration in seconds; the call runs while `start <= time < start + duration`. */
  duration: number;
  /** Response size in bytes (tools). Shown once the call finishes. */
  size?: number;
  /** Final token count (model calls). */
  tokens?: number;
  /** Token count at the start of the call; streams up to `tokens` while running. */
  startTokens?: number;
  /** Time to first token in seconds; drawn hatched at the start of model bars. */
  ttft?: number;
  /** Outcome once finished. */
  status?: "ok" | "error";
  /** Short error badge, e.g. "exit 1". */
  errorLabel?: string;
  /** Marks the call as a retry (counted under "Retries"). */
  retry?: boolean;
  /** Overview lane; packed automatically when omitted. */
  lane?: number;
}

/** Every UI text of the network. Entries that carry values are functions; numbers go through the `formatX` props first. */
export interface ToolCallsNetworkLabels {
  /** Accessible name of the filter tabs. */
  filterByType: string;
  /** Tab names by filter. */
  tabs: Record<ToolCallFilter, string>;
  /** Placeholder and accessible name of the search box. */
  filterCalls: string;
  /** Accessible name of the overview strip; `elapsed` is the formatted session clock. */
  overview: (elapsed: string) => string;
  /** Accessible name of the table. */
  table: string;
  columnName: string;
  columnAgent: string;
  columnSize: string;
  columnTime: string;
  columnWaterfall: string;
  /** Accessible name of a row: the call's name and detail, then this status. */
  status: { running: string; failed: string; done: string };
  /** Accessible name of a row, e.g. "github.search_code query, running". */
  row: (call: NetworkToolCall, status: string) => string;
  /** Size cell of a model call, e.g. "1.2K tok"; `tokens` is already formatted. */
  tokensShort: (tokens: string) => string;
  /** Size cell of a call without a size yet. */
  noSize: string;
  /** Footer: calls so far, e.g. "12 calls". */
  calls: (count: number) => ReactNode;
  /** Footer: failed calls, e.g. "1 failed". */
  failed: (count: number) => ReactNode;
  /** Footer: token total, e.g. "8.4K tokens"; `tokens` is already formatted. */
  tokens: (tokens: string) => ReactNode;
  /** Badge shown while the session plays. */
  live: string;
}

const defaultLabels: ToolCallsNetworkLabels = {
  filterByType: "Filter calls by type",
  tabs: { all: "All", llm: "LLM", tools: "Tools", errors: "Errors", retries: "Retries" },
  filterCalls: "Filter calls",
  overview: (elapsed) => `Session overview, ${elapsed} elapsed`,
  table: "Tool calls",
  columnName: "Name",
  columnAgent: "Agent",
  columnSize: "Size",
  columnTime: "Time",
  columnWaterfall: "Waterfall",
  status: { running: "running", failed: "failed", done: "done" },
  row: (c, status) => `${c.name}${c.detail ? ` ${c.detail}` : ""}, ${status}`,
  tokensShort: (tokens) => `${tokens} tok`,
  noSize: "–",
  calls: (n) => <>{n} calls</>,
  failed: (n) => <>{n} failed</>,
  tokens: (tokens) => <>{tokens} tokens</>,
  live: "Live",
};

export interface ToolCallsNetworkProps extends HTMLAttributes<HTMLDivElement> {
  /** All calls of the session (future calls stay hidden until `time` reaches their start). */
  calls: NetworkToolCall[];
  /** Agents keyed by `NetworkToolCall.agent`. */
  agents: Record<string, ToolCallAgent>;
  /** Controlled session clock in seconds. */
  time?: number;
  /** Initial session clock when uncontrolled. */
  defaultTime?: number;
  /** Advance the clock in real time until `endTime`. */
  autoPlay?: boolean;
  /** Session seconds per real second while playing. */
  speed?: number;
  /** Where playback stops (defaults to the last call's end). */
  endTime?: number;
  /** Show the "Live" badge. Defaults to true while playing. */
  live?: boolean;
  /** Seconds covered by the overview strip. */
  overviewDuration?: number;
  /** Seconds visible in the waterfall (the overview brush). */
  windowDuration?: number;
  /** Seconds of headroom after "now" at the right of the waterfall. */
  windowLead?: number;
  /** Rows visible before the list scrolls. */
  visibleRows?: number;
  /** Controlled filter tab. */
  filter?: ToolCallFilter;
  /** Initial filter tab. */
  defaultFilter?: ToolCallFilter;
  /** Called when the filter tab changes. */
  onFilterChange?: (filter: ToolCallFilter) => void;
  /** Controlled search query. */
  query?: string;
  /** Initial search query when uncontrolled. */
  defaultQuery?: string;
  /** Called when the search query changes. */
  onQueryChange?: (query: string) => void;
  /** Controlled waterfall sort direction. */
  sort?: ToolCallSort;
  /** Initial sort direction when uncontrolled. */
  defaultSort?: ToolCallSort;
  /** Called when the waterfall sort direction changes. */
  onSortChange?: (sort: ToolCallSort) => void;
  /** Called when a row is activated (click / Enter). */
  onCallSelect?: (call: NetworkToolCall) => void;
  /** Called on every clock tick while playing. */
  onTimeChange?: (time: number) => void;
  /** Formats the duration of a call (default "320ms", "2.4s", "18s"). */
  formatDuration?: (seconds: number) => string;
  /** Formats a response size in bytes (default "1.2 KB"). */
  formatSize?: (bytes: number) => string;
  /** Formats a token count (default "1.2K"). */
  formatTokens?: (tokens: number) => string;
  /** Formats the session clock in the footer and the overview name (default "1m 05s"). */
  formatClock?: (seconds: number) => string;
  /** Formats a tick of the overview strip (default "15s", "1m 30s"). */
  formatTick?: (seconds: number) => string;
  /** Override any UI text. */
  labels?: Partial<ToolCallsNetworkLabels>;
}

/* ---------- formatting ---------- */

const trimZero = (s: string) => s.replace(/\.0$/, "");
export function formatCallDuration(s: number) {
  if (s < 1) return `${Math.max(50, Math.round((s * 1000) / 50) * 50)}ms`;
  if (s < 10) return `${s.toFixed(1)}s`;
  return `${Math.round(s)}s`;
}
const defaultFormatTokens = (n: number) => (n < 1000 ? `${Math.round(n)}` : `${trimZero((n / 1000).toFixed(1))}K`);
function defaultFormatSize(b: number) {
  if (b < 1000) return `${Math.round(b)} B`;
  const kb = b / 1000;
  return `${kb < 100 ? kb.toFixed(1) : Math.round(kb)} KB`;
}
function defaultFormatClock(s: number) {
  const t = Math.round(s);
  if (t < 60) return `${t}s`;
  return `${Math.floor(t / 60)}m ${String(t % 60).padStart(2, "0")}s`;
}
function defaultFormatTick(s: number) {
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? `${m}m ${r}s` : `${m}m`;
}

/* ---------- derived state ---------- */

type Phase = "running" | "done" | "error";
interface LiveCall extends NetworkToolCall {
  phase: Phase;
  elapsed: number;
  liveTokens?: number;
  lane: number;
}

const LANE_GAP = 0.55;

function packLanes(calls: NetworkToolCall[]) {
  const ends: number[] = [];
  const lanes = new Map<string, number>();
  for (const c of [...calls].sort((a, b) => a.start - b.start)) {
    let lane = c.lane ?? ends.findIndex((e) => e + LANE_GAP <= c.start);
    if (lane < 0) lane = ends.length;
    ends[lane] = Math.max(ends[lane] ?? 0, c.start + c.duration);
    lanes.set(c.id, lane);
  }
  return lanes;
}

const BAR = {
  llm: { fill: "#2c2d42", stroke: "#4a4a74", hatch: "#5d5d92", strip: "#555889" },
  tool: { fill: "#243338", stroke: "#3b5e66", hatch: "#3b5e66", strip: "#3e6c76" },
  error: { fill: "#42201f", stroke: "#7a3f3a", hatch: "#7a3f3a", strip: "#9a4f4a" },
};

/* ---------- pieces ---------- */

function AgentGlyph({ agent }: { agent: ToolCallAgent }) {
  return (
    <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden className="shrink-0">
      {agent.glyph.map((o, i) =>
        o > 0 ? (
          <rect
            key={i}
            x={(i % 3) * 4.3}
            y={Math.floor(i / 3) * 4.3}
            width="3.2"
            height="3.2"
            rx="0.6"
            fill={agent.color}
            opacity={o}
          />
        ) : null,
      )}
    </svg>
  );
}

function WaterfallBar({ call, x, w, uid }: { call: LiveCall; x: number; w: number; uid: string }) {
  const tone = call.phase === "error" ? BAR.error : BAR[call.kind];
  const width = Math.max(w, 4);
  const hatch = call.kind === "llm" && call.phase !== "error" ? Math.min(width, (call.ttft ?? 0) * (w / call.elapsed || 0)) : 0;
  const runningTool = call.phase === "running" && call.kind === "tool";
  const pid = `${uid}hatch-${call.id}`;
  return (
    <svg
      className="absolute top-1/2 -translate-y-1/2 overflow-visible"
      style={{ left: x, width, height: 12 }}
      aria-hidden
    >
      <defs>
        <pattern id={pid} width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="1.6" height="4" fill={tone.hatch} />
        </pattern>
        {runningTool && (
          <linearGradient id={`${pid}-g`} x1="0" x2="1">
            <stop offset="0" stopColor="#1d282d" />
            <stop offset="0.55" stopColor="#243339" />
            <stop offset="1" stopColor="#3f6976" />
          </linearGradient>
        )}
        <clipPath id={`${pid}-c`}>
          <rect x="0.5" y="0.5" width={width - 1} height="11" rx={Math.min(5, (width - 1) / 2)} />
        </clipPath>
      </defs>
      <rect
        x="0.5"
        y="0.5"
        width={width - 1}
        height="11"
        rx={Math.min(5, (width - 1) / 2)}
        fill={runningTool ? `url(#${pid}-g)` : tone.fill}
        stroke={runningTool ? "#3f6a75" : tone.stroke}
      />
      {hatch > 0.5 && <rect x="0" y="0" width={hatch} height="12" fill={`url(#${pid})`} clipPath={`url(#${pid}-c)`} />}
    </svg>
  );
}

/* ---------- component ---------- */

const ROW_H = 28;
const COL = { dot: 36, tile: 18, name: 180, agent: 119, size: 70, time: 61, gap: 11 };
const WF_W = 230;
const OV_PAD = 12;

/** Session timeline of tool calls across agents: an overview strip with a brush, a waterfall of calls with filter tabs, search and sort, and a session clock that can play live. */
export function ToolCallsNetwork({
  calls,
  agents,
  time,
  defaultTime = 0,
  autoPlay = false,
  speed = 1,
  endTime,
  live,
  overviewDuration = 90,
  windowDuration = 36.5,
  windowLead = 2.7,
  visibleRows = 12,
  filter: filterProp,
  defaultFilter = "all",
  onFilterChange,
  query: queryProp,
  defaultQuery = "",
  onQueryChange,
  sort: sortProp,
  defaultSort = "asc",
  onSortChange,
  onCallSelect,
  onTimeChange,
  formatDuration = formatCallDuration,
  formatSize = defaultFormatSize,
  formatTokens = defaultFormatTokens,
  formatClock = defaultFormatClock,
  formatTick = defaultFormatTick,
  labels: labelOverrides,
  className,
  ...props
}: ToolCallsNetworkProps) {
  const text = {
    ...defaultLabels,
    ...labelOverrides,
    tabs: { ...defaultLabels.tabs, ...labelOverrides?.tabs },
    status: { ...defaultLabels.status, ...labelOverrides?.status },
  };
  const uid = useId();
  const reduced = !!useReducedMotion();
  const lastEnd = useMemo(() => Math.max(0, ...calls.map((c) => c.start + c.duration)), [calls]);
  const stopAt = endTime ?? lastEnd;

  const [clock, setClock] = useControllableState<number>({ value: time, defaultValue: defaultTime, onChange: onTimeChange });
  // The clock keeps running until it reaches `stopAt`; `autoPlay` turns it on, reaching the end turns it off.
  const [ended, setEnded] = useState(false);
  const playing = autoPlay && !ended;
  const now = time ?? (reduced && autoPlay ? stopAt : clock);

  const clockRef = useRef(clock);
  useEffect(() => {
    if (!autoPlay || time !== undefined || reduced) return;
    setEnded(false);
    let raf = 0;
    let last = performance.now();
    const loop = (ts: number) => {
      const dt = Math.min(0.1, (ts - last) / 1000);
      last = ts;
      const next = Math.min(stopAt, clockRef.current + dt * speed);
      clockRef.current = next;
      setClock(next);
      if (next >= stopAt) setEnded(true);
      else raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [autoPlay, time, reduced, speed, stopAt, setClock]);

  const [filter, setFilter] = useControllableState<ToolCallFilter>({ value: filterProp, defaultValue: defaultFilter, onChange: onFilterChange });
  const [query, setQuery] = useControllableState<string>({ value: queryProp, defaultValue: defaultQuery, onChange: onQueryChange });
  const [sort, setSort] = useControllableState<ToolCallSort>({ value: sortProp, defaultValue: defaultSort, onChange: onSortChange });

  const lanes = useMemo(() => packLanes(calls), [calls]);

  const started: LiveCall[] = useMemo(
    () =>
      calls
        .filter((c) => c.start <= now)
        .sort((a, b) => a.start - b.start)
        .map((c) => {
          const elapsed = Math.min(c.duration, now - c.start);
          const running = now < c.start + c.duration;
          const phase: Phase = running ? "running" : c.status === "error" ? "error" : "done";
          let liveTokens = c.tokens;
          if (c.tokens != null && running) {
            const from = c.startTokens ?? c.tokens;
            liveTokens = from + (c.tokens - from) * (elapsed / c.duration);
          }
          return { ...c, phase, elapsed, liveTokens, lane: lanes.get(c.id) ?? 0 };
        }),
    [calls, now, lanes],
  );

  const counts = {
    all: started.length,
    llm: started.filter((c) => c.kind === "llm").length,
    tools: started.filter((c) => c.kind === "tool").length,
    errors: started.filter((c) => c.phase === "error").length,
    retries: started.filter((c) => c.retry).length,
  };
  const totalTokens = started.reduce((s, c) => s + (c.liveTokens ?? 0), 0);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    const r = started.filter((c) => {
      if (filter === "llm" && c.kind !== "llm") return false;
      if (filter === "tools" && c.kind !== "tool") return false;
      if (filter === "errors" && c.phase !== "error") return false;
      if (filter === "retries" && !c.retry) return false;
      if (!q) return true;
      return [c.name, c.detail, agents[c.agent]?.name].some((v) => v?.toLowerCase().includes(q));
    });
    return sort === "asc" ? r : [...r].reverse();
  }, [started, filter, query, sort, agents]);

  // Follow the newest call (like a network panel tailing a live session).
  const bodyRef = useRef<HTMLDivElement>(null);
  const prevCount = useRef(-1);
  const prevSort = useRef<ToolCallSort>(sort);
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const first = prevCount.current < 0;
    if (rows.length !== prevCount.current || sort !== prevSort.current) {
      el.scrollTo({ top: sort === "asc" ? el.scrollHeight : 0, behavior: first || reduced ? "auto" : "smooth" });
    }
    prevCount.current = rows.length;
    prevSort.current = sort;
  }, [rows.length, sort, reduced]);

  // Waterfall / brush window.
  const winStart = now - (windowDuration - windowLead);
  const pps = WF_W / windowDuration;
  const nowX = (now - winStart) * pps;

  const ovW = 733;
  const ovPps = ovW / overviewDuration;
  const ticks = [];
  for (let s = 15; s < overviewDuration; s += 15) ticks.push(s);

  const tabs: { value: ToolCallFilter; label: string }[] = (["all", "llm", "tools", "errors", "retries"] as const).map((value) => ({
    value,
    label: text.tabs[value],
  }));

  const isLive = live ?? playing;

  return (
    <div
      {...props}
      className={cn(
        "@container w-[47.3125rem] max-w-full overflow-hidden rounded-xl border border-line bg-[#1c1c1e] text-[0.8125rem] shadow-[0_2px_8px_rgb(0_0_0/0.35)]",
        className,
      )}
    >
      {/* Toolbar + overview */}
      <div className="border-b border-line px-3 pt-2.5 pb-2.5">
        <div className="flex items-center justify-between @max-[46rem]:flex-wrap @max-[46rem]:gap-2">
          <ToggleGroup.Root
            type="single"
            value={filter}
            onValueChange={(v) => v && setFilter(v as ToolCallFilter)}
            aria-label={text.filterByType}
            className="flex h-7 items-center rounded-lg bg-[#2a2a2c] p-0.5 @max-[46rem]:h-auto @max-[46rem]:flex-wrap"
          >
            {tabs.map((t) => (
              <ToggleGroup.Item
                key={t.value}
                value={t.value}
                className="h-6 rounded-[0.4375rem] px-[0.5625rem] font-medium text-fg-soft transition-colors duration-150 ease-out-quint hover:text-fg data-[state=on]:bg-[#1c1c1e] data-[state=on]:text-fg data-[state=on]:shadow-[0_0_0_1px_rgb(255_255_255/0.06),0_1px_2px_rgb(0_0_0/0.4)]"
              >
                {t.label} <span className="ml-0.5 font-normal text-subtle tabular-nums">{counts[t.value]}</span>
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
          <label className="flex h-7 w-[15rem] items-center @max-[46rem]:w-full gap-2 rounded-lg bg-[#2c2c2e] px-2.5 text-subtle transition-shadow focus-within:shadow-[0_0_0_1px_rgb(255_255_255/0.16)]">
            <Search className="size-[0.9375rem] shrink-0" strokeWidth={1.6} aria-hidden />
            <input
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
              }}
              placeholder={text.filterCalls}
              aria-label={text.filterCalls}
              className="min-w-0 flex-1 bg-transparent text-[0.8125rem] text-fg outline-none placeholder:text-subtle"
            />
          </label>
        </div>

        {/* Overview strip */}
        <svg
          width={ovW}
          height={52}
          viewBox={`0 0 ${ovW} 52`}
          className="mt-2.5 block max-w-full @max-[46rem]:h-auto"
          role="img"
          aria-label={text.overview(formatClock(now))}
        >
          <defs>
            <clipPath id={`${uid}ov-clip`}>
              <rect x="0" y="0" width={ovW} height="52" rx="8" />
            </clipPath>
          </defs>
          <g clipPath={`url(#${uid}ov-clip)`}>
            <rect width={ovW} height="52" fill="#242426" />
            {ticks.map((s) => (
              <g key={s}>
                <line x1={s * ovPps + 0.5} x2={s * ovPps + 0.5} y1="0" y2="52" stroke="rgb(255 255 255 / 0.07)" />
                <text x={s * ovPps + 6} y="14" fontSize="11.5" fill="#8e8e94">
                  {formatTick(s)}
                </text>
              </g>
            ))}
            <rect
              x={winStart * ovPps + 0.5}
              y="0.5"
              width={windowDuration * ovPps}
              height="51"
              rx="6"
              fill="rgb(255 255 255 / 0.045)"
              stroke="rgb(255 255 255 / 0.22)"
            />
            {started.map((c) => {
              const tone = c.phase === "error" ? BAR.error : BAR[c.kind];
              return (
                <rect
                  key={c.id}
                  x={c.start * ovPps}
                  y={19 + c.lane * 7}
                  width={Math.max(2, c.elapsed * ovPps)}
                  height="4"
                  rx="1.5"
                  fill={tone.strip}
                />
              );
            })}
            <line x1={now * ovPps} x2={now * ovPps} y1="0" y2="52" stroke="#4a68a0" strokeWidth="1.2" />
          </g>
          <rect x="0.5" y="0.5" width={ovW - 1} height="51" rx="8" fill="none" stroke="rgb(255 255 255 / 0.05)" />
        </svg>
      </div>

      {/* Table */}
      <div role="table" aria-label={text.table} className="relative @max-[46rem]:overflow-x-auto">
        <div role="rowgroup" className="@max-[46rem]:min-w-[45.8125rem]">
          <div role="row" className="flex h-7 items-center border-b border-line text-xs text-muted">
            <span role="columnheader" className="pl-[2.25rem]" style={{ width: COL.dot + COL.tile + 8 + COL.name }}>
              {text.columnName}
            </span>
            <span role="columnheader" style={{ width: COL.agent }}>
              {text.columnAgent}
            </span>
            <span role="columnheader" className="pr-3 text-right" style={{ width: COL.size }}>
              {text.columnSize}
            </span>
            <span role="columnheader" className="pr-3 text-right" style={{ width: COL.time }}>
              {text.columnTime}
            </span>
            <span role="columnheader" aria-sort={sort === "asc" ? "ascending" : "descending"} style={{ marginLeft: COL.gap }}>
              <button
                type="button"
                onClick={() => {
                  setSort(sort === "asc" ? "desc" : "asc");
                }}
                className="-mx-1 inline-flex items-center gap-1 rounded-sm px-1 font-medium text-fg transition-colors hover:bg-white/5"
              >
                {text.columnWaterfall}
                <ChevronUp
                  className={cn("size-3 transition-transform duration-200 ease-out-quint", sort === "desc" && "rotate-180")}
                  strokeWidth={2}
                  aria-hidden
                />
              </button>
            </span>
          </div>
        </div>

        <div
          ref={bodyRef}
          role="rowgroup"
          className="relative overflow-y-auto [scrollbar-width:none] @max-[46rem]:min-w-[45.8125rem] [&::-webkit-scrollbar]:hidden"
          style={{ height: visibleRows * ROW_H + 4.5, paddingTop: 4.5 }}
        >
          {rows.map((c) => {
            const agent = agents[c.agent];
            const running = c.phase === "running";
            const error = c.phase === "error";
            const x = (c.start - winStart) * pps;
            const w = c.elapsed * pps;
            return (
              <div
                key={c.id}
                role="row"
                tabIndex={0}
                aria-label={text.row(c, running ? text.status.running : error ? text.status.failed : text.status.done)}
                onClick={() => onCallSelect?.(c)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onCallSelect?.(c);
                  }
                }}
                className="flex h-7 cursor-default items-center outline-none transition-colors duration-100 hover:bg-white/[0.025] focus-visible:bg-white/[0.04] focus-visible:shadow-[inset_0_0_0_1px_rgb(91_141_239/0.6)]"
              >
                <span role="cell" className="flex shrink-0 items-center pl-[0.96875rem]" style={{ width: COL.dot }}>
                  <span
                    aria-hidden
                    className={cn(
                      "size-[0.3125rem] rounded-full",
                      running ? "bg-[#4069b5]" : error ? "bg-danger-strong" : "bg-[#5c5c61]",
                    )}
                  />
                </span>
                <span role="cell" className="flex min-w-0 shrink-0 items-center gap-2" style={{ width: COL.tile + 8 + COL.name }}>
                  <span className="flex size-[1.125rem] shrink-0 items-center justify-center rounded-[0.3125rem] border border-line bg-[#1a1a1c] [&_svg]:size-3">
                    {c.icon}
                  </span>
                  <span className="flex min-w-0 items-center gap-1.5 pr-3.5">
                    <span
                      className={cn("shrink-0 text-fg", running && "animate-shimmer bg-clip-text text-transparent")}
                      style={
                        running
                          ? {
                              backgroundImage:
                                "linear-gradient(90deg, #ececee 0%, #ececee 38%, #6f6f75 50%, #ececee 62%, #ececee 100%)",
                              backgroundSize: "200% 100%",
                            }
                          : undefined
                      }
                    >
                      {c.name}
                    </span>
                    {c.detail && <span className="truncate text-xs text-[#7e7e84]">{c.detail}</span>}
                    {error && c.errorLabel && (
                      <span className="shrink-0 rounded-[0.25rem] bg-danger-bg px-1 text-[0.6875rem] leading-4 font-medium text-danger">
                        {c.errorLabel}
                      </span>
                    )}
                  </span>
                </span>
                <span role="cell" className="flex shrink-0 items-center gap-[0.5625rem] text-fg-soft" style={{ width: COL.agent }}>
                  {agent && <AgentGlyph agent={agent} />}
                  <span className="truncate">{agent?.name ?? c.agent}</span>
                </span>
                <span role="cell" className="shrink-0 text-right text-fg-soft tabular-nums" style={{ width: COL.size }}>
                  {c.kind === "llm" && c.liveTokens != null ? (
                    text.tokensShort(formatTokens(c.liveTokens))
                  ) : running || c.size == null ? (
                    <span className="text-faint">{text.noSize}</span>
                  ) : (
                    formatSize(c.size)
                  )}
                </span>
                <span
                  role="cell"
                  className={cn("shrink-0 text-right tabular-nums", error ? "text-danger" : "text-fg-soft")}
                  style={{ width: COL.time }}
                >
                  {formatDuration(c.elapsed)}
                </span>
                <span role="cell" className="relative h-full shrink-0 overflow-hidden" style={{ marginLeft: COL.gap, width: WF_W }}>
                  {x + Math.max(w, 4) > 0 && x < WF_W && (
                    <motion.span
                      className="absolute inset-y-0 block"
                      style={{ left: x, width: Math.max(w, 4), originX: 0 }}
                      initial={reduced ? false : { scaleX: 0, opacity: 0.4 }}
                      animate={{ scaleX: 1, opacity: 1 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <WaterfallBar call={c} x={0} w={w} uid={uid} />
                    </motion.span>
                  )}
                </span>
              </div>
            );
          })}
        </div>

        {/* now line */}
        <span
          aria-hidden
          className="pointer-events-none absolute bottom-0 w-px bg-[#34405a]"
          style={{ top: ROW_H, left: COL.dot + COL.tile + 8 + COL.name + COL.agent + COL.size + COL.time + COL.gap + nowX }}
        />
      </div>

      {/* Footer */}
      <div className="flex h-10 items-center gap-3.5 border-t border-line pr-3 pl-[0.9375rem] text-[0.8125rem] text-muted @max-[46rem]:h-auto @max-[46rem]:flex-wrap @max-[46rem]:gap-y-1 @max-[46rem]:py-2">
        <span className="flex items-center gap-1.5">
          <ArrowLeftRight className="size-3.5 text-subtle" strokeWidth={1.6} aria-hidden />
          {text.calls(counts.all)}
        </span>
        <span className="flex items-center gap-1.5">
          <CircleX
            className={cn("size-3.5", counts.errors ? "text-danger-strong" : "text-subtle")}
            strokeWidth={1.6}
            aria-hidden
          />
          {text.failed(counts.errors)}
        </span>
        <span className="flex items-center gap-1.5">
          <Database className="size-3.5 text-subtle" strokeWidth={1.6} aria-hidden />
          {text.tokens(formatTokens(totalTokens))}
        </span>
        <span className="flex items-center gap-1.5 tabular-nums">
          <Clock className="size-3.5 text-subtle" strokeWidth={1.6} aria-hidden />
          {formatClock(now)}
        </span>
        {isLive && (
          <span className="ml-auto flex h-5 items-center gap-1.5 rounded-md bg-[#173250] px-2 text-xs font-medium text-[#75b3ee]">
            <span aria-hidden className="size-[0.3125rem] animate-pulse-soft rounded-full bg-[#4f8ad0]" />
            {text.live}
          </span>
        )}
      </div>
    </div>
  );
}
