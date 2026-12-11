import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ArrowUp, Check, Layers, Minus, Pause, Play, Plus, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface AgentQueueJob {
  /** Job title. */
  title: string;
  /** Mark of the integration the job touches. Defaults to a sparkle. */
  icon?: ReactNode;
  /** Tint of the job chip. */
  tone?: "purple" | "blue";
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
  running: ({ id: string | number; job: AgentQueueJob; /** Seconds spent so far. */ elapsed: number; /** Set for the moment a job has just ended. */ outcome?: "done" | "failed" } | null)[];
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
  /** Heading of the worker list and accessible name of the worker stepper. */
  workers: string;
  fewerWorkers: string;
  moreWorkers: string;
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
  /** A duration, e.g. a job's elapsed or waiting time. */
  seconds: (value: number) => string;
  done: string;
  failed: string;
  off: string;
  idle: string;
  priority: string;
  queueDepth: string;
  /** Accessible description of the depth chart. */
  depthChart: (windowSeconds: number, depth: number) => string;
  secondsAgo: (value: number) => string;
  now: string;
}

export interface AgentQueueProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Queue name. */
  name: string;
  workers: AgentQueueWorker[];
  /** Jobs that keep arriving, in order, cycling. */
  jobs: AgentQueueJob[];
  /** Jobs already waiting at mount. */
  initialQueue?: AgentQueueJob[];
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
  /** Scripted upstream rate limits (seconds after mount). */
  rateLimits?: { at: number; duration: number }[];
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
interface Run { key: number | string; job: AgentQueueJob; elapsed: number; finishedAt?: number }
interface Sim {
  t: number;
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

const TICK = 0.1;
const defaultLabels: AgentQueueLabels = {
  queue: "Queue",
  queueName: (name) => `Queue ${name}`,
  live: "Live",
  paused: "Paused",
  rateLimited: (s) => `Rate limited · ${s}s`,
  pause: "Pause",
  resume: "Resume",
  workers: "Workers",
  fewerWorkers: "Fewer workers",
  moreWorkers: "More workers",
  waiting: "Waiting",
  running: "Running",
  throughput: "Throughput",
  perMinute: "/min",
  waitP95: "Wait p95",
  nothingWaiting: "Nothing waiting",
  waitingJobs: "Waiting jobs",
  more: (n) => `+${n} more`,
  seconds: (v) => `${v.toFixed(1)}s`,
  done: "Done",
  failed: "Failed",
  off: "Off",
  idle: "Idle",
  priority: "Priority",
  queueDepth: "Queue depth",
  depthChart: (w, d) => `Queue depth over the last ${w} seconds, currently ${d}`,
  secondsAgo: (v) => `${v}s ago`,
  now: "now",
};

/** The panel's view of a snapshot, in the shape the simulation uses. */
function fromSnapshot(sn: AgentQueueSnapshot): Sim {
  return {
    t: 0,
    queue: sn.queue.map((q) => ({ key: q.id, job: q.job, since: -q.waited })),
    running: sn.running.map((r) =>
      r ? { key: r.id, job: r.outcome ? { ...r.job, fails: r.outcome === "failed" } : r.job, elapsed: r.elapsed, finishedAt: r.outcome ? 0 : undefined } : null,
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
const label = "text-[0.65625rem] font-medium uppercase tracking-[0.07em] text-subtle";
const tones = {
  purple: { fill: "#302a41", tile: "bg-[#3a3152] text-[#c2a5f5]", time: "text-muted" },
  blue: { fill: "#1f2e47", tile: "bg-[#22344f] text-[#6aa8f5]", time: "text-[#5aa2f2]" },
};

const JobIcon = ({ job, size }: { job: AgentQueueJob; size: number }) => (
  <span
    className={cn("flex shrink-0 items-center justify-center rounded-[0.3125rem]", tones[job.tone ?? "purple"].tile)}
    style={{ width: size, height: size }}
  >
    {job.icon ?? <Sparkles className="size-[62%]" strokeWidth={2} />}
  </span>
);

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
  maxDepth = 24,
  labels: labelOverrides,
  className,
  ...rest
}: AgentQueueProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const gradientId = `aq-fill-${useId().replace(/[^\w-]/g, "")}`;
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
  const concurrency = Math.min(concurrencyRaw, workers.length);
  const live = useRef({ paused, concurrency });
  live.current = { paused, concurrency };

  const init = useMemo<Sim>(
    () => ({
      t: 0,
      queue: initialQueue.map((job, i) => ({ key: -100 + i, job, since: -1.6 + i * 0.4 })),
      running: workers.map((_, i) => (initialRunning[i] ? { key: -200 + i, job: initialRunning[i], elapsed: initialRunning[i].elapsed ?? 0 } : null)),
      done: initialDone,
      failed: initialFailed,
      completed: 0,
      limitedSeconds: 0,
      history,
      nextArrival: arrivalInterval,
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
    const id = window.setInterval(() => {
      const target = (performance.now() - t0) / 1000;
      let s = ref.current;
      // Fixed-step so the outcome does not depend on timer jitter.
      while (s.t + TICK <= target) s = step(s);
      if (s !== ref.current) {
        ref.current = s;
        setSim(s);
      }
    }, 50);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay, !!snapshot]);

  const limitAt = (t: number) => rateLimits.find((r) => t >= r.at && t < r.at + r.duration);

  function step(prev: Sim): Sim {
    const s: Sim = { ...prev, t: prev.t + TICK, queue: prev.queue.slice(), running: prev.running.slice() };
    const limited = !!limitAt(s.t);
    const { paused: userPaused, concurrency: n } = live.current;
    if (limited) s.limitedSeconds += TICK;
    s.running = s.running.map((r) => {
      if (!r) return null;
      if (r.finishedAt !== undefined) return s.t - r.finishedAt > 0.45 ? null : r;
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
          s.running[i] = { key: q.key, job: q.job, elapsed: 0 };
        }
      }
    }
    if (s.t >= s.nextArrival && jobs.length) {
      s.queue.push({ key: s.seq, job: jobs[s.cursor % jobs.length], since: s.t });
      s.cursor += 1;
      s.seq += 1;
      // Deterministic jitter (0.55x – 1.45x of the mean) so runs are reproducible.
      const jitter = 0.55 + (((s.seq * 7919) % 97) / 97) * 0.9;
      s.nextArrival = s.t + arrivalInterval * jitter * (limited ? 2.4 : 1);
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
  const active = view.running.filter((r) => r && r.finishedAt === undefined).length;
  const tp = snapshot
    ? Math.max(0, Math.round(snapshot.throughput ?? throughput))
    : Math.max(0, Math.round(throughput + view.completed - view.limitedSeconds / 1.6));
  const p95 = snapshot?.waitP95 ?? waitP95;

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

  const stat = (k: string, v: ReactNode) => (
    <div className="flex-1 border-l border-line pl-[1.0625rem] first:border-l-0 first:pl-[0.375rem]">
      <dt className={label}>{k}</dt>
      <dd className="mt-[0.25rem] text-[0.9375rem] font-medium leading-5 tabular-nums text-fg">{v}</dd>
    </div>
  );

  return (
    <section {...rest} aria-label={t.queueName(name)} className={cn("@container w-[47.25rem] max-w-full overflow-x-auto rounded-2xl border border-line bg-[#1c1c1e] shadow-card", className)}>
      <header className="flex h-[3.25rem] items-center gap-2 border-b border-line pl-[1.0625rem] pr-[0.6875rem] @max-[47rem]:min-w-[47.125rem]">
        <Layers className="size-[0.875rem] text-[#4ea1f3]" strokeWidth={2} aria-hidden />
        <h3 className="ml-[0.125rem] text-[0.84375rem] font-medium text-fg">{t.queue}</h3>
        <span className="text-[0.8125rem] text-muted">{name}</span>
        <span
          role="status"
          className={cn(
            "flex h-[1.1875rem] items-center gap-[0.375rem] rounded-[0.3125rem] px-[0.4375rem] text-[0.75rem] font-medium tabular-nums transition-colors duration-300",
            limited ? "bg-[#3a2819] text-[#f0a955]" : paused ? "bg-[#29292c] text-muted" : "bg-[#1b2f4d] text-[#5aa2f2]",
          )}
        >
          <span className={cn("size-[0.3125rem] rounded-full bg-current", !limited && !paused && "animate-pulse-soft")} />
          {limited ? t.rateLimited(limitLeft) : paused ? t.paused : t.live}
        </span>
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => setPaused(!paused)}
          className="ml-auto flex h-7 items-center gap-[0.5625rem] rounded-lg border border-line bg-[#1e1e20] px-[0.5625rem] text-[0.8125rem] font-medium text-fg transition-colors hover:bg-raised active:scale-[0.97]"
        >
          {paused ? <Play className="size-[0.6875rem] fill-current" /> : <Pause className="size-[0.75rem] text-fg-soft" strokeWidth={1.75} />}
          {paused ? t.resume : t.pause}
        </button>
        <div role="group" aria-label={t.workers} className="ml-[1px] flex h-7 items-center rounded-lg border border-line bg-[#1e1e20] px-[0.5625rem] text-[0.8125rem] font-medium text-fg">
          <button
            type="button"
            aria-label={t.fewerWorkers}
            disabled={concurrency <= 1}
            onClick={() => setConcurrency(concurrency - 1)}
            className="flex size-5 items-center justify-center rounded-sm text-muted transition-colors hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-40"
          >
            <Minus className="size-3" strokeWidth={1.75} />
          </button>
          <span className="w-[1.375rem] text-center tabular-nums" aria-live="polite">{concurrency}</span>
          <button
            type="button"
            aria-label={t.moreWorkers}
            disabled={concurrency >= workers.length}
            onClick={() => setConcurrency(concurrency + 1)}
            className="flex size-5 items-center justify-center rounded-sm text-muted transition-colors hover:bg-raised hover:text-fg disabled:pointer-events-none disabled:opacity-40"
          >
            <Plus className="size-3" strokeWidth={1.75} />
          </button>
        </div>
      </header>

      <dl className="flex h-[4.21875rem] items-center border-b border-line px-4 @max-[47rem]:min-w-[47.125rem]">
        {stat(t.waiting, view.queue.length)}
        {stat(t.running, <>{active}<span className="font-normal text-subtle">/{concurrency}</span></>)}
        {stat(t.throughput, <>{tp}<span className="font-normal text-muted">{t.perMinute}</span></>)}
        {stat(t.waitP95, p95)}
      </dl>

      <div className="flex h-[14.8125rem] gap-4 border-b border-line px-4 pt-[0.8125rem] @max-[47rem]:min-w-[47.125rem]">
        <div className="w-[12.8125rem] shrink-0">
          <p className={label}>
            {t.queue} <span className="ml-[0.1875rem] text-[0.75rem] text-fg-soft">{view.queue.length}</span>
          </p>
          {view.queue.length === 0 ? (
            <p className="flex h-[11.125rem] items-center justify-center pl-2 text-[0.78125rem] text-faint">{t.nothingWaiting}</p>
          ) : (
            <ol className="mt-[0.4375rem] flex flex-col gap-1" aria-label={t.waitingJobs}>
              {view.queue.slice(0, 6).map((q) => (
                <li key={q.key} className="flex h-[1.4375rem] w-[11.5625rem] animate-slide-up items-center gap-[0.4375rem] rounded-md border border-line bg-[#1e1e20] pl-1 pr-[0.375rem]">
                  <JobIcon job={q.job} size={15} />
                  <span className="min-w-0 flex-1 truncate text-[0.71875rem] text-fg-soft">{q.job.title}</span>
                  <span className="text-[0.6875rem] tabular-nums text-subtle">{t.seconds(Math.max(0, view.t - q.since))}</span>
                </li>
              ))}
              {view.queue.length > 6 && <li className="pl-1 text-[0.6875rem] text-subtle">{t.more(view.queue.length - 6)}</li>}
            </ol>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <p className={label}>
            {t.workers} <span className="ml-[0.1875rem] text-[0.75rem] text-fg-soft">{active}/{concurrency}</span>
          </p>
          <ul className="mt-[0.40625rem] flex flex-col gap-[0.40625rem]">
            {workers.map((w, i) => {
              const r = view.running[i];
              const off = i >= concurrency;
              const tone = tones[r?.job.tone ?? "purple"];
              return (
                <li key={w.id} className={cn("flex h-[2.46875rem] items-center gap-2 rounded-lg border border-line bg-[#1e1e20] pl-[0.4375rem] pr-[0.375rem] transition-opacity duration-300", off && "opacity-40")}>
                  <span className="flex size-[1.5625rem] shrink-0 items-center justify-center rounded-md border border-line bg-[#19191b]">{w.icon}</span>
                  <span className="w-[6.75rem] shrink-0 truncate text-[0.84375rem] font-medium text-fg">{w.name}</span>
                  <span className="relative flex h-[1.8125rem] min-w-0 flex-1 items-center overflow-hidden rounded-[0.4375rem] border border-line bg-[#212123]">
                    {r ? (
                      <span key={r.key} className="flex size-full animate-fade-in items-center gap-2 pl-[0.375rem] pr-2">
                        <span
                          aria-hidden
                          className="absolute inset-y-0 left-0 rounded-[0.375rem] transition-[width] duration-100 ease-linear"
                          style={{ width: `${(r.elapsed / r.job.duration) * 100}%`, background: tone.fill }}
                        />
                        <span className="relative"><JobIcon job={r.job} size={18} /></span>
                        <span className="relative min-w-0 flex-1 truncate text-[0.75rem] text-fg-soft">{r.job.title}</span>
                        {r.job.priority && (
                          <span className="relative flex size-[0.8125rem] items-center justify-center rounded-[0.25rem] bg-[#3a2819] text-[#f0a955]">
                            <ArrowUp className="size-[0.5625rem]" strokeWidth={2.5} aria-label={t.priority} />
                          </span>
                        )}
                        <span className={cn("relative text-[0.75rem] tabular-nums", r.finishedAt !== undefined || limited ? "text-subtle" : tone.time)}>
                          {r.finishedAt !== undefined ? (r.job.fails ? t.failed : t.done) : limited ? t.paused : t.seconds(r.elapsed)}
                        </span>
                      </span>
                    ) : (
                      <span className="pl-[0.625rem] text-[0.75rem] text-faint">{off ? t.off : t.idle}</span>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <div className="ml-[0.53125rem] mt-[1.6875rem] flex w-[5.75rem] shrink-0 flex-col gap-[0.5625rem]">
          {(
            [
              [t.done, view.done, <Check key="i" className="size-[0.6875rem]" strokeWidth={2.5} />, "bg-[#1f3a2b] text-[#6fd39a]", "text-fg"],
              [t.failed, view.failed, <X key="i" className="size-[0.6875rem]" strokeWidth={2.5} />, "bg-[#4a2224] text-[#ef6b5e]", "text-[#ef6b5e]"],
            ] as const
          ).map(([k, v, ic, tile, num]) => (
            <div key={k} className="h-[5.25rem] rounded-lg border border-line bg-[#1e1e20] px-3 pt-[0.75rem]">
              <p className={cn(label, "flex items-center gap-2")}>
                <span key={v} className={cn("flex size-[1.1875rem] animate-pop-in items-center justify-center rounded-[0.3125rem]", tile)}>{ic}</span>
                {k}
              </p>
              <p className={cn("mt-[0.9375rem] text-[1.3125rem] font-medium leading-6 tabular-nums", num)} aria-live="polite">{v}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="px-4 pb-[0.8125rem] pt-[0.8125rem] @max-[47rem]:min-w-[47.125rem]">
        <p className={label}>{t.queueDepth}</p>
        <div className="mt-[0.375rem] flex">
          <div className="relative w-[1.625rem] shrink-0 text-[0.75rem] tabular-nums text-subtle" style={{ height: CH }} aria-hidden>
            <span className="absolute right-[0.9375rem] -top-[0.5625rem]">{maxDepth}</span>
            <span className="absolute right-[0.5625rem] top-1/2 -translate-y-1/2">{maxDepth / 2}</span>
            <span className="absolute right-[0.9375rem] -bottom-[0.5rem]">0</span>
          </div>
          <svg width={CW} height={CH} viewBox={`0 0 ${CW} ${CH}`} className="max-w-full overflow-visible" role="img" aria-label={t.depthChart(n, lastDepth)}>
            <defs>
              <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor="#8f6ad8" stopOpacity="0.05" />
                <stop offset="1" stopColor="#8f6ad8" stopOpacity="0.3" />
              </linearGradient>
            </defs>
            {bands.map(([a, b]) => (
              <rect key={a} x={px(a)} width={Math.max(3, px(b) - px(a))} y={0} height={CH} fill="#2d2722" />
            ))}
            <line x1="0" x2={CW} y1="0.5" y2="0.5" stroke="rgb(255 255 255 / 0.05)" />
            <line x1="0" x2={CW} y1={CH / 2} y2={CH / 2} stroke="rgb(255 255 255 / 0.22)" strokeDasharray="3 3" strokeWidth="0.75" />
            <line x1="0" x2={CW} y1={CH - 0.5} y2={CH - 0.5} stroke="rgb(255 255 255 / 0.08)" />
            <path d={`${line}L${CW} ${CH}L0 ${CH}Z`} fill={`url(#${gradientId})`} />
            <path d={line} fill="none" stroke="#b488ee" strokeWidth="1.25" strokeLinejoin="round" />
            <circle cx={CW} cy={py(lastDepth)} r="3.5" fill="#b488ee" stroke="#1c1c1e" strokeWidth="1.5" />
          </svg>
        </div>
        <div className="mt-[0.3125rem] flex justify-between pl-[1.625rem] text-[0.75rem] text-subtle">
          <span>{t.secondsAgo(n)}</span>
          <span>{t.now}</span>
        </div>
      </div>
    </section>
  );
}
