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
import { useReducedMotion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  LayoutGrid,
  List,
  Search,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type FinderAgentStatus =
  "running" | "waiting" | "idle" | "done" | "failed";
export type FinderView = "grid" | "list";

export interface FinderStat {
  /** Row label, e.g. "Tool calls". */
  label: string;
  /** Value. Numbers are formatted with thousands separators. */
  value: number | string;
  /** `danger` paints the value red with a leading dot. */
  tone?: "default" | "danger";
  /** Colour of a dot shown before the value (e.g. a status dot). */
  dot?: string;
  /** Icon shown before the value (e.g. a model logo). */
  icon?: ReactNode;
  /** While `autoPlay` is on, a numeric value grows by this amount on every tick. */
  increment?: number;
  /** Formats a numeric value of this row (e.g. a cost), in place of the window's number format. */
  format?: (value: number) => string;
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
  /** Short counts, e.g. "2 subagents, 2 documents": part of the accessible name. */
  summary?: string;
  /** Counts shown after the kind in the inspector subtitle ("Agent · 2 subagents"); defaults to `summary`. */
  caption?: string;
  /** Number of subagents; a list row with subagents shows a disclosure chevron. */
  subagents?: number;
  /** Model name, shown in the list and as a row of the inspector. */
  model?: string;
  /** Logo of the model. */
  modelIcon?: ReactNode;
  /** Tokens used, shown in the list. */
  tokens?: number;
  /** Rows shown in the inspector when the agent is selected. */
  stats?: FinderStat[];
  /** Disables selection and opening. */
  disabled?: boolean;
}

/** Every UI text of the window, so it can be translated. Entries with values are functions. */
export interface AgentFinderLabels {
  /** Accessible name of the back button. */
  back: string;
  /** Accessible name of the forward button. */
  forward: string;
  /** Accessible name of the grid / list toggle. */
  view: string;
  /** Grid option of the toggle. */
  icons: string;
  /** List option of the toggle. */
  list: string;
  /** Accessible name of the whole window. */
  window: (title: string) => string;
  /** Accessible name of the search field. */
  search: (title: string) => string;
  /** Accessible name of the folder list. */
  agentsOf: (title: string) => string;
  /** Model column and inspector row. */
  model: string;
  /** Tokens column. */
  tokens: string;
  /** Empty state when the search matches nothing. */
  noMatch: (query: string) => string;
  /** List header: name column. */
  name: string;
  /** List header: status column. */
  statusColumn: string;
  /** Accessible name of a progress bar, and list header: progress column. */
  progress: string;
  /** Text of a status, e.g. "Running". */
  status: (status: FinderAgentStatus) => string;
  /** Accessible name of a folder: its name, its status text (null without status) and its summary. */
  agentStatus: (
    name: string,
    status: string | null,
    summary?: string,
  ) => string;
  /** Accessible name of the inspector. */
  details: string;
  /** Inspector subtitle of a selected agent without status. */
  agent: string;
  /** Inspector stats heading of a selected agent ("Information"). */
  thisAgent: string;
  /** Inspector subtitle without selection, e.g. "4 agents, 2 running". */
  agentSummary: (agents: number, running: number) => string;
  /** Path bar status, e.g. "2 of 4 items, 1 running" (`shown` is set while a search filters). */
  itemSummary: (items: number, running: number, shown?: number) => string;
}

export interface AgentFinderProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "title" | "onSelect"
> {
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
  /** Initial search text when uncontrolled. */
  defaultQuery?: string;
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
  /** Delay before the first live tick, in ms. */
  startDelayMs?: number;
  /** Icon tint of the folders (front colour). */
  icon?: ReactNode;
  /** Locale of the stat numbers. Defaults to English digits grouping (`1,234`). */
  locale?: string;
  /** Formats a numeric stat value; replaces `locale`. */
  formatNumber?: (value: number) => string;
  /** Override any UI text. */
  labels?: Partial<AgentFinderLabels>;
}

const STATUS_LABEL: Record<FinderAgentStatus, string> = {
  running: "Running",
  waiting: "Waiting",
  idle: "Idle",
  done: "Done",
  failed: "Failed",
};
const defaultLabels: AgentFinderLabels = {
  back: "Back",
  forward: "Forward",
  view: "View",
  icons: "Icons",
  list: "List",
  window: (title) => `${title} – Finder`,
  search: (title) => `Search in ${title}`,
  agentsOf: (title) => title,
  model: "Model",
  tokens: "Tokens",
  noMatch: (q) => `No agents match “${q}”.`,
  name: "Name",
  statusColumn: "Status",
  progress: "Progress",
  status: (s) => STATUS_LABEL[s],
  agentStatus: (name, status, summary) =>
    `${name}${status ? `, ${status}` : ""}${summary ? `, ${summary}` : ""}`,
  details: "Preview",
  agent: "Agent",
  thisAgent: "Information",
  agentSummary: (n, running) =>
    `${n} ${n === 1 ? "agent" : "agents"}, ${running} running`,
  itemSummary: (n, running, shown) =>
    `${shown === undefined ? "" : `${shown} of `}${n} ${n === 1 ? "item" : "items"}, ${running} running`,
};
const STATUS_DOT: Partial<Record<FinderAgentStatus, string>> = {
  running: "#0a84ff",
  waiting: "#ff9f0a",
  failed: "#ff453a",
};

const EASE_GROW = "cubic-bezier(0.32,0.72,0.24,1)";

/** macOS-style folder with an embossed pixel glyph. Drawn on a 64x64 grid, the folder sits in its upper part. */
export function FinderFolder({
  pattern,
  pulse = false,
  size = 64,
  className,
}: {
  /** Glyph rows of `1`/`0`. Omit for a plain folder. */
  pattern?: string[];
  /** Animates the glyph dots in a wave (running agent). */
  pulse?: boolean;
  /** Width and height in px. */
  size?: number;
  className?: string;
}) {
  const id = useId();
  const reduced = useReducedMotion();
  const cols = Math.max(...(pattern ?? []).map((r) => r.length), 1);
  const x0 = 32 - (cols * 5.5 - 1.5) / 2;
  const animate = pulse && !reduced;
  return (
    <svg
      aria-hidden
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={cn("shrink-0 overflow-visible", className)}
    >
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#70bff9" />
          <stop offset="1" stopColor="#43a4eb" />
        </linearGradient>
      </defs>
      <g transform="translate(5 10.5)">
        <path
          d="M1 3.2A3.2 3.2 0 0 1 4.2 0h13.6c1.5 0 2.3.5 3.3 1.6l2.2 2.5c.6.7 1.2.9 2.2.9h24.3A3.2 3.2 0 0 1 53 8.2V20H1Z"
          fill="#2e8be0"
        />
        <rect
          x="0"
          y="8.6"
          width="54"
          height="35.4"
          rx="3"
          fill={`url(#${id}f)`}
        />
        <rect
          x="0.4"
          y="9"
          width="53.2"
          height="34.6"
          rx="2.7"
          fill="none"
          stroke="#fff"
          strokeOpacity="0.16"
          strokeWidth="0.6"
        />
      </g>
      {pattern && (
        <g fill="#2777cd">
          {pattern.flatMap((row, y) =>
            [...row].map((c, x) =>
              c === "1" ? (
                <g
                  key={`${x}-${y}`}
                  className={
                    animate
                      ? "animate-[ui-pixel_1.2s_ease-in-out_infinite] [--pixel-min:0.25]"
                      : undefined
                  }
                  style={
                    animate
                      ? { animationDelay: `${(x + y) * 0.12}s` }
                      : undefined
                  }
                >
                  <rect
                    x={x0 + x * 5.5}
                    y={27.5 + y * 5.5}
                    width={4}
                    height={4.5}
                    rx={1}
                  />
                </g>
              ) : null,
            ),
          )}
        </g>
      )}
    </svg>
  );
}

function Dot({ color, className }: { color?: string; className?: string }) {
  if (!color) return null;
  return (
    <i
      aria-hidden
      className={cn("block size-1.5 shrink-0 rounded-[50%]", className)}
      style={{ background: color }}
    />
  );
}

function ProgressBar({
  value,
  label,
  className,
}: {
  value: number;
  label: string;
  className?: string;
}) {
  return (
    <span
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      className={cn(
        "block h-1 overflow-hidden rounded-[2px] bg-white/14 light:bg-black/10",
        className,
      )}
    >
      <i
        className="block h-full rounded-[2px] bg-[#0a84ff] transition-[width] duration-[600ms]"
        style={{
          width: `${Math.min(Math.max(value, 0), 1) * 100}%`,
          transitionTimingFunction: EASE_GROW,
        }}
      />
    </span>
  );
}

function StatRows({
  label,
  stats,
  format,
}: {
  label: string;
  stats: FinderStat[];
  format: (v: number | string) => string | number;
}) {
  if (!stats.length) return null;
  return (
    <div className="mt-[17px] w-full shrink-0 text-left">
      <h4 className="pb-[7px] text-[12px] leading-[15px] font-semibold text-white/88 light:text-black/85 [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.12)]">
        {label}
      </h4>
      <dl className="mt-0.5">
        {stats.map((s) => (
          <div
            key={s.label}
            className="flex h-[26px] items-center justify-between gap-3 text-[12px] leading-[15px] [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.06)]"
          >
            <dt className="truncate text-white/50 light:text-black/60">{s.label}</dt>
            <dd
              className={cn(
                "flex shrink-0 items-center gap-[5px] tabular-nums",
                s.tone === "danger" ? "text-[#ff7b6b] light:text-[#d72400]" : "text-white/88 light:text-black/85",
              )}
            >
              <Dot color={s.tone === "danger" ? "#ff453a" : s.dot} />
              {s.icon}
              {s.icon ? (
                <span className="ml-px">{typeof s.value === "number" && s.format ? s.format(s.value) : format(s.value)}</span>
              ) : typeof s.value === "number" && s.format ? (
                s.format(s.value)
              ) : (
                format(s.value)
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

const navBtn =
  "grid size-7 place-items-center rounded-md text-white/62 disabled:pointer-events-none disabled:text-white/22";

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
  defaultQuery = "",
  onQueryChange,
  searchPlaceholder = "Search",
  onBack,
  onForward,
  autoPlay = true,
  tickMs = 1500,
  startDelayMs = 0,
  icon,
  locale = "en",
  formatNumber,
  labels: labelOverrides,
  className,
  ...props
}: AgentFinderProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const fmt = (v: number | string) =>
    typeof v === "number"
      ? formatNumber
        ? formatNumber(v)
        : v.toLocaleString(locale)
      : v;
  const reduced = useReducedMotion();
  const live = autoPlay && !reduced;

  const [view, setView] = useControllableState<FinderView>({
    value: viewProp,
    defaultValue: defaultView,
    onChange: onViewChange,
  });
  const [selectedId, select] = useControllableState<string | null>({
    value: selectedProp,
    defaultValue: defaultSelectedId,
    onChange: onSelect,
  });
  const [query, setQuery] = useControllableState({
    value: queryProp,
    defaultValue: defaultQuery,
    onChange: onQueryChange,
  });
  const [ticks, setTicks] = useState(0);

  useEffect(() => {
    if (!live) return;
    let interval: ReturnType<typeof setInterval> | undefined;
    const tick = () => setTicks((n) => n + 1);
    const start = setTimeout(() => {
      tick();
      interval = setInterval(tick, tickMs);
    }, startDelayMs);
    return () => {
      clearTimeout(start);
      clearInterval(interval);
    };
  }, [live, tickMs, startDelayMs]);
  useEffect(() => setTicks(0), [agents, stats]);

  const liveStats = (list: FinderStat[]) =>
    list.map((s) =>
      typeof s.value === "number" && s.increment
        ? { ...s, value: s.value + s.increment * ticks }
        : s,
    );
  const progressOf = (a: FinderAgent) =>
    Math.min(
      (a.progress ?? 0) +
        (a.status === "running"
          ? (a.progressStep ?? 0) * (live ? ticks : 0)
          : 0),
      1,
    );

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? agents.filter((a) => a.name.toLowerCase().includes(q)) : agents;
  }, [agents, query]);

  const viewSeen = useRef(view);
  const viewChanged = useRef(false);
  if (viewSeen.current !== view) {
    viewSeen.current = view;
    viewChanged.current = true;
  }
  const popped = !viewChanged.current;
  const running = agents.filter((a) => a.status === "running").length;
  const selected = agents.find((a) => a.id === selectedId) ?? null;

  const itemRefs = useRef(new Map<string, HTMLElement>());
  const gridRef = useRef<HTMLDivElement>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const tabId = shown.some((a) => a.id === focusId)
    ? focusId
    : (shown.find((a) => a.id === selectedId) ?? shown[0])?.id;

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = shown.findIndex((a) => a.id === tabId);
    if (i < 0) return;
    let cols = 1;
    if (view === "grid" && gridRef.current) {
      cols = Math.max(
        getComputedStyle(gridRef.current).gridTemplateColumns.split(" ").length,
        1,
      );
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
    role: view === "grid" ? ("option" as const) : ("row" as const),
    "aria-selected": a.id === selectedId,
    "aria-disabled": a.disabled || undefined,
    "aria-label": t.agentStatus(
      a.name,
      a.status ? t.status(a.status) : null,
      view === "list" && a.model
        ? [a.model, a.summary].filter(Boolean).join(", ")
        : a.summary,
    ),
    tabIndex: a.id === tabId ? 0 : -1,
    onFocus: () => {
      setFocusId(a.id);
      if (!a.disabled) select(a.id);
    },
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!a.disabled) select(a.id);
    },
    onDoubleClick: () => {
      if (!a.disabled) onOpen?.(a);
    },
  });

  const selectedStats: FinderStat[] = selected
    ? [
        ...(selected.status
          ? [
              {
                label: t.statusColumn,
                value: t.status(selected.status),
                dot: STATUS_DOT[selected.status],
              },
            ]
          : []),
        ...(selected.model
          ? [
              {
                label: t.model,
                value: selected.model,
                icon: selected.modelIcon,
              },
            ]
          : []),
        ...(selected.stats ?? []),
      ]
    : [];
  const inspectorSubtitle = selected
    ? (selected.caption ?? selected.summary)
      ? `${t.agent} · ${selected.caption ?? selected.summary}`
      : t.agent
    : t.agentSummary(agents.length, running);
  const runSelected = !selected;
  const folderPattern = selected ? selected.pattern : pattern;

  return (
    <div
      role="region"
      aria-label={t.window(title)}
      {...props}
      className={cn("h-[27.5rem] w-[50.25rem] max-w-full [font-family:-apple-system,BlinkMacSystemFont,system-ui,sans-serif]", className)}
    >
      <div className="flex size-full flex-col overflow-hidden rounded-[14px] bg-surface ring-card-soft">
        <div className="flex h-[52px] shrink-0 items-center bg-surface pr-3 pl-2.5 [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.12)] light:[box-shadow:inset_0_-0.5px_0_0_rgb(0_0_0/0.1)]">
          <button
            type="button"
            aria-label={t.back}
            disabled={!onBack}
            onClick={onBack}
            className={navBtn}
          >
            <ChevronLeft aria-hidden className="size-4" strokeWidth={1.75} />
          </button>
          <button
            type="button"
            aria-label={t.forward}
            disabled={!onForward}
            onClick={onForward}
            className={cn(navBtn, "ml-0.5")}
          >
            <ChevronRight aria-hidden className="size-4" strokeWidth={1.75} />
          </button>
          <div className="ml-2.5 min-w-0 flex-1">
            <b className="block truncate text-[15px] leading-[19px] font-semibold text-white/88 light:text-black/85">
              {title}
            </b>
            {subtitle && (
              <span className="block truncate text-[11px] leading-[14px] tabular-nums text-white/50 light:text-black/60">
                {subtitle}
              </span>
            )}
          </div>
          <span
            role="radiogroup"
            aria-label={t.view}
            className="ml-3 flex h-7 shrink-0 items-center gap-0.5 rounded-[7px] bg-white/7 p-0.5"
          >
            {(
              [
                ["grid", t.icons, LayoutGrid],
                ["list", t.list, List],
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
                  "grid h-6 w-[30px] place-items-center rounded-[5px] transition-[background-color,color,box-shadow] duration-[1ms]",
                  view === v
                    ? "bg-surface text-white/88 light:text-black/85 [box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_0_rgb(0_0_0/0.12)]"
                    : "text-white/62",
                )}
              >
                <Icon aria-hidden className="size-4" strokeWidth={1.75} />
              </button>
            ))}
          </span>
          <label className="ml-2.5 flex h-7 w-[170px] shrink-0 items-center gap-1.5 rounded-[7px] bg-white/7 px-[9px] text-white/50 light:text-black/60 [box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0)] transition-[background-color,box-shadow] duration-[160ms] ease-[ease] focus-within:bg-surface focus-within:[box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.24)]">
            <Search
              aria-hidden
              className="size-[13px] shrink-0"
              strokeWidth={2.25}
            />
            <input
              type="text"
              aria-label={t.search(title)}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-7 w-full min-w-0 bg-transparent text-[0.84375rem] text-white/88 light:text-black/85 outline-none placeholder:text-white/42"
            />
          </label>
        </div>

        <div className="flex min-h-0 flex-1">
          <div
            role={view === "grid" ? "listbox" : "treegrid"}
            aria-label={t.agentsOf(title)}
            aria-orientation={view === "grid" ? "horizontal" : undefined}
            key={view}
            onKeyDown={onKeyDown}
            className="min-w-0 flex-1 animate-[ui-in_0.26s_cubic-bezier(0.32,0.72,0.24,1)_both] overflow-hidden [--in-scale:0.985] [--in-y:0px]"
          >
            {shown.length === 0 ? (
              <p
                role="presentation"
                className="px-6 py-10 text-center text-[0.78125rem] text-white/50 light:text-black/60"
              >
                {t.noMatch(query)}
              </p>
            ) : view === "grid" ? (
              <div
                ref={gridRef}
                onClick={() => select(null)}
                className="grid h-full overflow-y-auto grid-cols-[repeat(auto-fill,minmax(104px,1fr))] content-start gap-x-[6.5px] gap-y-[17px] px-[19px] pt-[18px] pb-4"
              >
                {shown.map((a, i) => {
                  const sel = a.id === selectedId;
                  const run = a.status === "running";
                  return (
                    <div
                      key={a.id}
                      {...itemProps(a)}
                      style={
                        popped ? { animationDelay: `${i * 24}ms` } : undefined
                      }
                      className={cn(
                        "group flex h-[107px] cursor-default flex-col items-center outline-none select-none",
                        popped &&
                          "animate-[ui-fade_0.3s_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                        a.disabled && "opacity-45",
                      )}
                    >
                      <span
                        className={cn(
                          "relative mt-1 block size-[76px] shrink-0 rounded-[8px] p-1.5 transition-[background-color] duration-[1ms]",
                          sel ? "bg-white/10" : "group-focus:bg-white/10",
                        )}
                      >
                        <FinderFolder pattern={a.pattern} pulse={run && live} />
                        {run && (
                          <ProgressBar
                            value={progressOf(a)}
                            label={t.progress}
                            className="absolute bottom-[3px] left-3 w-[52px]"
                          />
                        )}
                      </span>
                      <span
                        className={cn(
                          "mt-1 flex max-w-full items-center gap-1 rounded-[4px] px-[6.75px] py-px text-[12px] leading-[15px] transition-[background-color,color] duration-[1ms]",
                          sel
                            ? "bg-[#0a5fd1] text-white"
                            : "text-white/88 light:text-black/85 group-focus:bg-[#0a5fd1] group-focus:text-white light:group-focus:text-white",
                        )}
                      >
                        <Dot
                          color={a.status ? STATUS_DOT[a.status] : undefined}
                          className={cn(
                            "transition-[box-shadow] duration-[1ms]",
                            sel
                              ? "ring-1 ring-white/70"
                              : "group-focus:ring-1 group-focus:ring-white/70",
                          )}
                        />
                        <span className="truncate">{a.name}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div
                ref={gridRef}
                onClick={() => select(null)}
                className="h-full overflow-y-auto"
              >
                <div
                  role="row"
                  className="grid h-[26px] grid-cols-[minmax(0,1fr)_92.5px_143.5px_82px] items-center bg-surface px-2.5 text-[11px] font-medium leading-[13px] text-white/62 [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.12)]"
                >
                  <span role="columnheader" className="pl-7">{t.name}</span>
                  <span role="columnheader" className="border-l border-white/8 pl-3.5">
                    {t.statusColumn}
                  </span>
                  <span role="columnheader" className="border-l border-white/8 pl-3.5">
                    {t.model}
                  </span>
                  <span role="columnheader" className="border-l border-white/8 pr-3.5 text-right">
                    {t.tokens}
                  </span>
                </div>
                <div className="px-2.5">
                  {shown.map((a, i) => {
                    const sel = a.id === selectedId;
                    const run = a.status === "running";
                    return (
                      <div
                        key={a.id}
                        {...itemProps(a)}
                        style={
                          popped ? { animationDelay: `${i * 24}ms` } : undefined
                        }
                        className={cn(
                          "group grid h-6 cursor-default grid-cols-[minmax(0,1fr)_92.5px_143.5px_82px] items-center rounded-[5px] text-[13px] leading-[16px] outline-none select-none",
                          popped &&
                            "animate-[ui-fade_0.3s_cubic-bezier(0.32,0.72,0.24,1)_backwards]",
                          sel
                            ? "bg-[#0a5fd1] text-white"
                            : cn("text-white/88 light:text-black/85", i % 2 === 1 && "bg-white/4"),
                          a.disabled && "opacity-45",
                        )}
                      >
                        <span role="gridcell" className="flex min-w-0 items-center pl-2">
                          <ChevronRight
                            aria-hidden
                            className={cn(
                              "size-2.5 shrink-0 text-white/42",
                              !a.subagents && "invisible",
                            )}
                            strokeWidth={2}
                          />
                          <FinderFolder size={16} className="ml-2" />
                          <span className="ml-1.5 truncate">{a.name}</span>
                          <Dot
                            color={a.status ? STATUS_DOT[a.status] : undefined}
                            className={cn(
                              "ml-1.5 transition-[box-shadow] duration-[1ms]",
                              sel
                                ? "ring-1 ring-white/70"
                                : "group-focus:ring-1 group-focus:ring-white/70",
                            )}
                          />
                        </span>
                        <span
                          role="gridcell"
                          className={cn(
                            "pl-3.5",
                            sel ? "text-white/90" : "text-white/62",
                          )}
                        >
                          {run ? (
                            <ProgressBar
                              value={progressOf(a)}
                              label={t.progress}
                              className={cn("w-16", sel && "bg-white/25")}
                            />
                          ) : a.status ? (
                            t.status(a.status)
                          ) : (
                            "–"
                          )}
                        </span>
                        <span
                          role="gridcell"
                          className={cn(
                            "flex min-w-0 items-center gap-[7px] pl-[15px]",
                            sel ? "text-white/90" : "text-white/62",
                          )}
                        >
                          {a.modelIcon}
                          <span className="truncate">{a.model ?? "–"}</span>
                        </span>
                        <span
                          role="gridcell"
                          className={cn(
                            "pr-3.5 text-right tabular-nums",
                            sel ? "text-white/90" : "text-white/62",
                          )}
                        >
                          <span>{a.tokens === undefined ? "–" : fmt(a.tokens)}</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <aside
            aria-label={t.details}
            aria-live="off"
            tabIndex={0}
            className="flex w-[220px] shrink-0 flex-col items-center overflow-y-auto outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#4d8dff] px-4 pt-[22px] pb-3 text-center [box-shadow:inset_0.5px_0_0_0_rgb(255_255_255/0.12)] [scrollbar-width:none]"
          >
            <span className="relative block h-[108px] w-[88px] shrink-0 animate-[ui-fade_0.28s_cubic-bezier(0.32,0.72,0.24,1)_both]">
              <span
                className={cn(
                  "absolute left-0 block",
                  selected ? "top-[5px]" : "top-2.5",
                )}
              >
                {icon ?? (
                  <FinderFolder
                    pattern={folderPattern}
                    pulse={!!selected && selected.status === "running" && live}
                    size={88}
                  />
                )}
              </span>
              {selected?.status === "running" && (
                <ProgressBar
                  value={progressOf(selected)}
                  label={t.progress}
                  className="absolute top-[99px] left-2 w-[72px]"
                />
              )}
            </span>
            <p className="mt-[9px] max-w-full shrink-0 truncate text-[15px] leading-[18px] font-semibold text-white/88 light:text-black/85">
              {selected ? selected.name : title}
            </p>
            <p className="mt-[3px] max-w-full shrink-0 text-left text-[12px] leading-[15px] text-white/50 light:text-black/60">
              {inspectorSubtitle}
            </p>
            {(selected ? selected.detail : subtitle) && (
              <p className="mt-[11px] w-full shrink-0 text-[12px] leading-[15.5px] text-white/62">
                {selected ? selected.detail : subtitle}
              </p>
            )}
            <StatRows
              label={selected ? t.thisAgent : statsLabel}
              stats={liveStats(runSelected ? stats : selectedStats)}
              format={fmt}
            />
          </aside>
        </div>

        <div className="flex h-[26px] shrink-0 items-center pr-3 pl-3 text-[11px] leading-[13px] [box-shadow:inset_0_0.5px_0_0_rgb(255_255_255/0.12)]">
          <button
            type="button"
            onClick={() => select(null)}
            className="flex h-5 items-center gap-1 rounded px-1 text-white/88 light:text-black/85 transition-[background-color] duration-[15ms] hover:bg-white/8"
          >
            <FinderFolder size={14} />
            <span className="leading-4">{title}</span>
          </button>
          <span role="status" className="ml-auto shrink-0 text-white/50 light:text-black/60">
            {t.itemSummary(
              agents.length,
              running,
              query.trim() && shown.length !== agents.length
                ? shown.length
                : undefined,
            )}
          </span>
        </div>
      </div>
    </div>
  );
}
