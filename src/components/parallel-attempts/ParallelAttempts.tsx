import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export type AttemptStatus = "running" | "succeeded" | "failed";

/** One phase of an attempt's work, shown as its live activity line. */
export interface AttemptStep {
  /** Progress (0-100) at which this step becomes the current activity. */
  from: number;
  /** Activity text, e.g. "Reading checkout.spec.ts" or "Running tests". */
  label: string;
  /** When set, a counter `n/total` is appended to the label (e.g. test runs). */
  total?: number;
  /** Progress at which the counter reaches `total`. Defaults to 100. */
  until?: number;
}

/** How an attempt ends once its progress reaches `at`. */
export interface AttemptOutcome {
  /** Progress (0-100) at which the attempt settles. */
  at: number;
  /** Final state. */
  status: Exclude<AttemptStatus, "running">;
  /** Short label in the right column, e.g. "Failed". */
  label: string;
  /** Detail shown on the activity line, e.g. "Still flaky – 3 of 20 runs failed". */
  message: string;
  /** Wall time shown next to the cost, e.g. "1m 44s". */
  elapsed?: string;
}

export interface ParallelAttempt {
  /** Stable id. */
  id: string;
  /** Model name, e.g. "Opus 5.5". Truncated when long. */
  model: string;
  /** Model / provider mark shown in the tile. */
  icon?: ReactNode;
  /** The approach this attempt is taking, e.g. "Add a retry with backoff". */
  approach: string;
  /** Progress 0-100 (the starting value when `autoPlay` is on). */
  progress: number;
  /** Spend in dollars so far (the starting value when `autoPlay` is on). */
  cost: number;
  /** Explicit state. Ignored while `autoPlay` drives the attempt toward its `outcome`. */
  status?: AttemptStatus;
  /** Static activity line; overrides `steps`. */
  activity?: string;
  /** Activity phases, picked by progress. */
  steps?: AttemptStep[];
  /** Progress gained per second while `autoPlay` is on. */
  speed?: number;
  /** Dollars spent per percent of progress while `autoPlay` is on. */
  costPerPercent?: number;
  /** How (and when) the attempt settles. Applied immediately when progress is already past `at`. */
  outcome?: AttemptOutcome;
}

/** Every UI text, so the panel can be translated. Entries with numbers return nodes so the number keeps its own text node. */
export interface ParallelAttemptsLabels {
  /** Accessible name of each progress bar. */
  attemptProgress: string;
  /** Header counter, e.g. "2 of 3 done". `done` arrives already emphasised. */
  doneOf: (done: ReactNode, total: number) => ReactNode;
}

export interface ParallelAttemptsProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Bold heading, e.g. "Best of 3". */
  title: string;
  /** The task all attempts are solving. */
  task: string;
  /** Attempts racing in parallel. */
  attempts: ParallelAttempt[];
  /** Animate progress, spend and activity live from each attempt's `speed` / `steps` / `outcome`. */
  autoPlay?: boolean;
  /** Icon before the title. Defaults to a stacked-bars mark. */
  icon?: ReactNode;
  /** Called with the attempt id when a row is clicked. Rows become buttons when set. */
  onSelectAttempt?: (id: string) => void;
  /** Called once when an attempt settles during auto-play. */
  onAttemptSettle?: (id: string, status: Exclude<AttemptStatus, "running">) => void;
  /** Currency code used to format spend. */
  currency?: string;
  /** BCP 47 locale for spend. Without it spend uses `en-US` (the original look). */
  locale?: string;
  /** Formats every amount of spend. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatCost?: (amount: number) => string;
  /** Override any UI text. */
  labels?: Partial<ParallelAttemptsLabels>;
}

const defaultLabels: ParallelAttemptsLabels = {
  attemptProgress: "Attempt progress",
  doneOf: (done, total) => (
    <>
      {done} of {total} done
    </>
  ),
};

const cents = (v: number) => Math.round(v * 100) / 100;

function useElapsed(active: boolean) {
  const [t, setT] = useState(0);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setT((now - start) / 1000);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return active ? t : 0;
}

interface Resolved {
  progress: number;
  cost: number;
  status: AttemptStatus;
  activity: string;
  outcome?: AttemptOutcome;
}

function resolve(a: ParallelAttempt, t: number, autoPlay: boolean): Resolved {
  let progress = a.progress;
  let cost = a.cost;
  if (autoPlay) {
    const cap = a.outcome ? Math.max(a.outcome.at, a.progress) : 100;
    progress = Math.min(cap, a.progress + (a.speed ?? 0) * t);
    cost = a.cost + (progress - a.progress) * (a.costPerPercent ?? 0);
  }
  const settled = a.outcome && progress >= a.outcome.at ? a.outcome : undefined;
  const status: AttemptStatus = settled ? settled.status : autoPlay ? "running" : (a.status ?? "running");
  let activity = a.activity ?? "";
  if (settled) activity = settled.message;
  else if (!a.activity && a.steps?.length) {
    const step = [...a.steps].reverse().find((s) => progress >= s.from) ?? a.steps[0];
    activity = step.label;
    if (step.total) {
      const span = (step.until ?? 100) - step.from;
      const n = Math.round(((progress - step.from) / span) * step.total);
      activity += ` ${Math.min(step.total, Math.max(1, n))}/${step.total}`;
    }
  }
  return { progress, cost: cents(cost), status, activity, outcome: settled };
}

/** Default heading mark: three stacked bars. */
function StackMark() {
  return (
    <svg width="13" height="12" viewBox="0 0 13 12" aria-hidden className="shrink-0">
      <rect x="0" y="0.5" width="9" height="2.4" rx="1.2" fill="#4eaef3" />
      <rect x="0" y="4.8" width="12" height="2.4" rx="1.2" fill="#3a74a6" />
      <rect x="0" y="9.1" width="6.5" height="2.4" rx="1.2" fill="#2c5272" />
    </svg>
  );
}

const fillTone: Record<AttemptStatus, string> = {
  running: "bg-[#31465b] shadow-[inset_0_0_0_1px_rgb(98_150_200/0.45)]",
  succeeded: "bg-[#2c5a43] shadow-[inset_0_0_0_1px_rgb(127_207_155/0.35)]",
  failed: "bg-[#46424b] shadow-[inset_0_0_0_1px_rgb(150_146_160/0.45)]",
};

function Bar({ value, status, shimmer, delay, label }: { value: number; status: AttemptStatus; shimmer: boolean; delay: number; label: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className="relative h-2 flex-1 overflow-hidden rounded-full bg-[#262528]"
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div
        className={cn(
          "absolute inset-y-0 left-0 rounded-full transition-[background-color,box-shadow] delay-75 duration-200 ease-out-quint",
          fillTone[status],
        )}
        style={{ width: `${pct}%` }}
      >
        <div
          aria-hidden
          className={cn(
            "absolute inset-y-0 right-0 w-11 max-w-full rounded-r-full bg-[linear-gradient(to_right,transparent,#3b6e9c)] transition-opacity delay-75 duration-200",
            status !== "running" && "opacity-0",
          )}
        />
        <div aria-hidden className="absolute inset-0 rounded-full shadow-[inherit]" />
      </div>
      {shimmer && status === "running" && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ clipPath: `inset(0 ${100 - pct}% 0 0 round 999px)` }}
        >
          <div
            className="absolute inset-0 animate-[pa-sweep_1.5s_linear_infinite] bg-[linear-gradient(90deg,transparent_38%,rgb(150_180_210/0.32)_50%,transparent_62%)]"
            style={{ animationDelay: `${delay}s` }}
          />
        </div>
      )}
    </div>
  );
}

/**
 * Several agents attempt the same task in parallel ("best of N"); each row shows the model,
 * its approach, a live activity line, a progress bar and spend, settling into a result.
 */
export function ParallelAttempts({
  title,
  task,
  attempts,
  autoPlay = false,
  icon,
  onSelectAttempt,
  onAttemptSettle,
  currency = "USD",
  locale,
  formatCost,
  labels,
  className,
  ...rest
}: ParallelAttemptsProps) {
  const text = { ...defaultLabels, ...labels };
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original output);
  // grouping stays off in that case because the original `toFixed(2)` never grouped.
  const money =
    formatCost ??
    ((v: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
        useGrouping: locale !== undefined,
      }).format(v));
  const reduce = useReducedMotion();
  const t = useElapsed(autoPlay);
  const rows = attempts.map((a) => ({ a, r: resolve(a, t, autoPlay) }));
  const done = rows.filter(({ r }) => r.status !== "running").length;
  const total = rows.reduce((s, { r }) => s + r.cost, 0);

  const settledRef = useRef(new Set<string>());
  useEffect(() => {
    if (!autoPlay) return;
    for (const { a, r } of rows) {
      if (r.status !== "running" && !settledRef.current.has(a.id)) {
        settledRef.current.add(a.id);
        onAttemptSettle?.(a.id, r.status);
      }
    }
  });

  return (
    <section {...rest} className={cn("@container w-[45.125rem] max-w-full", className)} aria-label={`${title}: ${task}`}>
      <style>{"@keyframes pa-sweep{0%{transform:translateX(-62%)}48%,100%{transform:translateX(62%)}}"}</style>
      <header className="mb-4 flex h-5 items-center gap-2 pr-0.5 pl-[0.21875rem] text-[0.8125rem]">
        {icon ?? <StackMark />}
        <span className="font-medium text-fg">{title}</span>
        <span className="min-w-0 flex-1 truncate text-[#858488]">{task}</span>
        <span className="shrink-0 text-xs text-[#858488] tabular-nums" aria-live="polite">
          {text.doneOf(<span className="font-medium text-fg">{done}</span>, attempts.length)}
        </span>
        <span className="ml-[0.3125rem] shrink-0 font-medium text-fg tabular-nums">{money(total)}</span>
      </header>

      <ul className="flex flex-col gap-[0.4375rem]">
        {rows.map(({ a, r }, i) => {
          const Comp = onSelectAttempt ? "button" : "div";
          const tone =
            r.status === "failed" ? "text-[#d0766e]" : r.status === "succeeded" ? "text-success" : "text-[#8bc2f7]";
          return (
            <li key={a.id}>
              <Comp
                {...(onSelectAttempt ? { type: "button" as const, onClick: () => onSelectAttempt(a.id) } : {})}
                className={cn(
                  "flex h-[3.9375rem] w-full items-center rounded-xl border border-line bg-surface pr-[1.0625rem] pl-[0.6875rem] text-left @max-[40rem]:h-auto @max-[40rem]:flex-wrap @max-[40rem]:py-2.5",
                  onSelectAttempt &&
                    "cursor-pointer transition-colors duration-150 ease-out-quint hover:bg-[#212023] disabled:pointer-events-none disabled:opacity-45",
                )}
              >
                <span className="grid size-7 shrink-0 place-items-center rounded-lg border border-white/[0.06] bg-[#222124] shadow-card [&_svg]:size-3.5">
                  {a.icon}
                </span>
                <span className="ml-3.5 flex w-[17.375rem] min-w-0 shrink-0 flex-col @max-[40rem]:w-0 @max-[40rem]:flex-1 @max-[40rem]:shrink">
                  <span className="flex h-5 min-w-0 items-center text-[0.8125rem]">
                    <span className="max-w-[5.625rem] shrink-0 truncate font-medium text-fg">{a.model}</span>
                    <span aria-hidden className="mx-[0.4375rem] text-subtle">·</span>
                    <span className="min-w-0 truncate text-[#858488]">{a.approach}</span>
                  </span>
                  <span className="relative h-[1.125rem] text-xs leading-[1.125rem]">
                    <AnimatePresence initial={false}>
                      <motion.span
                        key={r.outcome ? "outcome" : "live"}
                        initial={{ opacity: reduce ? 1 : 0 }}
                        animate={{ opacity: 1 }}
                        transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
                        className={cn("absolute inset-0 truncate", tone)}
                      >
                        {r.activity}
                      </motion.span>
                    </AnimatePresence>
                  </span>
                </span>
                <span className="ml-5 flex flex-1 items-center @max-[40rem]:order-last @max-[40rem]:mt-2 @max-[40rem]:ml-0 @max-[40rem]:basis-full">
                  <Bar value={r.progress} status={r.status} shimmer={!reduce} delay={-i * 0.55} label={text.attemptProgress} />
                </span>
                <span className="flex w-[6.75rem] shrink-0 flex-col items-end text-[0.8125rem] leading-[1.125rem] tabular-nums">
                  <span
                    className={cn(
                      "h-5 leading-5 transition-colors duration-150",
                      r.status === "failed" ? "font-medium text-[#d0766e]" : r.status === "succeeded" ? "font-medium text-success" : "text-[#858488]",
                    )}
                  >
                    {r.outcome ? r.outcome.label : `${Math.round(r.progress)}%`}
                  </span>
                  <span className="text-[#858488]">
                    {r.outcome?.elapsed ? `${r.outcome.elapsed} · ` : ""}
                    {money(r.cost)}
                  </span>
                </span>
              </Comp>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
