import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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
  /** Called with the attempt id when a row is clicked. Rows become radio buttons when set. */
  onSelectAttempt?: (id: string) => void;
  /** Id of the chosen attempt (controlled). */
  selectedId?: string | null;
  /** Initially chosen attempt id when uncontrolled. */
  defaultSelectedId?: string | null;
  /** Called when the chosen attempt changes. */
  onSelectedIdChange?: (id: string | null) => void;
  /** Rows rise in one after the other when the panel mounts. */
  animateIn?: boolean;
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
  attemptProgress: "",
  doneOf: (done, total) => (
    <>
      {done} of {total} done
    </>
  ),
};

const cents = (v: number) => Math.round(v * 100) / 100;

/** Demo clock: the first tick after 200 ms, then one every 100 ms; returns the elapsed seconds those ticks add up to. */
function useElapsed(active: boolean) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!active) return;
    let id: number | undefined;
    const first = window.setTimeout(() => {
      setN(1);
      id = window.setInterval(() => setN((x) => x + 1), 100);
    }, 200);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
  }, [active]);
  return active ? n / 10 : 0;
}

interface Resolved {
  progress: number;
  cost: number;
  status: AttemptStatus;
  activity: string;
  phase: string;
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
  let phase = "static";
  if (settled) {
    activity = settled.message;
    phase = "outcome";
  }
  else if (!a.activity && a.steps?.length) {
    const step = [...a.steps].reverse().find((s) => progress >= s.from) ?? a.steps[0];
    activity = step.label;
    phase = step.label;
    if (step.total) {
      const span = (step.until ?? 100) - step.from;
      const n = Math.round(((progress - step.from) / span) * step.total);
      activity += ` ${Math.min(step.total, Math.max(1, n))}/${step.total}`;
    }
  }
  return { progress, cost: cents(cost), status, activity, phase, outcome: settled };
}

/** Default heading mark: three stacked bars. */
function StackMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="shrink-0 text-[#4fb0fe]">
      <rect x="1.5" y="2.5" width="8" height="3" rx="1.5" fill="currentColor" />
      <rect x="1.5" y="6.5" width="13" height="3" rx="1.5" fill="currentColor" opacity="0.65" />
      <rect x="1.5" y="10.5" width="5.5" height="3" rx="1.5" fill="currentColor" opacity="0.4" />
    </svg>
  );
}

const fillTone: Record<AttemptStatus, { bg: string; ring: string }> = {
  running: { bg: "rgb(79 176 254 / 0.24)", ring: "inset 0 0 0 0.5px color(srgb 0.309804 0.690196 0.996078 / 0.5)" },
  succeeded: { bg: "rgb(127 207 155 / 0.24)", ring: "inset 0 0 0 0.5px rgb(127 207 155 / 0.5)" },
  failed: { bg: "rgb(150 146 160 / 0.24)", ring: "inset 0 0 0 0.5px rgb(150 146 160 / 0.5)" },
};

function Bar({ value, status, label }: { value: number; status: AttemptStatus; label: string }) {
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div
      className="h-2 flex-1 rounded-[0.25rem] bg-fill-soft"
      role="progressbar"
      aria-label={label || undefined}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div
        className="h-full rounded-[0.25rem] transition-[width,background-color,box-shadow] duration-[600ms] ease-grow"
        style={{ width: `${pct}%`, backgroundColor: fillTone[status].bg, boxShadow: fillTone[status].ring }}
      />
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
  selectedId,
  defaultSelectedId = null,
  onSelectedIdChange,
  animateIn,
  onAttemptSettle,
  currency = "USD",
  locale,
  formatCost,
  labels,
  className,
  ...rest
}: ParallelAttemptsProps) {
  const text = { ...defaultLabels, ...labels };
  const firstPhase = useRef(new Map<string, string>());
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
  const [chosen, setChosen] = useControllableState<string | null>({
    value: selectedId,
    defaultValue: defaultSelectedId,
    onChange: onSelectedIdChange,
  });
  const t = useElapsed(autoPlay);
  const rows = attempts.map((a) => ({ a, r: resolve(a, t, autoPlay) }));
  for (const { a, r } of rows) if (!firstPhase.current.has(a.id)) firstPhase.current.set(a.id, r.phase);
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
    <section {...rest} className={cn("@container w-[45rem] max-w-full", className)} aria-label={`${title}: ${task}`}>
      <style>{"@keyframes ui-pac-in{from{opacity:0;transform:translateY(4px)}}"}</style>
      <header className="mb-4 flex h-5 items-center gap-2 text-[0.8125rem]">
        {icon ?? <StackMark />}
        <span className="font-medium text-white">{title}</span>
        <span className="min-w-0 flex-1 truncate text-subtle">{task}</span>
        <span className="shrink-0 text-xs text-subtle tabular-nums" aria-live="polite">
          {text.doneOf(<span className="font-medium text-fg">{done}</span>, attempts.length)}
        </span>
        <span className="ml-1.5 shrink-0 text-xs font-medium text-fg tabular-nums">{money(total)}</span>
      </header>

      <div role="radiogroup" className="flex flex-col gap-2">
        {rows.map(({ a, r }, i) => {
          const selectable = Boolean(onSelectAttempt);
          const Comp = selectable ? "button" : "div";
          const tone =
            r.status === "failed" ? "text-[#d0766e]" : r.status === "succeeded" ? "text-success" : "text-[#8bcbfe]";
          return (
            <Comp
              key={a.id}
              {...(selectable
                ? {
                    type: "button" as const,
                    role: "radio",
                    "aria-checked": chosen === a.id,
                    onClick: () => {
                      setChosen(a.id);
                      onSelectAttempt?.(a.id);
                    },
                  }
                : {})}
              style={animateIn ? { animationDelay: `${i * 0.07}s` } : undefined}
              className={cn(
                "flex h-[3.875rem] w-full items-center rounded-[0.625rem] bg-card pr-4 pl-3 text-left ring-card @max-[40rem]:h-auto @max-[40rem]:flex-wrap @max-[40rem]:py-2.5",
                animateIn && "animate-[ui-pac-in_0.42s_var(--ease-grow)_backwards]",
                selectable &&
                  "cursor-pointer transition-colors hover:bg-[#212023] aria-checked:ring-card-strong disabled:pointer-events-none disabled:opacity-45",
              )}
            >
              <span className="grid size-7 shrink-0 place-items-center rounded-[0.4375rem] bg-overlay text-white/62 ring-card [&_svg]:size-3.5">
                {a.icon}
              </span>
              <span className="ml-3.5 flex w-[17.3125rem] min-w-0 shrink-0 flex-col @max-[40rem]:w-0 @max-[40rem]:flex-1 @max-[40rem]:shrink">
                <span className="flex h-5 min-w-0 items-center text-[0.8125rem]">
                  <span className="max-w-[7.5rem] shrink-0 truncate font-medium text-fg">{a.model}</span>
                  <span className="ml-4 min-w-0 truncate text-subtle">{a.approach}</span>
                </span>
                <span className="relative h-[1.125rem] text-xs leading-[1.125rem]">
                  <span
                    key={r.phase}
                    className={cn("absolute inset-0 truncate", r.phase !== firstPhase.current.get(a.id) && "animate-[ui-fade_0.32s_ease_both]", tone)}
                  >
                    {r.activity}
                  </span>
                </span>
              </span>
              <span className="ml-5 flex flex-1 items-center @max-[40rem]:order-last @max-[40rem]:mt-2 @max-[40rem]:ml-0 @max-[40rem]:basis-full">
                <Bar value={r.progress} status={r.status} label={text.attemptProgress} />
              </span>
              <span className="flex w-[6.875rem] shrink-0 flex-col items-end tabular-nums">
                <span
                  key={r.outcome ? "outcome" : "live"}
                  className={cn(
                    "h-5 animate-[ui-fade_0.32s_ease_both] text-[0.8125rem] leading-5",
                    r.status === "failed" ? "font-medium text-[#d0766e]" : r.status === "succeeded" ? "font-medium text-success" : "text-subtle",
                  )}
                >
                  {r.outcome ? r.outcome.label : `${Math.round(r.progress)}%`}
                </span>
                <span className="text-xs leading-[1.125rem] text-subtle">
                  {r.outcome?.elapsed ? `${r.outcome.elapsed} · ` : ""}
                  {money(r.cost)}
                </span>
              </span>
            </Comp>
          );
        })}
      </div>
    </section>
  );
}
