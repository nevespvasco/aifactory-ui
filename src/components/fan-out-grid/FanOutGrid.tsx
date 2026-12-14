import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent } from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** State of one fanned-out task. `starting`, `finishing` and `failing` are short visual phases. */
export type FanOutCellStatus = "pending" | "starting" | "running" | "finishing" | "failing" | "retrying" | "done";

/** Legend entry the grid can be narrowed to. */
export type FanOutFilter = "done" | "running" | "retrying";

/** When one task of a recorded run changes state, in seconds after mount. */
export interface FanOutTaskTiming {
  /** Dispatched (starts running). */
  start: number;
  /** Failed and waiting to retry. */
  retryAt?: number;
  /** Back to running after the retry wait. */
  resumeAt?: number;
  /** Finished. Omit for a task still in flight at the end of the record. */
  doneAt?: number;
}

export interface FanOutGridLabels {
  done: string;
  running: string;
  retrying: string;
  pending: string;
  /** Accessible name of the legend, whose entries filter the grid. */
  filters: string;
  /** Accessible name of the grid. */
  grid: (total: number) => string;
  /** Status line read by screen readers. */
  summary: (done: number, total: number) => string;
  /** Time label before the first task finishes. */
  soFar: (elapsed: string) => string;
  /** Time label once an estimate exists. */
  left: (seconds: number) => string;
  /** Time label once every task is done. */
  complete: string;
  /** Description of one task, announced while moving through the grid with the arrow keys. */
  task: (index: number, status: string) => string;
}

const defaultLabels: FanOutGridLabels = {
  done: "done",
  running: "running",
  retrying: "retrying",
  pending: "pending",
  filters: "Show only",
  grid: (total) => `${total} tasks – arrow keys move, Enter keeps the details`,
  summary: (done, total) => `${done} of ${total} done.`,
  soFar: (elapsed) => `${elapsed} so far`,
  left: (s) => `~${s}s left`,
  complete: "complete",
  task: (i, status) => `Task ${i + 1}: ${status}`,
};

export interface FanOutGridProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Short run label shown with the fan-out mark, e.g. "Fan-out". */
  title: string;
  /** What the run does, e.g. "Enrich 240 leads". */
  description?: string;
  /** Number of tasks in the fan-out. */
  total: number;
  /** Maximum tasks in flight at once. */
  concurrency?: number;
  /** Run the built-in simulation (tasks dispatch, run, retry and finish over time). */
  autoPlay?: boolean;
  /** Seed for the simulation's task durations and retries. */
  seed?: number;
  /** Share of tasks that fail once and are retried (0-1). */
  retryRate?: number;
  /** Seconds after mount before the first task is dispatched. */
  startDelay?: number;
  /** Recorded per-task timings that replace the seeded simulation (one entry per task, in order). */
  timings?: FanOutTaskTiming[];
  /** Expected seconds per task. When set, the time left is estimated from it and `concurrency` instead of from finished tasks. */
  taskSeconds?: number;
  /** Dollars charged when a task is dispatched. */
  costPerTask?: number;
  /** Dollars charged per second a task is in flight. */
  costPerSecond?: number;
  /** Static per-task states. When set, the simulation is ignored. */
  cells?: FanOutCellStatus[];
  /** Spend shown in the header (overrides the simulated value). */
  cost?: number;
  /** Time label shown in the header, e.g. "~15s left" (overrides the simulated value). */
  timeLabel?: string;
  /** Legend entry the grid is narrowed to (`null` shows every task). */
  filter?: FanOutFilter | null;
  defaultFilter?: FanOutFilter | null;
  onFilterChange?: (filter: FanOutFilter | null) => void;
  /** Task whose details are kept (Enter or click), by index. */
  selectedTask?: number | null;
  defaultSelectedTask?: number | null;
  onSelectedTaskChange?: (index: number | null) => void;
  /** Called once when every task is done. */
  onComplete?: () => void;
  labels?: Partial<FanOutGridLabels>;
}

/* ------------------------------------------------------------------ simulation */

interface Segment {
  at: number;
  status: FanOutCellStatus;
}
interface Task {
  segs: Segment[];
  dispatch: number;
  done: number;
}

const TICK_MS = 100;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const STARTING = 0.22;
const FINISHING = 0.12;
const FAILING = 0.14;

function buildSchedule(total: number, concurrency: number, seed: number, retryRate: number, startDelay: number): Task[] {
  const rand = rng(seed);
  const slots = Array.from({ length: Math.max(1, concurrency) }, (_, i) => startDelay + i * 0.004);
  const tasks: Task[] = [];
  let last = -Infinity;
  for (let i = 0; i < total; i++) {
    let k = 0;
    for (let j = 1; j < slots.length; j++) if (slots[j] < slots[k]) k = j;
    const t0 = Math.max(slots[k], last + (i < concurrency ? 0.004 : 0.03));
    last = t0;
    const segs: Segment[] = [{ at: t0, status: "starting" }];
    let t = t0 + STARTING;
    segs.push({ at: t, status: "running" });
    t += 0.1 + rand() * 1.0;
    if (rand() < retryRate) {
      segs.push({ at: t, status: "failing" });
      t += FAILING;
      segs.push({ at: t, status: "retrying" });
      t += 1.5 + rand() * 2.2;
      segs.push({ at: t, status: "running" });
      t += 0.4 + rand() * 0.9;
    }
    segs.push({ at: t, status: "finishing" });
    t += FINISHING;
    segs.push({ at: t, status: "done" });
    tasks.push({ segs, dispatch: t0, done: t });
    slots[k] = t + 0.04;
  }
  return tasks;
}

function fromTimings(total: number, timings: FanOutTaskTiming[]): Task[] {
  return Array.from({ length: total }, (_, i) => {
    const r = timings[i];
    if (!r) return { segs: [], dispatch: Infinity, done: Infinity };
    const segs: Segment[] = [{ at: r.start, status: "running" }];
    if (r.retryAt !== undefined) segs.push({ at: r.retryAt, status: "retrying" });
    if (r.resumeAt !== undefined) segs.push({ at: r.resumeAt, status: "running" });
    if (r.doneAt !== undefined) segs.push({ at: r.doneAt, status: "done" });
    return { segs, dispatch: r.start, done: r.doneAt ?? Infinity };
  });
}

function statusAt(task: Task, t: number): FanOutCellStatus {
  let s: FanOutCellStatus = "pending";
  for (const seg of task.segs) {
    if (seg.at > t + 1e-6) break;
    s = seg.status;
  }
  return s;
}

/** Seconds since the simulation started, advanced in steps of `TICK_MS`. */
function useElapsed(active: boolean, until: number) {
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    if (!active) return;
    let n = 0;
    setTicks(0);
    const id = setInterval(() => {
      n += 1;
      setTicks(n);
      if ((n * TICK_MS) / 1000 >= until) clearInterval(id);
    }, TICK_MS);
    return () => clearInterval(id);
  }, [active, until]);
  return (ticks * TICK_MS) / 1000;
}

/* ------------------------------------------------------------------ visuals */

const KEYFRAMES =
  "@keyframes ui-fogc-pop{from{transform:scale(.7)}50%{transform:scale(1.18)}}" +
  "@keyframes ui-fogc-breathe{0%,100%{opacity:.55}50%{opacity:1}}" +
  "@keyframes ui-fogc-cell-sweep{from{background-position:130% 0}to{background-position:-30% 0}}";

type Look = "pending" | "running" | "retrying" | "done";

const lookOf: Record<FanOutCellStatus, Look> = {
  pending: "pending",
  starting: "running",
  running: "running",
  finishing: "running",
  failing: "retrying",
  retrying: "retrying",
  done: "done",
};

const tone: Record<Look, string> = {
  pending: "bg-fill-soft [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.09)] light:bg-[rgb(0_0_0/0.035)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.07)]",
  running:
    "bg-[color-mix(in_srgb,#4fb0fe_24%,transparent)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#4fb0fe_50%,transparent)] light:bg-[rgb(0_96_226/0.12)] light:[box-shadow:inset_0_0_0_0.5px_rgb(0_96_226/0.36)]",
  retrying:
    "bg-[color-mix(in_srgb,#f2a15c_24%,transparent)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#f2a15c_50%,transparent)] light:bg-[rgb(255_156_0/0.19)] light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#f28a2e_45%,transparent)]",
  done: "bg-[color-mix(in_srgb,#7dcf9f_22%,transparent)] [box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#7dcf9f_42%,transparent)] light:bg-[rgb(95_200_138/0.2)] light:[box-shadow:inset_0_0_0_0.5px_color-mix(in_srgb,#5fc88a_38%,transparent)]",
};

const sweep =
  "after:pointer-events-none after:absolute after:inset-0 after:rounded-[inherit] after:bg-[linear-gradient(120deg,transparent_25%,rgb(255_255_255/0.24)_50%,transparent_75%)] after:bg-[length:220%_100%] after:bg-no-repeat after:content-[''] after:[animation:ui-fogc-cell-sweep_1.8s_ease-in-out_var(--fogc-sweep)_infinite]";

const enter = "animate-[ui-pop_0.42s_cubic-bezier(0.32,0.72,0.24,1)_var(--fogc-d)_backwards] [--pop-from:0.6]";

const FILTER_OF: Record<Look, FanOutFilter | null> = { pending: null, running: "running", retrying: "retrying", done: "done" };

function Cell({
  status,
  index,
  entered,
  changed,
  dimmed,
  active,
  id,
}: {
  status: FanOutCellStatus;
  index: number;
  entered: boolean;
  changed: boolean;
  dimmed: boolean;
  active: boolean;
  id: string;
}) {
  const look = lookOf[status];
  const style = { "--fogc-d": `${index * 2}ms`, "--fogc-sweep": `${-((index * 0.37) % 1.8).toFixed(2)}s` } as CSSProperties;
  return (
    <span
      id={id}
      data-index={index}
      data-status={status}
      style={style}
      className={cn(
        "relative block size-3 rounded-[3px] [transition:background-color_.36s_ease,box-shadow_.2s_ease,opacity_.22s_ease]",
        tone[look],
        look === "running" && sweep,
        changed && look === "done" && "animate-[ui-fogc-pop_0.42s_cubic-bezier(0.32,0.72,0.24,1)]",
        look === "retrying" && status === "retrying" && "animate-[ui-fogc-breathe_1.1s_ease-in-out_infinite]",
        !(changed && look === "done") && !(look === "retrying" && status === "retrying") && entered && enter,
        dimmed && "opacity-[.18]",
        active && "outline outline-1 outline-offset-1 outline-white/70",
      )}
    />
  );
}

function FanOutMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-[#4fb0fe] light:text-[rgb(0_96_226/0.765)]" fill="none" aria-hidden>
      <circle cx="3" cy="8" r="2" fill="currentColor" />
      <path d="M5 8h4M8 4.5c-.8 0-1 .6-1 1.4v4.2c0 .8.2 1.4 1 1.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="9.5" y="2.5" width="4" height="4" rx="1.2" fill="currentColor" />
      <rect x="9.5" y="6.5" width="4" height="3.5" rx="1" fill="currentColor" opacity=".55" />
      <rect x="9.5" y="10" width="4" height="4" rx="1.2" fill="currentColor" opacity=".35" />
    </svg>
  );
}

function formatElapsed(s: number) {
  const ms = Math.floor((s * 1000) / 25) * 25;
  return ms < 1000 ? `${ms}ms` : `${s.toFixed(1)}s`;
}

const COLS = 45;

/** Progress of a fan-out run: one cell per parallel task, coloured by state, with live counts, spend and ETA. */
export function FanOutGrid({
  title,
  description,
  total,
  concurrency = 16,
  autoPlay = true,
  seed = 7,
  retryRate = 0.1,
  startDelay = 0.25,
  timings,
  taskSeconds,
  costPerTask = 0.003,
  costPerSecond = 0.0067,
  cells: cellsProp,
  cost: costProp,
  timeLabel: timeLabelProp,
  filter: filterProp,
  defaultFilter = null,
  onFilterChange,
  selectedTask: selectedProp,
  defaultSelectedTask = null,
  onSelectedTaskChange,
  onComplete,
  labels: labelsProp,
  className,
  ...rest
}: FanOutGridProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const uid = useId();
  const simulate = !cellsProp && autoPlay;
  const schedule = useMemo(
    () => (timings ? fromTimings(total, timings) : buildSchedule(total, concurrency, seed, retryRate, startDelay)),
    [timings, total, concurrency, seed, retryRate, startDelay],
  );
  const end = schedule.reduce((m, task) => Math.max(m, ...task.segs.map((s) => s.at)), 0);
  const t = useElapsed(simulate, end + 0.1);

  const cells = useMemo<FanOutCellStatus[]>(
    () => cellsProp ?? schedule.map((task) => (simulate ? statusAt(task, t) : "pending")),
    [cellsProp, schedule, simulate, t],
  );
  const initial = useRef(cells);

  const [filter, setFilter] = useControllableState<FanOutFilter | null>({
    value: filterProp,
    defaultValue: defaultFilter,
    onChange: onFilterChange,
  });
  const [selected, setSelected] = useControllableState<number | null>({
    value: selectedProp,
    defaultValue: defaultSelectedTask,
    onChange: onSelectedTaskChange,
  });
  const [cursor, setCursor] = useState<number | null>(null);

  const counts = { done: 0, running: 0, retrying: 0 };
  for (const c of cells) {
    if (c === "done") counts.done++;
    else if (c === "retrying") counts.retrying++;
    else if (c !== "pending") counts.running++;
  }
  const complete = counts.done === total && total > 0;

  useEffect(() => {
    if (complete) onComplete?.();
  }, [complete, onComplete]);

  let simCost = 0;
  let doneDur = 0;
  if (simulate) {
    for (const task of schedule) {
      if (task.dispatch > t + 1e-6) continue;
      simCost += costPerTask + costPerSecond * (Math.min(t, task.done) - task.dispatch);
      if (task.done <= t + 1e-6) doneDur += task.done - task.dispatch;
    }
  }
  const cost = costProp ?? simCost;
  let timeLabel = timeLabelProp;
  if (timeLabel === undefined) {
    if (complete) timeLabel = labels.complete;
    else if (counts.done === 0) timeLabel = labels.soFar(formatElapsed(simulate ? t : 0));
    else {
      const left =
        taskSeconds !== undefined
          ? ((total - counts.done) * taskSeconds) / Math.max(1, concurrency)
          : ((total - counts.done) * (doneDur / counts.done)) / Math.max(1, counts.running);
      timeLabel = labels.left(Math.max(1, Math.round(left)));
    }
  }

  const statusName = (s: FanOutCellStatus) => {
    const look = lookOf[s];
    return look === "pending" ? labels.pending : labels[look];
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const cols = Math.min(COLS, Math.max(1, total));
    const from = cursor ?? selected ?? 0;
    let next: number | null = null;
    if (e.key === "ArrowRight") next = from + 1;
    else if (e.key === "ArrowLeft") next = from - 1;
    else if (e.key === "ArrowDown") next = from + cols;
    else if (e.key === "ArrowUp") next = from - cols;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = total - 1;
    else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setSelected((s) => (s === from ? null : from));
      setCursor(from);
      return;
    } else if (e.key === "Escape") {
      setCursor(null);
      setSelected(null);
      return;
    }
    if (next === null) return;
    e.preventDefault();
    setCursor(Math.min(total - 1, Math.max(0, next)));
  };

  const shown = cursor ?? selected;
  const statusId = `${uid}-status`;

  return (
    <div
      className={cn("@container relative w-full max-w-[756px] text-[13px] leading-5 text-fg-soft", className)}
      {...rest}
    >
      <style href="ui-fan-out-grid" precedence="default">
        {KEYFRAMES}
      </style>
      <div className="mb-4 flex h-5 min-w-0 items-center gap-2">
        <FanOutMark />
        <span className="shrink-0 font-medium text-white">{title}</span>
        {description && <span className="min-w-0 truncate text-subtle">{description}</span>}
        <div className="ml-auto flex shrink-0 items-center gap-[14px] text-[12px] leading-4 tabular-nums">
          <span className="text-subtle">
            <b className="font-medium text-fg">{counts.done}</b> / {total}
          </span>
          <b className="font-medium text-fg">${cost < 0.005 ? "0" : cost.toFixed(2)}</b>
          <span className="text-subtle">{timeLabel}</span>
        </div>
      </div>

      <div className="rounded-[10px] bg-card px-[14px] pt-[14px] pb-[11px] ring-card">
        <div
          role="group"
          tabIndex={0}
          aria-label={labels.grid(total)}
          aria-describedby={statusId}
          aria-activedescendant={shown != null ? `${uid}-c${shown}` : undefined}
          onKeyDown={onKeyDown}
          onBlur={() => setCursor(null)}
          onClick={(e) => {
            const i = Number((e.target as HTMLElement).dataset.index);
            if (Number.isInteger(i)) setSelected((s) => (s === i ? null : i));
          }}
          className="group/grid grid grid-cols-[repeat(45,12px)] justify-between gap-y-1 rounded-[4px] p-0.5 @max-[600px]:grid-cols-[repeat(auto-fill,12px)] @max-[600px]:justify-start @max-[600px]:gap-x-1"
        >
          {cells.map((s, i) => {
            const look = lookOf[s];
            return (
              <Cell
                key={i}
                id={`${uid}-c${i}`}
                status={s}
                index={i}
                entered={simulate}
                changed={s !== (initial.current[i] ?? s)}
                dimmed={filter !== null && FILTER_OF[look] !== filter}
                active={shown === i}
              />
            );
          })}
        </div>

        <div role="group" aria-label={labels.filters} className="-mx-1 mt-[9px] flex w-fit flex-wrap gap-0.5">
          {(["done", "running", "retrying"] as const).map((k) => {
            const on = filter === k;
            return (
              <button
                key={k}
                type="button"
                aria-pressed={on}
                onClick={() => setFilter((f) => (f === k ? null : k))}
                className={cn(
                  "flex h-6 items-center gap-1.5 rounded-[6px] px-1.5 text-[12px] leading-4 [transition:color_.16s_ease,background-color_.16s_ease,opacity_.2s_ease] hover:bg-white/8 hover:text-white/90",
                  on ? "bg-white/8 text-white/90" : "text-white/50 light:text-black/60",
                  filter !== null && !on && "opacity-45",
                )}
              >
                <span className={cn("size-2 rounded-[2.5px]", tone[k])} />
                <span className="text-white/90 tabular-nums">{counts[k]}</span>
                {labels[k]}
              </button>
            );
          })}
        </div>
      </div>
      <div id={statusId} className="absolute size-px overflow-hidden whitespace-nowrap text-fg-soft [clip-path:inset(50%)]">
        {labels.summary(counts.done, total)}
      </div>
      <div aria-live="polite" className="absolute size-px overflow-hidden whitespace-nowrap [clip-path:inset(50%)]">
        {cursor !== null ? labels.task(cursor, statusName(cells[cursor] ?? "pending")) : null}
      </div>
    </div>
  );
}
