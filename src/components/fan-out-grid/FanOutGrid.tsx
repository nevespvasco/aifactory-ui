import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { motion, useReducedMotion, type TargetAndTransition } from "motion/react";
import { cn } from "@/lib/cn";

/** State of one fanned-out task. `starting`, `finishing` and `failing` are short visual phases. */
export type FanOutCellStatus = "pending" | "starting" | "running" | "finishing" | "failing" | "retrying" | "done";

export interface FanOutGridProps {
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
  /** Called once when every task is done. */
  onComplete?: () => void;
  className?: string;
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

function statusAt(task: Task, t: number): FanOutCellStatus {
  let s: FanOutCellStatus = "pending";
  for (const seg of task.segs) {
    if (seg.at > t) break;
    s = seg.status;
  }
  return s;
}

function useElapsed(active: boolean, until: number) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!active) return;
    const start = performance.now();
    const id = setInterval(() => {
      const e = (performance.now() - start) / 1000;
      setElapsed(e);
      if (e >= until) clearInterval(id);
    }, 33);
    return () => clearInterval(id);
  }, [active, until]);
  return elapsed;
}

/* ------------------------------------------------------------------ visuals */

const cellBase = "block aspect-square rounded-[0.1875rem] border bg-[length:250%_100%]";

const cellStyles: Record<FanOutCellStatus, string> = {
  pending: "border-[#38383a] bg-[#252527]",
  starting:
    "border-[#4a4a4e] bg-[linear-gradient(110deg,#333336_25%,#8a8a8f_50%,#333336_75%)] animate-shimmer",
  running:
    "border-[#46617a] bg-[linear-gradient(110deg,#263f52_25%,#5b7c99_50%,#263f52_75%)] animate-shimmer",
  finishing: "border-[#46617a] bg-[#284253]",
  failing: "border-[#46617a] bg-[#284253]",
  retrying: "border-[#7a5a3e] bg-[#4b392e] animate-pulse-soft",
  done: "border-[#5e746c] bg-[#2b473b]",
};

const POP: TargetAndTransition = {
  scale: [0.5, 1.2, 1],
  transition: { duration: 0.5, times: [0, 0.4, 1], ease: "easeOut" },
};
const cellMotion: Record<FanOutCellStatus, TargetAndTransition> = {
  pending: { scale: 1 },
  starting: { scale: 1 },
  running: { scale: 1, transition: { duration: 0.2 } },
  finishing: { scale: 0.5, transition: { duration: FINISHING, ease: "easeIn" } },
  failing: { scale: 0.5, transition: { duration: FAILING, ease: "easeIn" } },
  retrying: POP,
  done: POP,
};

function Cell({ status, index, reduce }: { status: FanOutCellStatus; index: number; reduce: boolean }) {
  // `reduce` also disables the mount fade for static grids.
  const style = { animationDuration: "1.8s", animationDelay: `${-((index * 0.37) % 1.8)}s` } as CSSProperties;
  return (
    <motion.span
      aria-hidden
      className={cn(cellBase, cellStyles[status])}
      style={style}
      initial={reduce ? false : { opacity: 0 }}
      animate={reduce ? { opacity: 1 } : { opacity: 1, ...cellMotion[status] }}
      transition={{ opacity: { duration: 0.25, delay: reduce ? 0 : 0.12 + index * 0.0016 } }}
    />
  );
}

function FanOutMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4 shrink-0 text-[#5aa6ee]" fill="none" aria-hidden>
      <circle cx="3" cy="8" r="2" fill="currentColor" />
      <path d="M5 8h4M8 4.5c-.8 0-1 .6-1 1.4v4.2c0 .8.2 1.4 1 1.4" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <rect x="9.5" y="2.5" width="4" height="4" rx="1.2" fill="currentColor" />
      <rect x="9.5" y="6.5" width="4" height="3.5" rx="1" fill="currentColor" opacity=".55" />
      <rect x="9.5" y="10" width="4" height="4" rx="1.2" fill="currentColor" opacity=".35" />
    </svg>
  );
}

const legendDot: Record<"done" | "running" | "retrying", string> = {
  done: "border-[#5e746c] bg-[#2b473b]",
  running: "border-[#46617a] bg-[#284253]",
  retrying: "border-[#7a5a3e] bg-[#4b392e]",
};

function formatElapsed(s: number) {
  const ms = Math.floor((s * 1000) / 25) * 25;
  return ms < 1000 ? `${ms}ms` : `${s.toFixed(1)}s`;
}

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
  costPerTask = 0.003,
  costPerSecond = 0.0067,
  cells: cellsProp,
  cost: costProp,
  timeLabel: timeLabelProp,
  onComplete,
  className,
}: FanOutGridProps) {
  const reduce = useReducedMotion() ?? false;
  const simulate = !cellsProp && autoPlay;
  const schedule = useMemo(
    () => buildSchedule(total, concurrency, seed, retryRate, startDelay),
    [total, concurrency, seed, retryRate, startDelay],
  );
  const end = schedule.length ? Math.max(...schedule.map((t) => t.done)) : 0;
  const t = useElapsed(simulate, end + 0.1);

  const cells = useMemo<FanOutCellStatus[]>(
    () => cellsProp ?? schedule.map((task) => (simulate ? statusAt(task, t) : "pending")),
    [cellsProp, schedule, simulate, t],
  );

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

  // Spend and ETA from the simulation.
  let simCost = 0;
  let doneDur = 0;
  if (simulate) {
    for (const task of schedule) {
      if (task.dispatch > t) continue;
      simCost += costPerTask + costPerSecond * (Math.min(t, task.done) - task.dispatch);
      if (task.done <= t) doneDur += task.done - task.dispatch;
    }
  }
  const cost = costProp ?? simCost;
  let timeLabel = timeLabelProp;
  if (timeLabel === undefined) {
    if (complete) timeLabel = "complete";
    else if (counts.done === 0) timeLabel = `${formatElapsed(simulate ? t : 0)} so far`;
    else {
      const avg = doneDur / counts.done;
      timeLabel = `~${Math.max(1, Math.round(((total - counts.done) * avg) / Math.max(1, counts.running)))}s left`;
    }
  }

  return (
    <div className={cn("w-full max-w-[47.3125rem] text-[0.8125rem]", className)}>
      <div className="mb-4 flex h-5 items-center gap-2 px-px">
        <FanOutMark />
        <span className="font-medium text-fg">{title}</span>
        {description && <span className="truncate text-muted">{description}</span>}
        <div className="ml-auto flex items-center gap-4 tabular-nums">
          <span>
            <span className="font-medium text-fg">{counts.done}</span>
            <span className="text-subtle"> / {total}</span>
          </span>
          <span className="font-medium text-fg">${cost < 0.005 ? "0" : cost.toFixed(2)}</span>
          <span className="text-subtle">{timeLabel}</span>
        </div>
      </div>

      <div className="rounded-xl border border-line bg-[#1c1c1e] px-4 pt-4 pb-3.5">
        <div
          role="progressbar"
          aria-label={`${title}${description ? `: ${description}` : ""}`}
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={counts.done}
          aria-valuetext={`${counts.done} of ${total} done, ${counts.running} running, ${counts.retrying} retrying`}
          className="grid gap-1"
          style={{ gridTemplateColumns: `repeat(${Math.min(45, Math.max(1, total))}, minmax(0, 1fr))` }}
        >
          {cells.map((s, i) => (
            <Cell key={i} status={s} index={i} reduce={reduce || !simulate} />
          ))}
        </div>

        <ul className="mt-3 flex h-5 items-center gap-4 text-xs" aria-hidden>
          {(["done", "running", "retrying"] as const).map((k) =>
            k === "done" || counts[k] > 0 ? (
              <li key={k} className="flex items-center gap-1.5">
                <span className={cn("size-2 rounded-[0.125rem] border", legendDot[k])} />
                <span className="font-medium text-fg tabular-nums">{counts[k]}</span>
                <span className="text-muted">{k}</span>
              </li>
            ) : null,
          )}
        </ul>
      </div>
    </div>
  );
}
