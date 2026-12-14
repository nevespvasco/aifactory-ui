import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { useReducedMotion } from "motion/react";
import { ChevronDown, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type ToolCallKind = "llm" | "tool";
export type ToolCallFilter = "all" | "llm" | "tools" | "errors" | "retries";
export type ToolCallSort = "asc" | "desc";
/** Column the table is sorted by; "waterfall" is start time. */
export type ToolCallSortKey = "name" | "size" | "time" | "waterfall";
/** A pinned time range of the waterfall, in session seconds. */
export type ToolCallRange = [number, number];

export interface ToolCallAgent {
  /** Display name, e.g. "Coder". */
  name: string;
  /** Glyph colour (hex). */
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
  /** Seconds spent waiting before the response starts; drawn as a thin line before the waterfall bar. */
  wait?: number;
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
  /** Response code read after the status, e.g. 200. */
  code?: number;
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
  /** Placeholder of the search box. */
  filterCalls: string;
  /** Accessible name of the search box. */
  filterCallsLabel: string;
  /** Accessible name of the overview strip; `elapsed` is the formatted session clock. */
  overview: (elapsed: string) => string;
  /** Accessible name of the table. */
  table: string;
  columnStatus: string;
  columnName: string;
  columnAgent: string;
  columnSize: string;
  columnTime: string;
  columnWaterfall: string;
  /** Status read in a row's accessible name. */
  status: { running: string; failed: string; done: string };
  /** Kind of call read in a row's accessible name. */
  kinds: Record<ToolCallKind, string>;
  /** Accessible name of a row; `status` already carries the response code. */
  row: (call: NetworkToolCall, status: string, info: { agent: string; kind: string; duration: string }) => string;
  /** Size cell of a model call, e.g. "1.2K tok"; `tokens` is already formatted. */
  tokensShort: (tokens: string) => string;
  /** Size cell of a call without a size yet. */
  noSize: string;
  /** Footer: calls shown, e.g. "12 calls"; `total` is set while a filter hides some ("6/16 calls"). */
  calls: (count: number, total?: number) => ReactNode;
  /** Footer: failed calls, e.g. "1 failed". */
  failed: (count: number) => ReactNode;
  /** Footer: token total, e.g. "8.4K tokens"; `tokens` is already formatted. */
  tokens: (tokens: string) => ReactNode;
  /** Badge shown while the session plays. */
  live: string;
  /** Empty table title when filters hide every call. */
  noMatches: string;
  /** Button that resets the filters. */
  clearFilters: string;
}

const defaultLabels: ToolCallsNetworkLabels = {
  filterByType: "Show",
  tabs: { all: "All", llm: "LLM", tools: "Tools", errors: "Errors", retries: "Retries" },
  filterCalls: "Filter calls",
  filterCallsLabel: "Filter calls by name or agent",
  overview: () => "Timeline – drag to pick a time range, or press an arrow key",
  table: "Tool calls",
  columnStatus: "Status",
  columnName: "Name",
  columnAgent: "Agent",
  columnSize: "Size",
  columnTime: "Time",
  columnWaterfall: "Waterfall",
  status: { running: "Running", failed: "Failed", done: "Done" },
  kinds: { llm: "LLM call", tool: "Tool call" },
  row: (c, status, { agent, kind, duration }) => `${c.name}${c.detail ? ` ${c.detail}` : ""}, ${kind} by ${agent}, ${status}, ${duration}`,
  tokensShort: (tokens) => `${tokens} tok`,
  noSize: "–",
  calls: (n, total) => (
    <>
      {total != null ? `${n}/${total}` : n} <span>{"calls"}</span>
    </>
  ),
  failed: (n) => <>{n} failed</>,
  tokens: (tokens) => (
    <>
      {tokens} <span>{"tokens"}</span>
    </>
  ),
  live: "Live",
  noMatches: "No calls match",
  clearFilters: "Clear filters",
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
  /** Advance the clock in steps of this many milliseconds instead of every frame. */
  tickMs?: number;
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
  /** Controlled waterfall range picked on the overview; `null` follows the clock. */
  range?: ToolCallRange | null;
  /** Initial waterfall range when uncontrolled. */
  defaultRange?: ToolCallRange | null;
  /** Called when a range is dragged, panned with the arrow keys or cleared (Escape). */
  onRangeChange?: (range: ToolCallRange | null) => void;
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
  /** Controlled sort direction of the sorted column. */
  sort?: ToolCallSort;
  /** Initial sort direction when uncontrolled. */
  defaultSort?: ToolCallSort;
  /** Called when the sort direction changes. */
  onSortChange?: (sort: ToolCallSort) => void;
  /** Controlled sorted column. */
  sortBy?: ToolCallSortKey;
  /** Initial sorted column when uncontrolled. */
  defaultSortBy?: ToolCallSortKey;
  /** Called when the sorted column changes. */
  onSortByChange?: (sortBy: ToolCallSortKey) => void;
  /** Called when a row is activated (click / Enter). */
  onCallSelect?: (call: NetworkToolCall) => void;
  /** Called on every clock tick while playing. */
  onTimeChange?: (time: number) => void;
  /** Rows slide in and bars grow, staggered, when the network mounts. */
  animateIn?: boolean;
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

/** `#rrggbb` / `#rgb` at an alpha; other colour strings pass through. */
function withAlpha(color: string, alpha: number) {
  const m = color.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!m) return color;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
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

const ROW_H = 28;
/** Sorting by size weighs a model call's tokens against a tool's bytes at about four bytes per token. */
const BYTES_PER_TOKEN = 4;
const FILTERS = ["all", "llm", "tools", "errors", "retries"] as const;
const WF_W = 235;
const GRID = "grid grid-cols-[16px_201px_116px_64px_52px_235px] gap-x-2.5 pr-3 pl-2.5";
const SHINE =
  "animate-[ui-shine_1.4s_linear_infinite] bg-[linear-gradient(90deg,currentColor_0%,currentColor_35%,var(--color-white)_50%,currentColor_65%,currentColor_100%)] bg-[length:200%_100%] bg-clip-text [-webkit-text-fill-color:transparent] motion-reduce:animate-none";

const TONE = {
  llm: {
    strip: "bg-[#8c8cff]/42 light:bg-[#5b5bd6]/42",
    bar: "bg-[#8c8cff]/15 [box-shadow:inset_0_0_0_0.5px_rgb(140_140_255/0.38)] light:[box-shadow:inset_0_0_0_0.5px_rgb(91_91_214/0.3)]",
    hatch: "rgba(140, 140, 255, 0.26)",
    sweep: "rgba(140, 140, 255, 0.32)",
    glow: "rgba(140, 140, 255, 0.12)",
  },
  tool: {
    strip: "bg-[#5cc6ee]/38 light:bg-[#007bac]/36",
    bar: "bg-[#5cc6ee]/13 [box-shadow:inset_0_0_0_0.5px_rgb(92_198_238/0.34)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_123_172/0.28)]",
    hatch: "rgba(92, 198, 238, 0.24)",
    sweep: "rgba(92, 198, 238, 0.32)",
    glow: "rgba(92, 198, 238, 0.12)",
  },
  error: {
    strip: "bg-[#ff6b5f]/55",
    bar: "bg-[#ff6b5f]/15 [box-shadow:inset_0_0_0_0.5px_rgb(255_107_95/0.4)]",
    hatch: "rgba(255, 107, 95, 0.26)",
    sweep: "rgba(255, 107, 95, 0.32)",
    glow: "rgba(255, 107, 95, 0.12)",
  },
};

/* ---------- pieces ---------- */

function AgentGlyph({ agent, running }: { agent: ToolCallAgent; running: boolean }) {
  const fill = withAlpha(agent.color, running ? 0.9 : 0.85);
  return (
    <span aria-hidden className="ml-0.5 grid shrink-0 grid-cols-[repeat(3,3px)] grid-rows-[repeat(3,3px)] gap-[1.5px]">
      {agent.glyph.slice(0, 9).map((o, i) => (
        <i
          key={i}
          className={cn(
            "block rounded-[1px]",
            running && o > 0 && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both] motion-reduce:animate-none",
          )}
          style={{
            backgroundColor: o > 0 ? fill : undefined,
            opacity: o > 0 && o < 1 ? o : undefined,
            animationDelay: running ? `${(Math.floor(i / 3) + (i % 3)) * 0.12}s` : undefined,
          }}
        />
      ))}
    </span>
  );
}

function SortArrow({ active, asc }: { active: boolean; asc: boolean }) {
  return (
    <ChevronDown
      aria-hidden
      strokeWidth={2}
      className={cn(
        "size-2.5 shrink-0 transition-[opacity,transform] duration-[140ms,200ms] ease-[ease,cubic-bezier(0.32,0.72,0.24,1)]",
        active ? "opacity-70" : "opacity-0",
        asc && "[transform:rotate(180deg)]",
      )}
    />
  );
}

function CallsIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0">
      <path d="M8 3 4 7l4 4M4 7h16" />
      <path d="m16 21 4-4-4-4m4 4H4" />
    </svg>
  );
}

function FailedIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="m15 9-6 6m0-6 6 6" />
    </svg>
  );
}

function TokensIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0">
      <ellipse cx="12" cy="5" rx="8" ry="3" />
      <path d="M4 5v14c0 1.66 3.58 3 8 3s8-1.34 8-3V5" />
      <path d="M4 12c0 1.66 3.58 3 8 3s8-1.34 8-3" />
    </svg>
  );
}

function ClockIcon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0">
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </svg>
  );
}

/* ---------- component ---------- */

/** Session timeline of tool calls across agents: an overview strip with a brush, a waterfall of calls with filter tabs, search and sort, and a session clock that can play live. */
export function ToolCallsNetwork({
  calls,
  agents,
  time,
  defaultTime = 0,
  autoPlay = false,
  speed = 1,
  tickMs,
  endTime,
  live,
  overviewDuration = 90,
  windowDuration = 36.5,
  windowLead = 2.7,
  range: rangeProp,
  defaultRange = null,
  onRangeChange,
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
  sortBy: sortByProp,
  defaultSortBy = "waterfall",
  onSortByChange,
  onCallSelect,
  onTimeChange,
  animateIn = false,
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
    kinds: { ...defaultLabels.kinds, ...labelOverrides?.kinds },
  };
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
    const advance = (dt: number) => {
      const next = Math.min(stopAt, clockRef.current + dt * speed);
      clockRef.current = next;
      setClock(next);
      if (next >= stopAt) setEnded(true);
      return next < stopAt;
    };
    if (tickMs) {
      const id = setInterval(() => {
        if (!advance(tickMs / 1000)) clearInterval(id);
      }, tickMs);
      return () => clearInterval(id);
    }
    let raf = 0;
    let last = performance.now();
    const loop = (ts: number) => {
      const dt = Math.min(0.1, (ts - last) / 1000);
      last = ts;
      if (advance(dt)) raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [autoPlay, time, reduced, speed, tickMs, stopAt, setClock]);

  const [filter, setFilter] = useControllableState<ToolCallFilter>({ value: filterProp, defaultValue: defaultFilter, onChange: onFilterChange });
  const [query, setQuery] = useControllableState<string>({ value: queryProp, defaultValue: defaultQuery, onChange: onQueryChange });
  const [sort, setSort] = useControllableState<ToolCallSort>({ value: sortProp, defaultValue: defaultSort, onChange: onSortChange });
  const [sortBy, setSortBy] = useControllableState<ToolCallSortKey>({ value: sortByProp, defaultValue: defaultSortBy, onChange: onSortByChange });
  const [range, setRange] = useControllableState<ToolCallRange | null>({ value: rangeProp, defaultValue: defaultRange, onChange: onRangeChange });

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

  const q = query.trim().toLowerCase();
  const filtered = filter !== "all" || q !== "";
  const rows = useMemo(() => {
    const r = started.filter((c) => {
      if (filter === "llm" && c.kind !== "llm") return false;
      if (filter === "tools" && c.kind !== "tool") return false;
      if (filter === "errors" && c.phase !== "error") return false;
      if (filter === "retries" && !c.retry) return false;
      if (!q) return true;
      return [c.name, c.detail, agents[c.agent]?.name].some((v) => v?.toLowerCase().includes(q));
    });
    if (sortBy !== "waterfall") {
      const key = (c: LiveCall): number | string =>
        sortBy === "name" ? c.name : sortBy === "time" ? c.elapsed : c.phase === "running" && c.kind !== "llm" ? -1 : c.kind === "llm" ? (c.liveTokens ?? 0) * BYTES_PER_TOKEN : (c.size ?? 0);
      r.sort((a, b) => {
        const ka = key(a);
        const kb = key(b);
        return typeof ka === "string" ? ka.localeCompare(kb as string) : ka - (kb as number);
      });
    }
    return sort === "asc" ? r : r.reverse();
  }, [started, filter, q, sort, sortBy, agents]);
  const shownTokens = rows.reduce((s, c) => s + (c.liveTokens ?? 0), 0);
  const shownFailed = rows.filter((c) => c.phase === "error").length;

  // Entrance: what is there at mount staggers in (opt-in); what appears later just fades.
  const intro = useRef<Set<string> | null>(null);
  if (intro.current === null) intro.current = new Set(animateIn && !reduced ? [] : started.map((c) => c.id));
  const chrono = useMemo(() => new Map(started.map((c, i) => [c.id, i])), [started]);
  // Rows slide in and bars grow, staggered by start order (opt-in); a row the sort moves plays it again.
  const stagger = animateIn && !reduced;
  const [introOn, setIntroOn] = useState(stagger);
  useEffect(() => {
    if (!introOn) return;
    const id = setTimeout(() => setIntroOn(false), 1000);
    return () => clearTimeout(id);
  }, [introOn]);

  // Follow the newest call (like a network panel tailing a live session).
  const bodyRef = useRef<HTMLDivElement>(null);
  const prevCount = useRef(-1);
  const prevSort = useRef(`${sortBy}-${sort}`);
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const first = prevCount.current < 0;
    const sortKey = `${sortBy}-${sort}`;
    const follow = sortBy === "waterfall";
    if ((follow && rows.length !== prevCount.current) || sortKey !== prevSort.current) {
      el.scrollTo({ top: follow && sort === "asc" ? el.scrollHeight : 0, behavior: first || reduced ? "auto" : "smooth" });
    }
    prevCount.current = rows.length;
    prevSort.current = sortKey;
  }, [rows.length, sort, sortBy, reduced]);

  // Waterfall window: the picked range, or a window that follows the clock.
  const [winStart, winEnd] =
    range ?? (sortBy === "waterfall" ? [now - (windowDuration - windowLead), now + windowLead] : [0, overviewDuration]);
  const pps = WF_W / Math.max(0.1, winEnd - winStart);
  const nowX = (now - winStart) * pps;

  const pct = (s: number) => `${(s / overviewDuration) * 100}%`;
  const ticks = [];
  for (let s = 15; s < overviewDuration; s += 15) ticks.push(s);

  // Overview brush: drag to pick a range, arrow keys pan it, Escape follows the clock again.
  const drag = useRef<{ from: number; moved: boolean } | null>(null);
  const timeAt = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return Math.min(overviewDuration, Math.max(0, ((e.clientX - r.left) / r.width) * overviewDuration));
  };
  const onBrushDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { from: timeAt(e), moved: false };
  };
  const onBrushMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d) return;
    const t = timeAt(e);
    if (!d.moved && Math.abs(t - d.from) < 0.5) return;
    d.moved = true;
    setRange([Math.min(d.from, t), Math.max(d.from, t)]);
  };
  const onBrushUp = () => {
    drag.current = null;
  };
  const onBrushKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && range) {
      e.preventDefault();
      setRange(null);
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const step = (e.shiftKey ? 5 : 1) * (e.key === "ArrowLeft" ? -1 : 1);
    const span = winEnd - winStart;
    const from = Math.min(overviewDuration - span, Math.max(0, winStart + step));
    setRange([from, from + span]);
  };

  const onSortClick = (key: ToolCallSortKey) => {
    if (key === sortBy) setSort(sort === "asc" ? "desc" : "asc");
    else {
      setSortBy(key);
      setSort(key === "name" ? "asc" : "desc");
    }
  };

  const isLive = live ?? playing;

  const onTabsKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = FILTERS[(FILTERS.indexOf(filter) + step + FILTERS.length) % FILTERS.length];
    setFilter(next);
    e.currentTarget.querySelector<HTMLElement>(`[data-value="${next}"]`)?.focus();
  };

  const sortButton = (key: ToolCallSortKey, label: string, align: "start" | "end") => (
    <button
      type="button"
      onClick={() => onSortClick(key)}
      className={cn(
        "inline-flex h-5 items-center gap-[3px] rounded-[5px] px-[5px] font-medium transition-colors outline-none hover:bg-white/7 hover:text-fg focus-visible:outline-2 focus-visible:outline-white/40",
        align === "start" ? "-ml-[5px]" : "-mr-[5px]",
        sortBy === key ? "text-fg" : "text-subtle",
      )}
    >
      {label}
      <SortArrow active={sortBy === key} asc={sort === "asc"} />
    </button>
  );
  const ariaSort = (key: ToolCallSortKey) => (sortBy === key ? (sort === "asc" ? "ascending" : "descending") : undefined);

  return (
    <div
      {...props}
      className={cn("@container w-[47.25rem] max-w-full overflow-hidden rounded-[14px] bg-card text-xs ring-card", className)}
    >
      <style href="ui-tool-calls-network-glow" precedence="default">
        {
          "@keyframes ui-tool-calls-network-glow{from{background-image:repeating-linear-gradient(-45deg,var(--tcn-hatch) 0 1.5px,transparent 1.5px 4px),linear-gradient(90deg,transparent,var(--tcn-sweep))}}@keyframes ui-tool-calls-network-row{from{opacity:0;transform:translateY(6px)}}"
        }
      </style>
      {/* Toolbar */}
      <div className="flex items-center justify-between px-3 pt-2.5 @max-[46rem]:flex-wrap @max-[46rem]:gap-2">
        <div
          role="radiogroup"
          aria-label={text.filterByType}
          onKeyDown={onTabsKey}
          className="flex h-7 items-center gap-0.5 rounded-[8px] bg-white/7 p-0.5 light:bg-white/[0.043] @max-[46rem]:h-auto @max-[46rem]:flex-wrap"
        >
          {FILTERS.map((value) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={filter === value}
              tabIndex={filter === value ? 0 : -1}
              data-state={filter === value ? "checked" : "unchecked"}
              data-value={value}
              onClick={() => setFilter(value)}
              className="flex h-6 items-center gap-[5px] rounded-[6px] px-[9px] font-medium text-fg-soft transition-[color,background-color,box-shadow] duration-[160ms] outline-none hover:text-fg focus-visible:outline-2 focus-visible:outline-white/40 data-[state=checked]:bg-card data-[state=checked]:text-fg data-[state=checked]:ring-card light:data-[state=checked]:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.08)]"
            >
              {text.tabs[value]}
              <span className="font-normal text-subtle tabular-nums">{counts[value]}</span>
            </button>
          ))}
        </div>
        <label className="flex h-7 w-60 items-center gap-1.5 rounded-[8px] bg-white/7 light:bg-white/[0.043] pr-1 pl-[9px] text-subtle [box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0)] transition-[background-color,box-shadow] duration-[160ms] focus-within:bg-card focus-within:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.24)] @max-[46rem]:w-full">
          <Search className="size-3.5 shrink-0" strokeWidth={1.6} aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={text.filterCalls}
            aria-label={text.filterCallsLabel}
            className="h-full min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-subtle [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
      </div>

      {/* Overview strip */}
      <div
        role="group"
        tabIndex={0}
        aria-label={text.overview(formatClock(now))}
        onPointerDown={onBrushDown}
        onPointerMove={onBrushMove}
        onPointerUp={onBrushUp}
        onPointerCancel={onBrushUp}
        onKeyDown={onBrushKey}
        onDoubleClick={() => setRange(null)}
        className="relative mx-3 mt-2.5 h-[52px] cursor-crosshair touch-none overflow-hidden rounded-[8px] bg-white/[0.035] [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.08)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.06)] outline-none select-none focus-visible:outline-2 focus-visible:outline-white/40"
      >
        {ticks.map((s) => (
          <span key={s} aria-hidden className="absolute inset-y-0 w-[0.5px] bg-white/8 light:bg-white/5" style={{ left: pct(s) }}>
            <span className="absolute top-[3px] left-[5px] text-[11px] leading-[14px] whitespace-nowrap text-subtle tabular-nums">
              {formatTick(s)}
            </span>
          </span>
        ))}
        {started.map((c) => (
          <span
            key={c.id}
            aria-hidden
            className={cn(
              "absolute h-[4.5px] rounded-[1.5px]",
              TONE[c.phase === "error" ? "error" : c.kind].strip,
              !intro.current?.has(c.id) && !reduced && "animate-[ui-fade_0.36s_ease_both]",
            )}
            style={{ left: pct(c.start), width: pct(c.elapsed), top: 19 + c.lane * 7 }}
          />
        ))}
        <span
          aria-hidden
          className={cn(
            "absolute inset-y-0 rounded-[4px] bg-white/4 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.18)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.14)]",
            introOn && "animate-[ui-fade_0.36s_ease_both]",
          )}
          style={{ left: pct(winStart), width: pct(winEnd - winStart) }}
        />
        <span aria-hidden className="absolute inset-y-0 w-px bg-[#4d8dff]/55 light:bg-[#2e7ce7]/55" style={{ left: pct(now) }} />
      </div>

      {/* Table */}
      <div className="mt-2.5 border-t border-white/8 @max-[46rem]:overflow-x-auto">
        <div
          role="treegrid"
          aria-label={text.table}
          className={cn(
            "relative @max-[46rem]:min-w-[47.25rem]",
            nowX >= 0 &&
              nowX <= WF_W &&
              "before:pointer-events-none before:absolute before:top-7 before:bottom-0 before:left-(--tcn-now) before:z-10 before:w-px before:bg-[#4d8dff]/40",
          )}
          style={{ "--tcn-now": `${509 + nowX}px` } as CSSProperties}
        >
          <div role="row" className={cn(GRID, "h-7 items-center [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.08)]")}>
            <span role="columnheader" className="h-full"><span className="sr-only">{text.columnStatus}</span></span>
            <span role="columnheader" aria-sort={ariaSort("name")} className="flex h-full items-center">
              {sortButton("name", text.columnName, "start")}
            </span>
            <span role="columnheader" className="flex h-full items-center font-medium text-subtle">
              {text.columnAgent}
            </span>
            <span role="columnheader" aria-sort={ariaSort("size")} className="flex h-full items-center justify-end">
              {sortButton("size", text.columnSize, "end")}
            </span>
            <span role="columnheader" aria-sort={ariaSort("time")} className="flex h-full items-center justify-end">
              {sortButton("time", text.columnTime, "end")}
            </span>
            <span role="columnheader" aria-sort={ariaSort("waterfall")} className="flex h-full items-center">
              {sortButton("waterfall", text.columnWaterfall, "start")}
            </span>
          </div>

          <div
            ref={bodyRef}
            role="rowgroup"
            className="relative overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            style={{ height: visibleRows * ROW_H + 4 }}
          >
            {rows.length === 0 && filtered ? (
              <div className="flex h-full flex-col items-center justify-center gap-2">
                <b className="text-[13px] leading-5 font-medium text-fg">{text.noMatches}</b>
                <button
                  type="button"
                  onClick={() => {
                    setFilter("all");
                    setQuery("");
                  }}
                  className="h-7 rounded-[6px] bg-white/7 px-2.5 text-[13px] font-medium text-fg transition-colors outline-none hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-white/40"
                >
                  {text.clearFilters}
                </button>
              </div>
            ) : (
              rows.map((c, i) => {
                const agent = agents[c.agent];
                const running = c.phase === "running";
                const error = c.phase === "error";
                const tone = TONE[error ? "error" : c.kind];
                const wait = Math.min(c.wait ?? 0, c.elapsed);
                const lineW = Math.max(0.5, wait * pps);
                const x = (c.start - winStart) * pps;
                const barX = x + lineW;
                const barW = Math.max(0.5, c.elapsed * pps - lineW);
                const hatchW = c.ttft && !error ? Math.min(barW, c.ttft * pps) : 0;
                const order = chrono.get(c.id) ?? i;
                const growDelay = order ? 0.06 + order * 0.022 : 0;
                const sweeping = running && (stagger || !intro.current?.has(c.id)) && !reduced;
                const duration = formatDuration(c.elapsed);
                const status = running
                  ? text.status.running
                  : `${error ? text.status.failed : text.status.done}${c.code != null ? ` ${c.code}` : ""}`;
                return (
                  <div
                    key={c.id}
                    role="row"
                    tabIndex={0}
                    aria-label={text.row(c, status, { agent: agent?.name ?? c.agent, kind: text.kinds[c.kind], duration })}
                    onClick={() => onCallSelect?.(c)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onCallSelect?.(c);
                      }
                    }}
                    className={cn(
                      GRID,
                      "h-7 cursor-default items-center outline-none focus-visible:shadow-[inset_0_0_0_1px_rgb(77_141_255/0.6)]",
                      stagger && "animate-[ui-tool-calls-network-row_0.38s_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                    )}
                    style={stagger && order ? { animationDelay: `${order * 0.022}s` } : undefined}
                  >
                    <span role="gridcell" className="flex h-full items-center justify-center">
                      <span
                        aria-hidden
                        className={cn(
                          "size-1.5 rounded-[50%]",
                          running
                            ? "animate-[ui-pulse_1.4s_ease-in-out_infinite] bg-[#4d8dff]/90 motion-reduce:animate-none light:bg-[#2275e5]/90"
                            : error
                              ? "bg-[#ff6b5f]"
                              : "bg-white/25 light:bg-white/20",
                        )}
                      />
                    </span>
                    <span role="gridcell" className="flex h-full min-w-0 items-center">
                      <span className="mr-2 flex size-[18px] shrink-0 items-center justify-center rounded-[5px] bg-card ring-card light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06),0_1px_2px_rgb(0_0_0/0.08)] [&_svg]:size-[11px]">
                        {c.icon}
                      </span>
                      <span className={cn("mr-1.5 shrink-0 text-[13px] leading-5 text-fg", running && SHINE)}>{c.name}</span>
                      {c.detail && <span className="mt-px min-w-0 truncate leading-5 text-subtle">{c.detail}</span>}
                      {error && c.errorLabel && (
                        <span className="ml-1.5 shrink-0 rounded-[4px] bg-[#ff6b5f]/15 px-1 text-[11px] leading-4 font-medium text-[#ff8b80]">
                          {c.errorLabel}
                        </span>
                      )}
                    </span>
                    <span role="gridcell" className="flex h-full min-w-0 items-center">
                      {agent && <AgentGlyph agent={agent} running={running} />}
                      <span className="ml-2 truncate leading-4 text-fg-soft">{agent?.name ?? c.agent}</span>
                    </span>
                    <span role="gridcell" className={cn("flex h-full items-center justify-end tabular-nums", running && c.kind !== "llm" ? "text-white/50 light:text-black/60" : "text-fg-soft")}>
                      {c.kind === "llm" && c.liveTokens != null
                        ? text.tokensShort(formatTokens(c.liveTokens))
                        : running || c.size == null
                          ? text.noSize
                          : formatSize(c.size)}
                    </span>
                    <span role="gridcell" className="flex h-full items-center justify-end">
                      <span className={cn("leading-4 tabular-nums", error ? "text-[#ff8b80]" : "text-fg-soft", running && SHINE)}>{duration}</span>
                    </span>
                    <span role="gridcell" className="relative h-full overflow-hidden">
                      {x < WF_W && (
                        <>
                          <span aria-hidden className="absolute top-[13.5px] h-px bg-white/28" style={{ left: x, width: lineW }} />
                          <span
                            aria-hidden
                            className={cn(
                              "absolute top-2 h-3 overflow-hidden rounded-[4px] bg-no-repeat",
                              tone.bar,
                              stagger && !running && "animate-[ui-grow-x_0.52s_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                              sweeping &&
                                "animate-[ui-grow-x_0.52s_cubic-bezier(0.32,0.72,0.24,1)_backwards,ui-tool-calls-network-glow_0.52s_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                            )}
                            style={
                              {
                                left: barX,
                                width: barW,
                                "--tcn-hatch": tone.hatch,
                                "--tcn-sweep": tone.sweep,
                                backgroundImage: `repeating-linear-gradient(-45deg, ${tone.hatch} 0 1.5px, transparent 1.5px 4px)${running ? `, linear-gradient(90deg, transparent 45%, ${tone.glow})` : ""}`,
                                backgroundSize: running ? `${hatchW}px 100%, 100% 100%` : `${hatchW}px 100%`,
                                animationDelay: sweeping ? `${stagger ? 0.06 + order * 0.022 : 0}s` : stagger && !running ? `${growDelay}s` : undefined,
                              } as CSSProperties
                            }
                          />
                        </>
                      )}
                    </span>
                  </div>
                );
              })
            )}
          </div>

        </div>
      </div>

      {/* Footer */}
      <div className="flex h-10 items-center border-t border-white/8 pr-3 pl-3.5 text-subtle tabular-nums @max-[46rem]:h-auto @max-[46rem]:flex-wrap @max-[46rem]:gap-y-1 @max-[46rem]:py-2">
        <CallsIcon />
        <span className="mr-[13px] ml-[5px]">{text.calls(rows.length, filtered ? counts.all : undefined)}</span>
        <FailedIcon />
        <span className="mr-[13px] ml-[5px]">{text.failed(filtered ? shownFailed : counts.errors)}</span>
        <TokensIcon />
        <span className="mr-[13px] ml-[5px]">{text.tokens(formatTokens(shownTokens))}</span>
        <ClockIcon />
        <span className={cn("ml-[5px]", isLive && SHINE)}>{formatClock(now)}</span>
        {isLive && (
          <span className="ml-auto flex h-5 items-center gap-[5px] rounded-[5px] bg-[#0077ff]/23 px-[7px] font-medium text-[#70b8ff] light:bg-[#0077ff]/10 light:text-[#0a62ad]">
            <span aria-hidden className="size-1.5 animate-[ui-pulse_1.4s_ease-in-out_infinite] rounded-[50%] bg-[#70b8ff] light:bg-[#0c74ce] motion-reduce:animate-none" />
            <span>{text.live}</span>
          </span>
        )}
      </div>
    </div>
  );
}
