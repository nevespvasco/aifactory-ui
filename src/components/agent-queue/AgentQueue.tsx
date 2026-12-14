import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
import { ArrowUp, Check, Menu, Minus, Pause, Play, Plus, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface AgentQueueJob {
  /** Stable id, used by `selectedJob`. Defaults to the title. */
  id?: string;
  /** Job title. */
  title: string;
  /** Integration the job runs against (e.g. "Slack"), shown in its details. */
  app?: string;
  /** Attempt number shown in its details. Defaults to 1. */
  attempt?: number;
  /** Attempts allowed before the job fails, shown in its details. Defaults to 3. */
  maxAttempts?: number;
  /** Mark of the integration the job touches. Defaults to a sparkle. */
  icon?: ReactNode;
  /** Tint of the job chip: purple for model calls, blue for tool calls. */
  tone?: "purple" | "blue";
  /** What the job is, for assistive technology. Defaults to a model call for purple and a tool call for blue. */
  kind?: "llm" | "tool";
  /** Seconds of work once a worker picks it up. */
  duration: number;
  /** Shows a priority arrow. */
  priority?: boolean;
  /** The job ends in the Failed counter instead of Done. */
  fails?: boolean;
}

export interface AgentQueueWorker {
  id: string;
  /** Model name. */
  name: string;
  /** Vendor mark. */
  icon?: ReactNode;
}

export interface AgentQueueSample {
  /** Queue depth at that second. */
  depth: number;
  /** Whether the queue was rate limited at that second (drawn as a shaded band). */
  limited?: boolean;
}

/** Live state of the queue, fed by the app. While `snapshot` is set the panel renders exactly this and the built-in simulation stays off. */
export interface AgentQueueSnapshot {
  /** Jobs waiting, next to run first. */
  queue: { id: string | number; job: AgentQueueJob; /** Seconds already waited. */ waited: number }[];
  /** One entry per worker (same order as `workers`); `null` for an idle worker. */
  running: ({ id: string | number; job: AgentQueueJob; /** Seconds spent so far. */ elapsed: number; /** Seconds it waited before a worker took it. */ waited?: number; /** Set for the moment a job has just ended. */ outcome?: "done" | "failed" } | null)[];
  done: number;
  failed: number;
  /** Depth history, one sample per second, oldest first. */
  history: AgentQueueSample[];
  /** Jobs per minute. Falls back to the `throughput` prop. */
  throughput?: number;
  /** p95 wait label. Falls back to the `waitP95` prop. */
  waitP95?: string;
  /** Seconds of upstream rate limit left; omit or 0 when not limited. */
  rateLimitedFor?: number;
}

/** What a job is doing, handed to `labels.jobName`. */
export interface AgentQueueJobInfo {
  title: string;
  /** Localised kind, `labels.llmCall` or `labels.toolCall`. */
  kind: string;
  state: "waiting" | "running" | "done" | "failed" | "limited";
  /** Elapsed or waited time, formatted with `labels.seconds`. */
  seconds: string;
  /** The text shown on the job next to its title (time, "Done", "Failed" or "Paused"). Keep it in the name, right after `title`. */
  timeText: string;
  percent: number;
  position: number;
  total: number;
  priority: boolean;
}

/** Every UI text, so the panel can be translated. Entries with values are functions. */
export interface AgentQueueLabels {
  /** Heading of the panel and of the waiting list. */
  queue: string;
  /** Accessible name of the whole panel. */
  queueName: (name: string) => string;
  live: string;
  paused: string;
  rateLimited: (secondsLeft: number) => string;
  pause: string;
  resume: string;
  /** Accessible name of the pause button while running. */
  pauseAction: string;
  /** Accessible name of the pause button while paused. */
  resumeAction: string;
  /** Heading of the worker list and accessible name of the worker stepper. */
  workers: string;
  fewerWorkers: string;
  moreWorkers: string;
  /** Accessible name of the worker count. */
  workerCount: (count: number) => string;
  /** Accessible name of the group of jobs. */
  jobsGroup: (running: number, waiting: number) => string;
  /** Accessible name of one job. */
  jobName: (job: AgentQueueJobInfo) => string;
  llmCall: string;
  toolCall: string;
  waiting: string;
  running: string;
  throughput: string;
  /** Unit after the throughput number. */
  perMinute: string;
  waitP95: string;
  nothingWaiting: string;
  /** Accessible name of the waiting list. */
  waitingJobs: string;
  more: (count: number) => string;
  /** Accessible name of a job's details. */
  jobDetails: (title: string) => string;
  /** Kind and integration line of a job's details. */
  jobKind: (kind: string, app?: string) => string;
  waited: string;
  normal: string;
  high: string;
  attempt: string;
  attemptOf: (attempt: number, max: number) => string;
  /** A duration, e.g. a job's elapsed or waiting time. */
  seconds: (value: number) => string;
  done: string;
  failed: string;
  off: string;
  idle: string;
  priority: string;
  queueDepth: string;
  /** Accessible description of the depth chart. */
  depthChart: (windowSeconds: number, depth: number, peak: number, average: number, backpressure: boolean) => string;
  secondsAgo: (value: number) => string;
  now: string;
}

export interface AgentQueueProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Queue name. */
  name: string;
  workers: AgentQueueWorker[];
  /** Jobs that keep arriving, in order, cycling. */
  jobs: AgentQueueJob[];
  /** Jobs already waiting at mount (with seconds already waited). */
  initialQueue?: (AgentQueueJob & { waited?: number })[];
  /** Jobs already running at mount, one per worker (with seconds already spent). */
  initialRunning?: (AgentQueueJob & { elapsed?: number })[];
  /** Depth history, one sample per second, oldest first. Its length is the chart window. */
  history: AgentQueueSample[];
  /** Counters at mount. */
  initialDone?: number;
  initialFailed?: number;
  /** Jobs per minute at mount. */
  throughput?: number;
  /** p95 wait label. */
  waitP95?: string;
  /** Mean seconds between arrivals. */
  arrivalInterval?: number;
  /** Seconds after mount at which the first jobs arrive, one entry per job; later arrivals follow `arrivalInterval`. */
  arrivalTimes?: number[];
  /** Scripted upstream rate limits (seconds after mount). */
  rateLimits?: { at: number; duration: number }[];
  /** Called when a job chip is pressed. */
  onJobClick?: (job: AgentQueueJob) => void;
  /** Job whose details are open (controlled), by `id` (or title); `null` closes them. */
  selectedJob?: string | null;
  /** Job whose details start open when uncontrolled. */
  defaultSelectedJob?: string | null;
  /** Called when a job's details open or close. */
  onSelectedJobChange?: (jobId: string | null) => void;
  /** Run the simulation. Ignored while `snapshot` is set. */
  autoPlay?: boolean;
  /** Drive the panel from live data instead of the simulation. */
  snapshot?: AgentQueueSnapshot;
  /** Whether the queue is paused (controlled). */
  paused?: boolean;
  /** Initial paused state when uncontrolled. */
  defaultPaused?: boolean;
  /** Called when Pause / Resume is pressed. */
  onPausedChange?: (paused: boolean) => void;
  /** @deprecated Use `onPausedChange`. */
  onPauseChange?: (paused: boolean) => void;
  /** Workers in use (controlled). */
  concurrency?: number;
  /** Workers in use at mount (defaults to all). */
  defaultConcurrency?: number;
  /** Called with the new worker count when a stepper button is pressed. */
  onConcurrencyChange?: (workers: number) => void;
  /** Top of the depth axis. */
  maxDepth?: number;
  /** Override any UI text. */
  labels?: Partial<AgentQueueLabels>;
}

interface Queued { key: number | string; job: AgentQueueJob; since: number }
interface Run { key: number | string; job: AgentQueueJob; elapsed: number; waited?: number; finishedAt?: number }
interface Sim {
  t: number;
  /** Finished jobs on their way to the counters. */
  ghosts: { run: Run; lane: number }[];
  queue: Queued[];
  running: (Run | null)[];
  done: number;
  failed: number;
  completed: number;
  limitedSeconds: number;
  history: AgentQueueSample[];
  nextArrival: number;
  nextSample: number;
  cursor: number;
  seq: number;
}

const TICK = 0.01;
/** Seconds a finished job stays on its worker before the next one is picked up. */
const HOLD = 0.34;
/** Seconds a finished job takes to settle into its counter. */
const FLIGHT = 0.8;
/** Seconds a finished job stays on its worker before it shrinks into the counter. */
const LINGER = 0.23;
const defaultLabels: AgentQueueLabels = {
  queue: "Queue",
  queueName: (name) => `Queue ${name}`,
  live: "Live",
  paused: "Paused",
  rateLimited: (s) => `Rate limited · ${s}s`,
  pause: "Pause",
  resume: "Resume",
  pauseAction: "Pause the queue",
  resumeAction: "Resume the queue",
  workers: "Workers",
  fewerWorkers: "One worker less",
  moreWorkers: "One worker more",
  workerCount: (n) => `${n} workers`,
  jobsGroup: (running, waiting) => `Jobs: ${running} running, ${waiting} waiting`,
  jobName: (j) => {
    const base = `${j.title} ${j.timeText}, ${j.kind}`;
    if (j.state === "done") return base;
    if (j.state === "failed") return base;
    if (j.state === "limited") return `${base}, paused by the rate limit`;
    if (j.state === "waiting") return `${base}, waiting, position ${j.position} of ${j.total}`;
    return `${base}, running, ${j.percent}%${j.priority ? ", high priority" : ""}`;
  },
  llmCall: "LLM call",
  toolCall: "Tool call",
  waiting: "Waiting",
  running: "Running",
  throughput: "Throughput",
  perMinute: "/min",
  waitP95: "Wait p95",
  nothingWaiting: "Nothing waiting",
  waitingJobs: "Waiting jobs",
  more: (n) => `+${n} more`,
  jobDetails: (title) => `${title} details`,
  jobKind: (kind, app) => (app ? `${kind} · ${app}` : kind),
  waited: "Waited",
  normal: "Normal",
  high: "High",
  attempt: "Attempt",
  attemptOf: (n, max) => `${n} of ${max}`,
  seconds: (v) => `${v.toFixed(1)}s`,
  done: "Done",
  failed: "Failed",
  off: "Off",
  idle: "Idle",
  priority: "Priority",
  queueDepth: "Queue depth",
  depthChart: (w, d, peak, avg, backpressure) =>
    `Queue depth over the last ${w}s: ${d} waiting now, peak ${peak}, average ${avg.toFixed(1)}${backpressure ? ", backpressure" : ""}`,
  secondsAgo: (v) => `${v}s ago`,
  now: "now",
};

/** The panel's view of a snapshot, in the shape the simulation uses. */
function fromSnapshot(sn: AgentQueueSnapshot): Sim {
  return {
    t: 0,
    ghosts: [],
    queue: sn.queue.map((q) => ({ key: q.id, job: q.job, since: -q.waited })),
    running: sn.running.map((r) =>
      r ? { key: r.id, job: r.outcome ? { ...r.job, fails: r.outcome === "failed" } : r.job, elapsed: r.elapsed, waited: r.waited, finishedAt: r.outcome ? 0 : undefined } : null,
    ),
    done: sn.done,
    failed: sn.failed,
    completed: 0,
    limitedSeconds: 0,
    history: sn.history,
    nextArrival: 0,
    nextSample: 0,
    cursor: 0,
    seq: 0,
  };
}

const label = "text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-subtle";
const EASE_GROW = "cubic-bezier(0.32,0.72,0.24,1)";

const tones = {
  purple: {
    tile: "bg-[#b98af0]/16 text-[#d1b3f5] light:bg-[#a651f0]/10 light:text-[#8a35d6]",
    fill: "bg-[#b98af0]/16 [box-shadow:inset_0_0_0_0.5px_color(srgb_0.72549_0.541176_0.941176/0.38)] light:bg-[#a651f0]/10 light:[box-shadow:inset_0_0_0_0.5px_color(srgb_0.65098_0.317647_0.941176/0.3)]",
    time: "text-[#d1b3f5] light:text-[#8a35d6]",
    dot: "bg-[#b98af0]/34 [box-shadow:inset_0_0_0_0.5px_color(srgb_0.72549_0.541176_0.941176/0.38)] light:bg-[#a651f0]/25 light:[box-shadow:inset_0_0_0_0.5px_color(srgb_0.65098_0.317647_0.941176/0.3)]",
    chip: "bg-[#b98af0]/16 text-[#d1b3f5] light:bg-[#a651f0]/10 light:text-[#8a35d6]",
  },
  blue: {
    tile: "bg-card text-[#5cc6ee] ring-card",
    fill: "bg-[#5cc6ee]/13 [box-shadow:inset_0_0_0_0.5px_color(srgb_0.360784_0.776471_0.933333/0.34)]",
    time: "text-[#5cc6ee]",
    dot: "bg-[#5cc6ee]/34 [box-shadow:inset_0_0_0_0.5px_color(srgb_0.360784_0.776471_0.933333/0.34)]",
    chip: "bg-[#5cc6ee]/13 text-[#5cc6ee]",
  },
};
const outcomes = {
  done: {
    fill: "bg-[#00f04a]/12 [box-shadow:inset_0_0_0_0.5px_color(srgb_0.490196_0.811765_0.623529/0.36)] light:bg-[#00a433]/10 light:[box-shadow:inset_0_0_0_0.5px_color(srgb_0.372549_0.784314_0.541176/0.3)]",
    mark: "text-[#5fc88a] light:text-[#007d2e]/88",
  },
  failed: {
    fill: "bg-[#ff3523]/17 [box-shadow:inset_0_0_0_0.5px_rgb(255_138_122/0.36)] light:bg-[#f52b00]/9",
    mark: "text-[#ff8a7a] light:text-[#d72400]/86",
  },
};

interface Chip {
  key: number | string;
  job: AgentQueueJob;
  state: "waiting" | "running" | "done" | "failed" | "limited";
  seconds: number;
  percent: number;
  position: number;
  x: number;
  y: number;
  w: number;
  /** Seconds since the job finished. */
  age: number;
  /** Seconds it waited before a worker took it (waiting jobs: so far). */
  waited: number;
  /** Shown as a small square in the overflow tray of the waiting list. */
  dot?: boolean;
  /** Worker index of a running or finished job. */
  lane?: number;
}

/** Layout of the jobs overlay, relative to the group: waiting list on the left, worker tracks in the middle. */
const QUEUE_X = 16;
const QUEUE_W = 197;
const TRACK_X = 392;
const TRACK_W = 226;
const SLOT_Y = 40;
/** Waiting jobs shown as chips; the rest sit as squares in the tray under them. */
const QUEUE_CHIPS = 3;
const TRAY_Y = SLOT_Y + QUEUE_CHIPS * 32 + 2;
const TRAY_PER_ROW = 11;
const TRAY_MAX = TRAY_PER_ROW * 4;
/** Where a finished job lands: the icon of the Done and Failed counters. */
const DOT_X = 665;
const DOT_Y_DONE = 57;
const DOT_Y_FAILED = 150;

/** Live view of a job queue feeding a pool of agent workers, with throughput stats and depth history. */
export function AgentQueue({
  name,
  workers,
  jobs,
  initialQueue = [],
  initialRunning = [],
  history,
  initialDone = 0,
  initialFailed = 0,
  throughput = 0,
  waitP95 = "–",
  arrivalInterval = 0.75,
  arrivalTimes,
  rateLimits = [],
  autoPlay = true,
  snapshot,
  paused: pausedProp,
  defaultPaused = false,
  onPausedChange,
  onPauseChange,
  concurrency: concurrencyProp,
  defaultConcurrency,
  onConcurrencyChange,
  onJobClick,
  selectedJob: selectedJobProp,
  defaultSelectedJob = null,
  onSelectedJobChange,
  maxDepth = 24,
  labels: labelOverrides,
  className,
  ...rest
}: AgentQueueProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const [paused, setPaused] = useControllableState({
    value: pausedProp,
    defaultValue: defaultPaused,
    onChange: (next) => {
      onPausedChange?.(next);
      onPauseChange?.(next);
    },
  });
  const [concurrencyRaw, setConcurrency] = useControllableState({
    value: concurrencyProp,
    defaultValue: Math.min(defaultConcurrency ?? workers.length, workers.length),
    onChange: onConcurrencyChange,
  });
  const concurrency = Math.max(1, Math.min(concurrencyRaw, workers.length));
  const [selJob, setSelJob] = useControllableState<string | null>({
    value: selectedJobProp,
    defaultValue: defaultSelectedJob,
    onChange: onSelectedJobChange,
  });
  const jobId = (job: AgentQueueJob) => job.id ?? job.title;
  const uid = useId().replace(/:/g, "");
  const tipRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (selJob == null) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelJob(null);
    const onDown = (e: PointerEvent) => {
      const el = e.target as Element | null;
      if (tipRef.current?.contains(el) || el?.closest?.(`[data-aq-job="${uid}"]`)) return;
      setSelJob(null);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selJob, uid]);
  const live = useRef({ paused, concurrency });
  live.current = { paused, concurrency };

  const init = useMemo<Sim>(
    () => ({
      t: 0,
      ghosts: [],
      queue: initialQueue.map((job, i) => ({ key: -100 + i, job, since: job.waited != null ? -job.waited : -1.6 + i * 0.4 })),
      running: workers.map((_, i) => (initialRunning[i] ? { key: -200 + i, job: initialRunning[i], elapsed: initialRunning[i].elapsed ?? 0 } : null)),
      done: initialDone,
      failed: initialFailed,
      completed: 0,
      limitedSeconds: 0,
      history,
      nextArrival: arrivalTimes?.[0] ?? arrivalInterval,
      nextSample: 1,
      cursor: 0,
      seq: 0,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const [sim, setSim] = useState(init);
  const ref = useRef(init);

  useEffect(() => {
    if (!autoPlay || snapshot) return;
    const t0 = performance.now();
    let raf = 0;
    const frame = () => {
      const target = (performance.now() - t0) / 1000;
      let s = ref.current;
      // Fixed-step so the outcome does not depend on frame timing.
      while (s.t + TICK <= target) s = step(s);
      if (s !== ref.current) {
        ref.current = s;
        setSim(s);
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, !!snapshot]);

  const limitAt = (t: number) => rateLimits.find((r) => t >= r.at && t < r.at + r.duration);

  function step(prev: Sim): Sim {
    const s: Sim = { ...prev, t: prev.t + TICK, queue: prev.queue.slice(), running: prev.running.slice() };
    const limited = !!limitAt(s.t);
    const { paused: userPaused, concurrency: n } = live.current;
    if (limited) s.limitedSeconds += TICK;
    s.ghosts = prev.ghosts.filter((g) => s.t - g.run.finishedAt! < FLIGHT);
    // A worker taken away hands its unfinished job back to the front of the queue.
    const handBack = s.running.flatMap((r, i) => (r && i >= n && r.finishedAt === undefined ? [r] : []));
    if (handBack.length) {
      s.queue.unshift(...handBack.map((r) => ({ key: r.key, job: r.job, since: s.t - (r.waited ?? 0) })));
      s.running = s.running.map((r, i) => (r && i >= n && r.finishedAt === undefined ? null : r));
    }
    s.running = s.running.map((r, i) => {
      if (!r) return null;
      if (r.finishedAt !== undefined) {
        if (s.t - r.finishedAt < HOLD && i < n) return r;
        s.ghosts.push({ run: r, lane: i });
        return null;
      }
      if (limited) return r;
      const elapsed = r.elapsed + TICK;
      if (elapsed < r.job.duration) return { ...r, elapsed };
      if (r.job.fails) s.failed += 1;
      else s.done += 1;
      s.completed += 1;
      return { ...r, elapsed: r.job.duration, finishedAt: s.t };
    });
    if (!limited && !userPaused) {
      for (let i = 0; i < Math.min(n, s.running.length); i++) {
        if (!s.running[i] && s.queue.length) {
          const q = s.queue.shift()!;
          s.running[i] = { key: q.key, job: q.job, elapsed: 0, waited: s.t - q.since };
        }
      }
    }
    if (s.t >= s.nextArrival && jobs.length) {
      s.queue.push({ key: s.seq, job: jobs[s.cursor % jobs.length], since: s.t });
      s.cursor += 1;
      s.seq += 1;
      // Deterministic jitter (0.55x – 1.45x of the mean) so runs are reproducible.
      const jitter = 0.55 + (((s.seq * 7919) % 97) / 97) * 0.9;
      s.nextArrival = arrivalTimes?.[s.seq] ?? s.t + arrivalInterval * jitter * (limited ? 2.4 : 1);
    }
    if (s.t >= s.nextSample) {
      s.nextSample += 1;
      s.history = [...s.history.slice(1), { depth: s.queue.length, limited }];
    }
    return s;
  }

  const view = useMemo(() => (snapshot ? fromSnapshot(snapshot) : sim), [snapshot, sim]);
  const limit = snapshot ? null : limitAt(view.t);
  const limitLeft = snapshot
    ? (snapshot.rateLimitedFor ?? 0) > 0 ? Math.max(1, Math.ceil(snapshot.rateLimitedFor!)) : null
    : limit ? Math.max(1, Math.ceil(limit.at + limit.duration - view.t)) : null;
  const limited = limitLeft !== null;
  const lanes = workers.slice(0, concurrency);
  const active = view.running.filter((r, i) => i < concurrency && r && r.finishedAt === undefined).length;
  const tp = snapshot
    ? Math.max(0, Math.round(snapshot.throughput ?? throughput))
    : Math.max(0, Math.round(throughput + view.completed - view.limitedSeconds / 1.6));
  const p95 = snapshot?.waitP95 ?? waitP95;

  const first = useRef([view.done, view.failed]);
  const order = useRef(new Map<number | string, number>());
  const chips: Chip[] = [];
  const kindOf = (job: AgentQueueJob) => (job.kind ?? (job.tone === "blue" ? "tool" : "llm")) === "tool" ? t.toolCall : t.llmCall;
  view.queue.slice(0, QUEUE_CHIPS + TRAY_MAX).forEach((q, i) => {
    const waited = Math.max(0, view.t - q.since);
    const base = { key: q.key, job: q.job, state: "waiting" as const, seconds: waited, percent: 0, position: i + 1, age: 0, waited };
    if (i < QUEUE_CHIPS) chips.push({ ...base, x: QUEUE_X, y: SLOT_Y + i * 32, w: QUEUE_W });
    else {
      const d = i - QUEUE_CHIPS;
      chips.push({ ...base, x: QUEUE_X + 10 + (d % TRAY_PER_ROW) * 16, y: TRAY_Y + 10 + Math.floor(d / TRAY_PER_ROW) * 16, w: 12, dot: true });
    }
  });
  view.running.forEach((r, i) => {
    if (!r || i >= concurrency) return;
    const finished = r.finishedAt !== undefined;
    chips.push({
      key: r.key,
      job: r.job,
      state: finished ? (r.job.fails ? "failed" : "done") : limited ? "limited" : "running",
      seconds: r.elapsed,
      percent: Math.min(100, Math.round((r.elapsed / r.job.duration) * 100)),
      position: 0,
      x: TRACK_X,
      y: SLOT_Y + 6 + i * 46,
      w: TRACK_W,
      age: finished ? view.t - r.finishedAt! : 0,
      waited: r.waited ?? 0,
      lane: i,
    });
  });
  view.ghosts.forEach(({ run: r, lane }) => {
    chips.push({
      key: r.key,
      job: r.job,
      state: r.job.fails ? "failed" : "done",
      seconds: r.elapsed,
      percent: 100,
      position: 0,
      x: TRACK_X,
      y: SLOT_Y + 6 + lane * 46,
      w: TRACK_W,
      age: view.t - r.finishedAt!,
      waited: r.waited ?? 0,
    });
  });
  chips.forEach((c) => {
    if (!order.current.has(c.key)) order.current.set(c.key, order.current.size);
  });
  chips.sort((a, b) => order.current.get(a.key)! - order.current.get(b.key)!);

  // The details follow the selected job; once it has left its worker, they move on to that worker's next job.
  const shown = (x: Chip) => !x.dot && !((x.state === "done" || x.state === "failed") && x.age >= LINGER);
  const selChip = selJob == null ? undefined : chips.find((x) => jobId(x.job) === selJob && shown(x));
  const selLane = useRef<number | undefined>(undefined);
  if (selJob == null) selLane.current = undefined;
  else if (selChip) selLane.current = selChip.lane;
  const tipChip =
    selChip ?? (selJob != null && selLane.current !== undefined ? chips.find((x) => x.lane === selLane.current && x.state === "running") : undefined);
  const tipId = tipChip ? jobId(tipChip.job) : null;
  useEffect(() => {
    if (selJob != null && tipId != null && tipId !== selJob) setSelJob(tipId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tipId]);

  // Chart geometry.
  const CW = 698;
  const CH = 112;
  const n = view.history.length;
  const px = (i: number) => (i / Math.max(1, n - 1)) * CW;
  const py = (d: number) => CH - (Math.min(d, maxDepth) / maxDepth) * CH;
  const line = view.history
    .map((p, i) => {
      if (i === 0) return `M0 ${py(p.depth)}`;
      const x0 = px(i - 1);
      const x1 = px(i);
      const m = (x0 + x1) / 2;
      return `C${m} ${py(view.history[i - 1].depth)} ${m} ${py(p.depth)} ${x1} ${py(p.depth)}`;
    })
    .join("");
  const bands: [number, number][] = [];
  view.history.forEach((p, i) => {
    if (!p.limited) return;
    const lastBand = bands[bands.length - 1];
    if (lastBand && lastBand[1] === i - 1) lastBand[1] = i;
    else bands.push([i, i]);
  });
  const lastDepth = n ? view.history[n - 1].depth : 0;
  const peak = view.history.reduce((m, p) => Math.max(m, p.depth), 0);
  const average = n ? view.history.reduce((a, p) => a + p.depth, 0) / n : 0;
  const gradientId = "aq-fill";

  const [badgeHead, badgeTail] = (() => {
    const text = limited ? t.rateLimited(limitLeft) : paused ? t.paused : t.live;
    const m = limited ? text.match(/^(.*\S)\s+(\S+)$/) : null;
    return m ? [m[1], m[2]] : [text, null];
  })();

  const stat = (k: string, v: ReactNode, first = false) => (
    <div className={first ? "pl-[22px]" : "pl-[17px]"}>
      <dt className={label}>{k}</dt>
      <dd className="mt-1.5 h-[19px] text-[15px] font-medium leading-[19px] tabular-nums text-fg">{v}</dd>
    </div>
  );
  const suffix = "ml-px text-[13px] font-medium text-subtle";

  return (
    <section
      {...rest}
      aria-label={t.queueName(name)}
      className={cn("@container w-[756px] max-w-full overflow-x-auto rounded-xl bg-card ring-card", className)}
    >
      <style href="ui-agent-queue-keys" precedence="default">
        {".ui-agent-queue-lines::before{content:\"\";position:absolute;inset:0;pointer-events:none;background:linear-gradient(rgb(255 255 255/.06),rgb(255 255 255/.06)) 0 46px/100% 1px no-repeat,linear-gradient(rgb(255 255 255/.06),rgb(255 255 255/.06)) 0 113px/100% 1px no-repeat,linear-gradient(rgb(255 255 255/.06),rgb(255 255 255/.06)) 0 349px/100% 1px no-repeat,linear-gradient(rgb(255 255 255/.06),rgb(255 255 255/.06)) 189px 58px/1px 44px no-repeat,linear-gradient(rgb(255 255 255/.06),rgb(255 255 255/.06)) 378px 58px/1px 44px no-repeat,linear-gradient(rgb(255 255 255/.06),rgb(255 255 255/.06)) 567px 58px/1px 44px no-repeat}@keyframes ui-agent-queue-drop{from{opacity:0;transform:translateY(-10px) scale(.6)}}@keyframes ui-agent-queue-pulse{50%{opacity:.386}}@keyframes ui-agent-queue-hit{from{opacity:.5;transform:scale(1)}to{opacity:0;transform:scale(1.45)}}"}
      </style>
      <div className="ui-agent-queue-lines relative min-w-[756px] pb-[13px]">
        <header className="flex h-10 items-end pl-4 pr-3">
          <div className="flex h-7 items-center gap-2">
            <Menu className="size-4 text-[#4fb0fe] light:text-[#0060e2]/77" strokeWidth={2} aria-hidden />
            <h3 className="text-[13px] font-medium text-white">{t.queue}</h3>
            <span className="text-[13px] text-subtle">{name}</span>
            <span
              role="status"
              className={cn(
                "flex h-5 min-w-[56.5px] items-center gap-[5px] rounded-[5px] pl-[7px] pr-[7px] text-[12px] font-medium",
                limited ? "bg-[#fb6a00]/14 text-[#ffb35c]" : paused ? "bg-white/8 text-fg-soft" : "bg-[#0077ff]/23 text-[#70b8ff] light:bg-[#008ff5]/10 light:text-[#006dcb]/95",
              )}
            >
              {(limited || !paused) && (
                <span className={cn("size-1.5 rounded-[50%] bg-current", !limited && "animate-[ui-agent-queue-pulse_1.4s_ease-in-out_infinite]")} />
              )}
              {badgeHead}
              {badgeTail && <span className="tabular-nums">{badgeTail}</span>}
            </span>
          </div>
          <div className="ml-auto flex h-7 items-center gap-2">
            <button
              type="button"
              aria-label={paused ? t.resumeAction : t.pauseAction}
              aria-pressed={paused}
              onClick={() => setPaused(!paused)}
              className={cn(
                "flex h-7 items-center gap-1.5 rounded-sm pl-1.5 pr-2.5 text-[13px] font-medium ring-card transition-[background-color] hover:bg-white/3",
                paused ? "bg-white/3 text-[#70b8ff]" : "bg-card text-white",
              )}
            >
              {paused ? <Play className="size-4 text-white/55" strokeWidth={1.75} aria-hidden /> : <Pause className="size-4 text-white/55" strokeWidth={1.75} aria-hidden />}
              <span>{paused ? t.resume : t.pause}</span>
            </button>
            <div role="group" aria-label={t.workers} className="flex h-7 w-[78px] items-center rounded-sm bg-card pl-2.5 pr-0.5 text-[13px] font-medium text-white ring-card">
              <button
                type="button"
                aria-label={t.fewerWorkers}
                aria-disabled={concurrency <= 1 || undefined}
                onClick={() => concurrency > 1 && setConcurrency(concurrency - 1)}
                className="flex size-6 shrink-0 items-center justify-center rounded-[4px] text-white/55 transition-colors hover:bg-white/8 hover:text-white/90 focus-visible:outline-2 focus-visible:outline-white/40 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent aria-disabled:hover:text-white/55"
              >
                <Minus className="size-3.5" strokeWidth={1.75} aria-hidden />
              </button>
              <output aria-label={t.workerCount(concurrency)} className="ml-[5px] mr-[4.5px] tabular-nums">{concurrency}</output>
              <button
                type="button"
                aria-label={t.moreWorkers}
                aria-disabled={concurrency >= workers.length || undefined}
                onClick={() => concurrency < workers.length && setConcurrency(concurrency + 1)}
                className="flex size-6 shrink-0 items-center justify-center rounded-[4px] text-white/55 transition-colors hover:bg-white/8 hover:text-white/90 focus-visible:outline-2 focus-visible:outline-white/40 aria-disabled:cursor-default aria-disabled:opacity-40 aria-disabled:hover:bg-transparent aria-disabled:hover:text-white/55"
              >
                <Plus className="size-3.5" strokeWidth={1.75} aria-hidden />
              </button>
            </div>
          </div>
        </header>

        <dl className="mt-[27px] grid grid-cols-4">
          {stat(t.waiting, view.queue.length, true)}
          {stat(t.running, <>{active}<span className={suffix}>/{concurrency}</span></>)}
          {stat(t.throughput, <>{tp}<span className={suffix}>{t.perMinute}</span></>)}
          {stat(t.waitP95, p95)}
        </dl>

        <div role="group" aria-label={t.jobsGroup(active, view.queue.length)} className="relative mt-4 flex gap-6 px-4 pb-[17px] pt-4">
          <div className="flex w-[197px] shrink-0 flex-col">
            <p className={cn(label, "flex items-center gap-1.5")}>
              {t.queue} <span className="text-[12px] normal-case leading-3 tracking-normal text-fg tabular-nums">{view.queue.length}</span>
            </p>
            <div className="relative mt-3 flex min-h-[178px] flex-1 flex-col">
              {view.queue.length === 0 && (
                <p key="empty" className="flex flex-1 animate-[ui-fade_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both] items-center justify-center text-[13px] text-white/50 light:text-black/60">{t.nothingWaiting}</p>
              )}
            </div>
          </div>

          <div className="min-w-0 flex-1">
            <p className={cn(label, "flex items-center gap-1.5")}>
              {t.workers} <b className="text-[12px] font-medium normal-case leading-3 tracking-normal tabular-nums text-fg">{active}/{concurrency}</b>
            </p>
            <ul className="mt-3 flex flex-col gap-1.5">
              {lanes.map((w, i) => {
                const r = view.running[i];
                const idle = !r;
                return (
                  <li
                    key={w.id}
                    className="flex h-10 animate-[ui-in_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both] items-center gap-2 rounded-md bg-white/2 pl-2 pr-1.5 ring-inset-soft [--in-x:-8px] [--in-y:0px]"
                  >
                    <span className="flex size-6 shrink-0 items-center justify-center rounded-[5px] bg-card text-white/62 ring-card [&>svg]:size-3.5">{w.icon}</span>
                    <span className="w-[107px] shrink-0 truncate text-[13px] font-medium text-white">{w.name}</span>
                    <span
                      className="flex h-7 min-w-0 flex-1 items-center rounded-sm pl-2.5 text-[12px] text-white/50 light:text-black/60 ring-inset-soft"
                      style={{ backgroundImage: "repeating-linear-gradient(-45deg, rgb(0 0 0 / 0.14) 0 1px, transparent 1px 5px)" }}
                    >
                      {(idle || r.finishedAt !== undefined) && <span>{limited || paused ? t.paused : t.idle}</span>}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="mt-6 flex w-[92px] shrink-0 flex-col gap-2">
            {(
              [
                [t.done, view.done, <Check key="i" className="size-3" strokeWidth={2.5} />, "bg-[#00f04a]/12 text-[#5fc88a] light:bg-[#00a433]/10 light:text-[#007d2e]/88", "text-white"],
                [t.failed, view.failed, <X key="i" className="size-3" strokeWidth={2.5} />, "bg-[#ff3523]/17 text-[#ff8a7a] light:bg-[#f52b00]/9 light:text-[#d72400]/86", "text-[#ff8a7a] light:text-[#d72400]/86"],
              ] as const
            ).map(([k, v, ic, tile, num]) => (
              <div key={k} className="flex flex-1 flex-col justify-between rounded-md bg-white/2 p-3 ring-inset-soft">
                <p className={cn(label, "flex items-center gap-2")}>
                  <span className={cn("relative flex size-5 items-center justify-center rounded-[5px]", tile)}>
                    {ic}
                    {v !== first.current[k === t.done ? 0 : 1] && (
                      <span key={v} aria-hidden className="absolute inset-0 animate-[ui-agent-queue-hit_0.7s_ease-out_0.38s_both] rounded-[5px] bg-current opacity-0" />
                    )}
                  </span>
                  <span>{k}</span>
                </p>
                <p className={cn("text-[20px] font-medium leading-6 tracking-[-0.2px] tabular-nums", num)} aria-live="polite">{v}</p>
              </div>
            ))}
          </div>

          {view.queue.length > QUEUE_CHIPS && (
            <span aria-hidden className="absolute h-20 animate-[ui-fade_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-sm bg-white/2 ring-inset-soft" style={{ left: QUEUE_X, top: TRAY_Y, width: QUEUE_W }}>
              {view.queue.length > QUEUE_CHIPS + TRAY_MAX && (
                <span className="absolute bottom-1.5 right-2 text-[11px] text-subtle">{t.more(view.queue.length - QUEUE_CHIPS - TRAY_MAX)}</span>
              )}
            </span>
          )}

          {chips.map((c) => {
            const outcome = c.state === "done" || c.state === "failed" ? outcomes[c.state] : null;
            const tone = tones[c.job.tone ?? "purple"];
            const flying = outcome !== null && c.age >= LINGER;
            const open = tipChip?.key === c.key;
            const pct = c.state === "waiting" ? 0 : c.state === "done" || c.state === "failed" ? 100 : c.percent;
            const timeText =
              c.state === "done" ? t.done : c.state === "failed" ? t.failed : c.state === "limited" ? t.paused : t.seconds(c.seconds);
            return (
              <button
                key={c.key}
                type="button"
                aria-hidden={flying || undefined}
                tabIndex={flying ? -1 : undefined}
                aria-label={t.jobName({
                  title: c.job.title,
                  kind: kindOf(c.job),
                  state: c.state,
                  seconds: t.seconds(c.seconds),
                  timeText,
                  percent: c.percent,
                  position: c.position,
                  total: view.queue.length,
                  priority: !!c.job.priority,
                })}
                aria-describedby={open ? `${uid}-job` : undefined}
                data-aq-job={uid}
                onClick={() => {
                  setSelJob(open ? null : jobId(c.job));
                  onJobClick?.(c.job);
                }}
                style={
                  {
                    translate: flying ? `${DOT_X}px ${c.state === "failed" ? DOT_Y_FAILED : DOT_Y_DONE}px` : `${c.x}px ${c.y}px`,
                    width: flying ? 10 : c.w,
                    height: flying ? 10 : c.dot ? 12 : 28,
                    opacity: flying ? 0 : 1,
                    borderRadius: flying ? 5 : c.dot ? 3 : 6,
                    transition: `translate 0.56s ${EASE_GROW}, width 0.56s ${EASE_GROW}, height 0.48s ${EASE_GROW}, border-radius 0.48s ease, background-color 0.2s ease, box-shadow 0.32s ease, opacity 0.2s ease 0.22s`,
                  } as CSSProperties
                }
                className={cn(
                  "absolute left-0 top-0 flex animate-[ui-agent-queue-drop_0.52s_cubic-bezier(0.32,0.72,0.24,1)_backwards] items-center gap-1.5 rounded-sm pl-1.5 pr-2 text-left outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40",
                  (flying || c.dot) && "pointer-events-none overflow-hidden",
                  c.dot
                    ? tone.dot
                    : c.state === "waiting"
                      ? "bg-card [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_1px_2px_0_rgb(0_0_0/0.4),0_2px_6px_-3px_rgb(0_0_0/0.5)]"
                      : "bg-card ring-card",
                )}
              >
                {!c.dot && (
                  <>
                {c.state !== "waiting" && (
                  <span
                    aria-hidden
                    className={cn("absolute inset-0 animate-[ui-fade_0.3s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-sm [transition:clip-path_0.26s_linear,background-color_0.3s_ease,box-shadow_0.3s_ease]", outcome ? outcome.fill : tone.fill)}
                    style={{ clipPath: `inset(0 ${100 - pct}% 0 0 round 6px)` }}
                  />
                )}
                <span
                  className={cn(
                    "relative flex size-[18px] shrink-0 items-center justify-center rounded-[4px] transition-colors duration-300 [&>svg]:size-[11px]",
                    outcome ? cn("bg-card ring-card", outcome.mark) : tone.tile,
                  )}
                >
                  {c.job.icon ?? <Sparkles strokeWidth={2} aria-hidden />}
                </span>
                <span className="relative min-w-0 flex-1 truncate text-[12px] text-fg">{c.job.title}</span>{" "}
                {c.job.priority && c.state !== "waiting" && (
                  <span className="relative flex size-4 items-center justify-center rounded-[4px] bg-[#fb6a00]/14 text-[#ffb35c]">
                    <ArrowUp className="size-2.5" strokeWidth={2.5} aria-label={t.priority} />
                  </span>
                )}
                <span className={cn("relative text-[12px] tabular-nums", c.state === "running" ? tone.time : "text-subtle")}>{timeText}</span>
                  </>
                )}
              </button>
            );
          })}
          {(() => {
            const c = tipChip;
            if (!c) return null;
            const tone = tones[c.job.tone ?? "purple"];
            const status =
              c.state === "done"
                ? [t.done, "bg-[#00f04a]/12 text-[#5fc88a] light:bg-[#00a433]/10 light:text-[#007d2e]/88"]
                : c.state === "failed"
                  ? [t.failed, "bg-[#ff3523]/17 text-[#ff8a7a] light:bg-[#f52b00]/9 light:text-[#d72400]/86"]
                  : c.state === "running"
                    ? [t.running, tone.chip]
                    : [c.state === "limited" ? t.paused : t.waiting, "bg-white/8 text-fg-soft"];
            return (
              <div
                ref={tipRef}
                id={`${uid}-job`}
                role="tooltip"
                aria-label={t.jobDetails(c.job.title)}
                className="absolute z-20 w-[280px] origin-top-left animate-[ui-pop_0.2s_cubic-bezier(0.32,0.72,0.24,1)_both] rounded-[10px] bg-card px-3 pb-3 pt-[13px] [--pop-from:0.97] [--pop-y:-4px] [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]"
                style={{ left: Math.min(c.x, 756 - 16 - 280), top: c.y + 34 }}
              >
                <div className="flex items-center gap-2.5 pr-1.5">
                  <span className={cn("flex size-7 shrink-0 items-center justify-center rounded-[6px] bg-card ring-card [&>svg]:size-[15px]", tone.time)}>
                    {c.job.icon ?? <Sparkles strokeWidth={2} aria-hidden />}
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-px">
                    <span className="truncate text-[13px] font-medium leading-4 text-white">{c.job.title}</span>
                    <span className="truncate text-[12px] leading-[15px] text-subtle">{t.jobKind(kindOf(c.job), c.job.app)}</span>
                  </div>
                  <span className={cn("shrink-0 rounded-[4px] px-[3px] text-[11px] font-medium leading-[14px]", status[1])}>{status[0]}</span>
                </div>
                <dl className="mt-[11px] grid grid-cols-[118px_1fr] gap-x-1.5 gap-y-3 rounded-lg bg-white/3 p-2.5 ring-inset-soft">
                  {(
                    [
                      [t.waited, t.seconds(c.waited)],
                      [t.priority, c.job.priority ? t.high : t.normal],
                      [t.attempt, t.attemptOf(c.job.attempt ?? 1, c.job.maxAttempts ?? 3)],
                    ] as const
                  ).map(([k, v]) => (
                    <div key={k} className="flex flex-col gap-1">
                      <dt className={label}>{k}</dt>
                      <dd className="text-[13px] font-medium leading-4 tabular-nums text-fg">{v}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            );
          })()}
        </div>

        <div className="px-4 pt-[15px]">
          <p className={label}>{t.queueDepth}</p>
          <div className="relative ml-[26px] mt-3 h-28 w-[698px] max-w-full" role="img" aria-label={t.depthChart(n, lastDepth, peak, average, bands.length > 0)}>
            <span className="absolute -left-1.5 top-[-0.5px] h-[0.5px] w-[704px] bg-white/8">
              <span className="absolute right-full top-1/2 -mt-px mr-2 -translate-y-1/2 text-[12px] leading-[15px] tabular-nums text-subtle">{maxDepth}</span>
            </span>
            <span className="absolute -left-1.5 top-[111.5px] h-[0.5px] w-[704px] bg-white/12">
              <span className="absolute right-full top-1/2 -mt-px mr-2 -translate-y-1/2 text-[12px] leading-[15px] tabular-nums text-subtle">0</span>
            </span>
            <span className="absolute right-full top-1/2 mr-2 -translate-y-1/2 text-[12px] leading-[15px] tabular-nums text-subtle">{maxDepth / 2}</span>
            <svg width={CW} height={CH} viewBox={`0 0 ${CW} ${CH}`} className="absolute inset-0 overflow-visible text-white/62" aria-hidden>
              <defs>
                <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor="#b98af0" stopOpacity="0.05" />
                  <stop offset="1" stopColor="#b98af0" stopOpacity="0.3" />
                </linearGradient>
              </defs>
              {bands.map(([a, b]) => (
                <rect key={a} x={px(a)} width={Math.max(3, px(b) - px(a))} y={0} height={CH} fill="#fb6a00" fillOpacity="0.06" />
              ))}
              <line x1="0" x2={CW} y1={CH / 2} y2={CH / 2} stroke="rgb(255 255 255 / 0.22)" strokeDasharray="3 3" strokeWidth="0.75" />
              <path d={`${line}L${CW} ${CH}L0 ${CH}Z`} fill={`url(#${gradientId})`} />
              <path d={line} fill="none" stroke="#b98af0" strokeWidth="1.25" strokeLinejoin="round" />
            </svg>
            <span
              className="absolute size-1.5 rounded-[50%] bg-[#b98af0]/95 [box-shadow:0_0_0_3px_var(--color-card)] light:bg-[#a651f0]/90"
              style={{ left: CW - 3, top: py(lastDepth) - 3 }}
            />
          </div>
          <div className="ml-[26px] mt-1.5 flex w-[698px] max-w-full justify-between text-[12px] leading-[15px] tabular-nums text-subtle">
            <span>{t.secondsAgo(n)}</span>
            <span>{t.now}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
