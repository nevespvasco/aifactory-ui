import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight, LayoutGrid, List, Search } from "lucide-react";
import { cn } from "@/lib/cn";

export type FinderAgentStatus = "running" | "waiting" | "idle" | "done" | "failed";
export type FinderView = "grid" | "list";

export interface FinderStat {
  /** Row label, e.g. "Tool calls". */
  label: string;
  /** Value. Numbers are formatted with thousands separators. */
  value: number | string;
  /** `danger` paints the value red with a leading dot. */
  tone?: "default" | "danger";
  /** While `autoPlay` is on, a numeric value grows by this amount on every tick. */
  increment?: number;
}

export interface FinderAgent {
  /** Stable id. */
  id: string;
  /** Folder name. */
  name: string;
  /** Pixel glyph embossed on the folder: rows of `1`/`0`, e.g. `["101", "010", "101"]`. */
  pattern: string[];
  /** Agent state. `running` shows a progress bar and a blue dot, `waiting` an orange dot. */
  status?: FinderAgentStatus;
  /** Progress of a running agent, 0..1. */
  progress?: number;
  /** While `autoPlay` is on, progress of a running agent grows by this fraction on every tick. */
  progressStep?: number;
  /** One-line description shown in the inspector when the agent is selected. */
  detail?: string;
  /** Rows shown in the inspector when the agent is selected. */
  stats?: FinderStat[];
  /** Disables selection and opening. */
  disabled?: boolean;
}

export interface AgentFinderProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "onSelect"> {
  /** Name of the run (window title, inspector title and path bar). */
  title: string;
  /** Line under the title, e.g. "Started today, 08:52 · running for 1 h 48 min". */
  subtitle?: string;
  /** Pixel glyph on the run's folder in the inspector. */
  pattern?: string[];
  /** Agents shown as folders. */
  agents: FinderAgent[];
  /** Run-level rows shown in the inspector when nothing is selected. */
  stats?: FinderStat[];
  /** Heading above the inspector rows. */
  statsLabel?: string;
  /** Grid or list. Controlled. */
  view?: FinderView;
  /** Initial view when uncontrolled. */
  defaultView?: FinderView;
  /** Called when the view toggle changes. */
  onViewChange?: (view: FinderView) => void;
  /** Selected agent id, or null. Controlled. */
  selectedId?: string | null;
  /** Initially selected agent when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called when the selection changes (null when cleared). */
  onSelect?: (id: string | null) => void;
  /** Called when an agent is opened (double click or Enter). */
  onOpen?: (agent: FinderAgent) => void;
  /** Search text. Controlled. */
  query?: string;
  /** Called when the search text changes. */
  onQueryChange?: (query: string) => void;
  /** Search field placeholder. */
  searchPlaceholder?: string;
  /** Called by the back button. The button is disabled without a handler. */
  onBack?: () => void;
  /** Called by the forward button. The button is disabled without a handler. */
  onForward?: () => void;
  /** Live mode: running folders pulse, their progress advances and stats with `increment` count up. */
  autoPlay?: boolean;
  /** Time between two live ticks, in ms. */
  tickMs?: number;
  /** Icon tint of the folders (front colour). */
  icon?: ReactNode;
}

const STATUS_LABEL: Record<FinderAgentStatus, string> = {
  running: "Running",
  waiting: "Waiting",
  idle: "Idle",
  done: "Done",
  failed: "Failed",
};
const STATUS_DOT: Partial<Record<FinderAgentStatus, string>> = {
  running: "#0a84ff",
  waiting: "#ff9f0a",
  failed: "#ff453a",
};

const fmt = (v: number | string) => (typeof v === "number" ? v.toLocaleString("en-US") : v);

/** macOS-style folder with an embossed pixel glyph. Drawn on a 54x44 grid. */
export function FinderFolder({
  pattern,
  pulse = false,
  size = 54,
  className,
}: {
  /** Glyph rows of `1`/`0`. Omit for a plain folder. */
  pattern?: string[];
  /** Animates the glyph dots in a wave (running agent). */
  pulse?: boolean;
  /** Width in px; height follows the 54:44 ratio. */
  size?: number;
  className?: string;
}) {
  const id = useId();
  const reduced = useReducedMotion();
  const cell = 3.8;
  const pitch = 5.5;
  const rows = pattern?.length ?? 0;
  const cols = Math.max(...(pattern ?? []).map((r) => r.length), 1);
  const gw = (cols - 1) * pitch + cell;
  const gh = (rows - 1) * pitch + cell;
  return (
    <svg
      aria-hidden
      viewBox="0 0 54 44"
      width={size}
      height={(size * 44) / 54}
      className={cn("shrink-0 overflow-visible", className)}
    >
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#70bff9" />
          <stop offset="1" stopColor="#43a4eb" />
        </linearGradient>
      </defs>
      <path
        d="M1 3.2A3.2 3.2 0 0 1 4.2 0h13.6c1.5 0 2.3.5 3.3 1.6l2.2 2.5c.6.7 1.2.9 2.2.9h24.3A3.2 3.2 0 0 1 53 8.2V20H1Z"
        fill="#2e8be0"
      />
      <rect x="0" y="8.6" width="54" height="35.4" rx="3" fill={`url(#${id}f)`} />
      <rect x="0.4" y="9" width="53.2" height="34.6" rx="2.7" fill="none" stroke="#fff" strokeOpacity="0.16" strokeWidth="0.6" />
      {pattern && (
        <g transform={`translate(${27 - gw / 2} ${25 - gh / 2})`} fill="#2777cd">
          {pattern.flatMap((row, y) =>
            [...row].map((c, x) =>
              c === "1" ? (
                <motion.rect
                  key={`${x}-${y}`}
                  x={x * pitch}
                  y={y * pitch}
                  width={cell}
                  height={cell}
                  rx={0.9}
                  initial={false}
                  animate={pulse && !reduced ? { opacity: [1, 0.22, 1] } : { opacity: 1 }}
                  transition={
                    pulse && !reduced
                      ? { duration: 1.5, ease: "easeInOut", repeat: Infinity, delay: (x + y) * 0.16 }
                      : { duration: 0.2 }
                  }
                />
              ) : null,
            ),
          )}
        </g>
      )}
    </svg>
  );
}

function StatusDot({ status, className }: { status?: FinderAgentStatus; className?: string }) {
  const c = status ? STATUS_DOT[status] : undefined;
  if (!c) return null;
  return <span aria-hidden className={cn("size-[0.34375rem] shrink-0 rounded-full", className)} style={{ background: c }} />;
}

function ProgressBar({ value, tickMs, live, className }: { value: number; tickMs: number; live: boolean; className?: string }) {
  return (
    <span
      role="progressbar"
      aria-label="Progress"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className={cn("block h-1 overflow-hidden rounded-full bg-[#3a3a3c]", className)}
    >
      <span
        className="block h-full rounded-full bg-[#0a84ff]"
        style={{
          width: `${Math.min(Math.max(value, 0), 1) * 100}%`,
          transition: live ? `width ${tickMs}ms linear` : "width 300ms var(--ease-out-quint)",
        }}
      />
    </span>
  );
}

function StatRows({ label, stats }: { label: string; stats: FinderStat[] }) {
  if (!stats.length) return null;
  return (
    <div className="mt-[0.875rem] w-full text-left">
      <h4 className="pb-[0.3125rem] text-[0.75rem] leading-[1.125rem] font-semibold text-fg">{label}</h4>
      <dl>
        {stats.map((s) => (
          <div key={s.label} className="flex h-[1.625rem] items-center justify-between gap-3 border-t border-line text-[0.75rem]">
            <dt className="truncate text-[#7d7d83]">{s.label}</dt>
            <dd className={cn("flex shrink-0 items-center gap-1.5 tabular-nums", s.tone === "danger" ? "text-[#ff6259]" : "text-fg")}>
              {s.tone === "danger" && <span aria-hidden className="size-[0.34375rem] rounded-full bg-[#ff453a]" />}
              {fmt(s.value)}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

/**
 * Finder-style window for an agent run: every agent is a folder with a live progress bar and
 * status dot, with a grid/list toggle, search, keyboard navigation and an inspector column.
 */
export function AgentFinder({
  title,
  subtitle,
  pattern = ["111", "111", "010"],
  agents,
  stats = [],
  statsLabel = "This run",
  view: viewProp,
  defaultView = "grid",
  onViewChange,
  selectedId: selectedProp,
  defaultSelectedId = null,
  onSelect,
  onOpen,
  query: queryProp,
  onQueryChange,
  searchPlaceholder = "Search",
  onBack,
  onForward,
  autoPlay = true,
  tickMs = 1500,
  icon,
  className,
  ...props
}: AgentFinderProps) {
  const reduced = useReducedMotion();
  const live = autoPlay && !reduced;

  const [viewState, setViewState] = useState<FinderView>(defaultView);
  const view = viewProp ?? viewState;
  const [selState, setSelState] = useState<string | null>(defaultSelectedId);
  const selectedId = selectedProp !== undefined ? selectedProp : selState;
  const [queryState, setQueryState] = useState("");
  const query = queryProp ?? queryState;
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => setTicks((n) => n + 1), tickMs);
    return () => clearInterval(t);
  }, [live, tickMs]);
  useEffect(() => setTicks(0), [agents, stats]);

  const liveStats = (list: FinderStat[]) =>
    list.map((s) => (typeof s.value === "number" && s.increment ? { ...s, value: s.value + s.increment * ticks } : s));
  const progressOf = (a: FinderAgent) =>
    Math.min((a.progress ?? 0) + (a.status === "running" ? (a.progressStep ?? 0) * (live ? ticks + 1 : 0) : 0), 1);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? agents.filter((a) => a.name.toLowerCase().includes(q)) : agents;
  }, [agents, query]);

  const running = agents.filter((a) => a.status === "running").length;
  const selected = agents.find((a) => a.id === selectedId) ?? null;

  const select = (id: string | null) => {
    if (selectedProp === undefined) setSelState(id);
    if (id !== selectedId) onSelect?.(id);
  };
  const setView = (v: FinderView) => {
    if (viewProp === undefined) setViewState(v);
    if (v !== view) onViewChange?.(v);
  };

  const itemRefs = useRef(new Map<string, HTMLElement>());
  const listRef = useRef<HTMLDivElement>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const tabId = shown.some((a) => a.id === focusId) ? focusId : (shown.find((a) => a.id === selectedId) ?? shown[0])?.id;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = shown.findIndex((a) => a.id === tabId);
    if (i < 0) return;
    let cols = 1;
    if (view === "grid" && listRef.current) {
      cols = Math.max(getComputedStyle(listRef.current).gridTemplateColumns.split(" ").length, 1);
    }
    let j = i;
    if (e.key === "ArrowRight" && view === "grid") j = i + 1;
    else if (e.key === "ArrowLeft" && view === "grid") j = i - 1;
    else if (e.key === "ArrowDown") j = i + cols;
    else if (e.key === "ArrowUp") j = i - cols;
    else if (e.key === "Home") j = 0;
    else if (e.key === "End") j = shown.length - 1;
    else if (e.key === "Escape") return select(null);
    else if (e.key === "Enter") {
      if (!shown[i].disabled) onOpen?.(shown[i]);
      return;
    } else if (e.key === " ") {
      e.preventDefault();
      if (!shown[i].disabled) select(shown[i].id);
      return;
    } else return;
    e.preventDefault();
    if (j < 0 || j >= shown.length) return;
    const next = shown[j];
    setFocusId(next.id);
    itemRefs.current.get(next.id)?.focus();
    if (!next.disabled) select(next.id);
  };

  const itemProps = (a: FinderAgent) => ({
    ref: (el: HTMLElement | null) => {
      if (el) itemRefs.current.set(a.id, el);
      else itemRefs.current.delete(a.id);
    },
    role: "option" as const,
    "aria-selected": a.id === selectedId,
    "aria-disabled": a.disabled || undefined,
    "aria-label": `${a.name}${a.status ? `, ${STATUS_LABEL[a.status].toLowerCase()}` : ""}`,
    tabIndex: a.id === tabId ? 0 : -1,
    onFocus: () => setFocusId(a.id),
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!a.disabled) select(a.id);
    },
    onDoubleClick: () => {
      if (!a.disabled) onOpen?.(a);
    },
  });

  const navBtn =
    "grid size-7 place-items-center rounded-md text-[#77777d] transition-colors duration-150 ease-out-quint hover:bg-white/[0.06] hover:text-fg disabled:pointer-events-none disabled:text-[#4c4c51]";

  return (
    <div
      {...props}
      className={cn(
        "flex h-[27.5rem] w-[50.25rem] max-w-full flex-col overflow-hidden rounded-[1.125rem] border border-line bg-[#1c1c1e]",
        className,
      )}
    >
      {/* Toolbar */}
      <div className="flex h-[3.25rem] shrink-0 items-center border-b border-line pr-3 pl-2.5">
        <button type="button" aria-label="Back" disabled={!onBack} onClick={onBack} className={navBtn}>
          <ChevronLeft aria-hidden className="size-[1.125rem]" strokeWidth={1.75} />
        </button>
        <button type="button" aria-label="Forward" disabled={!onForward} onClick={onForward} className={cn(navBtn, "ml-px")}>
          <ChevronRight aria-hidden className="size-[1.125rem]" strokeWidth={1.75} />
        </button>
        <div className="ml-[0.6875rem] min-w-0 flex-1">
          <h3 className="truncate text-[0.9375rem] leading-[1.125rem] font-semibold text-fg">{title}</h3>
          {subtitle && <p className="truncate text-[0.7rem] leading-[0.9375rem] text-[#7d7d83]">{subtitle}</p>}
        </div>
        <div role="radiogroup" aria-label="View" className="ml-3 flex h-7 shrink-0 items-center gap-0.5 rounded-lg bg-[#2a2a2c] p-0.5">
          {(
            [
              ["grid", "Icons", LayoutGrid],
              ["list", "List", List],
            ] as const
          ).map(([v, label, Icon]) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              aria-label={label}
              onClick={() => setView(v)}
              className={cn(
                "grid h-6 w-[1.875rem] place-items-center rounded-md transition-colors duration-150 ease-out-quint",
                view === v ? "bg-[#1c1c1e] text-fg" : "text-[#9b9ba0] hover:text-fg",
              )}
            >
              <Icon aria-hidden className="size-[0.875rem]" strokeWidth={1.75} />
            </button>
          ))}
        </div>
        <label className="ml-2.5 flex h-7 w-[10.625rem] shrink-0 items-center gap-2 rounded-lg bg-[#2a2a2c] pr-2 pl-2.5 text-[#8a8a8f] transition-shadow focus-within:ring-2 focus-within:ring-accent">
          <Search aria-hidden className="size-[0.6875rem] shrink-0" strokeWidth={2.25} />
          <input
            type="search"
            aria-label={searchPlaceholder}
            placeholder={searchPlaceholder}
            value={query}
            onChange={(e) => {
              if (queryProp === undefined) setQueryState(e.target.value);
              onQueryChange?.(e.target.value);
            }}
            className="w-full min-w-0 bg-transparent text-[0.84375rem] text-fg outline-none placeholder:text-[#8a8a8f] [&::-webkit-search-cancel-button]:hidden"
          />
        </label>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Folders */}
        <div className="min-w-0 flex-1 overflow-y-auto" onClick={() => select(null)}>
          {shown.length === 0 ? (
            <p className="px-6 py-10 text-center text-[0.78125rem] text-subtle">No agents match “{query}”.</p>
          ) : view === "grid" ? (
            <div
              ref={listRef}
              role="listbox"
              aria-label={`${title} agents`}
              aria-orientation="horizontal"
              onKeyDown={onKeyDown}
              className="grid grid-cols-[repeat(auto-fill,minmax(104px,1fr))] gap-y-4 px-4 pt-6 pb-4"
            >
              {shown.map((a) => {
                const sel = a.id === selectedId;
                const run = a.status === "running";
                return (
                  <div
                    key={a.id}
                    {...itemProps(a)}
                    className={cn(
                      "group flex h-[6.75rem] cursor-default flex-col items-center rounded-lg pt-1.5 outline-offset-0 select-none",
                      a.disabled && "opacity-45",
                    )}
                  >
                    <span
                      className={cn(
                        "flex flex-col items-center rounded-lg px-2.5 pt-2 pb-1.5 transition-colors duration-150 ease-out-quint",
                        sel ? "bg-white/[0.09]" : !a.disabled && "group-hover:bg-white/[0.045]",
                      )}
                    >
                      <FinderFolder pattern={a.pattern} pulse={run && live} />
                      <span className="mt-[0.5625rem] block h-1 w-[3.25rem]">
                        {run && <ProgressBar value={progressOf(a)} tickMs={tickMs} live={live} />}
                      </span>
                    </span>
                    <span
                      className={cn(
                        "mt-px flex max-w-full items-center gap-[0.3125rem] rounded-[0.3125rem] px-1.5 text-[0.75rem] leading-[1.125rem] transition-colors duration-150",
                        sel ? "bg-[#0a5fd1] text-white" : "text-fg",
                      )}
                    >
                      <StatusDot status={a.status} className={sel ? "ring-1 ring-white/70" : undefined} />
                      <span className="truncate">{a.name}</span>
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div ref={listRef} role="listbox" aria-label={`${title} agents`} onKeyDown={onKeyDown} className="p-2">
              <div aria-hidden className="flex h-7 items-center border-b border-line px-2.5 text-[0.71875rem] text-[#7d7d83]">
                <span className="flex-1">Name</span>
                <span className="w-[7.5rem]">Status</span>
                <span className="w-[7rem]">Progress</span>
              </div>
              {shown.map((a, i) => {
                const sel = a.id === selectedId;
                const run = a.status === "running";
                return (
                  <div
                    key={a.id}
                    {...itemProps(a)}
                    className={cn(
                      "flex h-8 cursor-default items-center rounded-md px-2.5 text-[0.78125rem] outline-offset-[-0.125rem] transition-colors duration-150 select-none",
                      sel ? "bg-[#0a5fd1] text-white" : cn("text-fg", i % 2 === 1 && "bg-white/[0.025]", !a.disabled && "hover:bg-white/[0.06]"),
                      a.disabled && "opacity-45",
                      i === 0 && "mt-1",
                    )}
                  >
                    <span className="flex min-w-0 flex-1 items-center gap-2.5">
                      <FinderFolder pattern={a.pattern} pulse={run && live} size={22} />
                      <span className="truncate">{a.name}</span>
                    </span>
                    <span className={cn("flex w-[7.5rem] items-center gap-1.5", sel ? "text-white/90" : "text-muted")}>
                      <StatusDot status={a.status} className={sel ? "ring-1 ring-white/70" : undefined} />
                      {a.status ? STATUS_LABEL[a.status] : "–"}
                    </span>
                    <span className="flex w-[7rem] items-center gap-2">
                      {run ? (
                        <>
                          <ProgressBar value={progressOf(a)} tickMs={tickMs} live={live} className={cn("w-[3.25rem]", sel && "bg-white/25 [&>span]:bg-white")} />
                          <span className={cn("tabular-nums", sel ? "text-white/90" : "text-muted")}>{Math.round(progressOf(a) * 100)}%</span>
                        </>
                      ) : (
                        <span className={sel ? "text-white/70" : "text-subtle"}>–</span>
                      )}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Inspector */}
        <aside
          aria-label="Details"
          aria-live="off"
          className="flex w-[13.75rem] shrink-0 flex-col items-center overflow-y-auto border-l border-line px-4 pt-[2.8125rem] pb-3 text-center"
        >
          <motion.div
            key={selected?.id ?? "run"}
            initial={reduced ? false : { opacity: 0, filter: "blur(4px)", y: 4 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
            className="flex w-full flex-col items-center"
          >
            {icon ?? (
              <FinderFolder
                pattern={selected ? selected.pattern : pattern}
                pulse={!!selected && selected.status === "running" && live}
                size={74}
              />
            )}
            <h4 className="mt-[1.9375rem] w-full truncate text-[0.9375rem] leading-[1.25rem] font-semibold text-fg">{selected ? selected.name : title}</h4>
            <p className="w-full truncate text-[0.75rem] leading-[1.25rem] text-[#85858b]">
              {selected
                ? `${selected.status ? STATUS_LABEL[selected.status] : "Agent"}${
                    selected.status === "running" ? ` · ${Math.round(progressOf(selected) * 100)}%` : ""
                  }`
                : `${agents.length} ${agents.length === 1 ? "agent" : "agents"}, ${running} running`}
            </p>
            {(selected ? selected.detail : subtitle) && (
              <p className="mt-2 w-[calc(100%+16px)] text-[0.75rem] leading-4 text-fg-soft">
                {selected ? selected.detail : subtitle}
              </p>
            )}
            <StatRows label={selected ? "This agent" : statsLabel} stats={liveStats(selected ? (selected.stats ?? []) : stats)} />
          </motion.div>
        </aside>
      </div>

      {/* Path bar */}
      <div className="flex h-[1.625rem] shrink-0 items-center gap-[0.3125rem] border-t border-line pr-3 pl-[1.0625rem] text-[0.6875rem]">
        <FinderFolder size={12} />
        <span className={cn("truncate", selected ? "text-[#7d7d83]" : "text-fg-soft")}>{title}</span>
        {selected && (
          <>
            <ChevronRight aria-hidden className="size-3 shrink-0 text-[#5c5c61]" />
            <FinderFolder size={12} />
            <span className="truncate text-fg-soft">{selected.name}</span>
          </>
        )}
        <span role="status" className="ml-auto shrink-0 pl-3 text-[#77777d]">
          {query.trim() && shown.length !== agents.length ? `${shown.length} of ` : ""}
          {agents.length} {agents.length === 1 ? "item" : "items"}, {running} running
        </span>
      </div>
    </div>
  );
}
