import { useEffect, useRef, type HTMLAttributes, type ReactNode } from "react";
import { ArrowUpRight, ChevronsDownUp, ChevronsUpDown, Pause, Play, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface AgentMonitorStep {
  id: string;
  /** Mark of the tool the step uses. */
  icon?: ReactNode;
  /** Copy while the step runs, e.g. "Collecting the v3.2 issues". */
  label: string;
  /** Copy once it finished, e.g. "Collected 14 issues". */
  doneLabel: string;
  /** How long the step takes, in seconds. */
  duration: number;
}

export type AgentMonitorStatus = "idle" | "running" | "paused" | "done" | "cancelled";

/** Every UI text of the monitor, so it can be translated. Entries with values are functions. */
export interface AgentMonitorLabels {
  /** Status chip text by status. */
  statuses: Record<AgentMonitorStatus, string>;
  /** Accessible name of the collapse button while the history is open. */
  collapse: string;
  /** Accessible name of the collapse button while the history is collapsed. */
  expand: string;
  /** Accessible name of the step timing bar. */
  stepTiming: string;
  /** Accessible name of the finished steps list. */
  finishedSteps: string;
  /** Pause button. */
  pause: string;
  /** Resume button (shown while paused). */
  resume: string;
  /** Cancel button. */
  cancel: string;
  /** Open-log button. */
  log: string;
  /** Duration of a finished step, e.g. "1.7s". */
  stepDuration: (seconds: number) => string;
}

export interface AgentMonitorProps extends HTMLAttributes<HTMLElement> {
  /** Model / agent name. */
  name: string;
  /** Second line, truncated. */
  subtitle?: string;
  /** Vendor mark. */
  icon?: ReactNode;
  steps: AgentMonitorStep[];
  /** Start running on mount (after `startDelay`). */
  autoPlay?: boolean;
  /** Seconds the card sits idle before the first step starts. */
  startDelay?: number;
  /** Seconds already elapsed at mount; with `autoPlay={false}` this freezes the card at that moment. */
  initialElapsed?: number;
  /** Controlled clock in seconds (excluding pauses). When set the card does not tick by itself; the app advances it. */
  elapsed?: number;
  /** Called with the clock whenever it changes (every tick while the card runs its own clock). */
  onElapsedChange?: (elapsed: number) => void;
  /** ISO 4217 currency code of the cost readout. */
  currency?: string;
  /** BCP 47 locale of the cost readout. Without it the cost uses `en-US` (the original look). */
  locale?: string;
  /** Formats the running cost. Defaults to `Intl.NumberFormat` with `currency` and `locale`, three decimals. */
  formatCost?: (amount: number) => string;
  /** Spend per running second, in dollars. */
  costPerSecond?: number;
  /** Copy of the idle task row. */
  emptyLabel?: string;
  /** Whether the history is collapsed (controlled). */
  collapsed?: boolean;
  /** Start with the history collapsed. */
  defaultCollapsed?: boolean;
  /** Called when the collapse button is pressed. */
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Whether the run is paused (controlled). */
  paused?: boolean;
  /** Start paused. */
  defaultPaused?: boolean;
  /** Called when the run is paused or resumed. */
  onPausedChange?: (paused: boolean) => void;
  /** Whether the run was cancelled (controlled). */
  cancelled?: boolean;
  /** Start cancelled. */
  defaultCancelled?: boolean;
  /** Called when the run is cancelled. */
  onCancelledChange?: (cancelled: boolean) => void;
  onPause?: () => void;
  onResume?: () => void;
  onCancel?: () => void;
  onOpenLog?: () => void;
  /** Fired when the last step finishes. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<AgentMonitorLabels>;
}

const clockFmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const chip: Record<AgentMonitorStatus, string> = {
  idle: "bg-[#262628] text-subtle",
  running: "bg-[#1b2f4d] text-[#5aa2f2]",
  paused: "bg-[#3a2f1e] text-warning",
  done: "bg-[#1f3a2b] text-[#6fd39a]",
  cancelled: "bg-danger-bg text-danger",
};

const defaultLabels: AgentMonitorLabels = {
  statuses: { idle: "Idle", running: "Running", paused: "Paused", done: "Done", cancelled: "Cancelled" },
  collapse: "Collapse",
  expand: "Expand",
  stepTiming: "Step timing",
  finishedSteps: "Finished steps",
  pause: "Pause",
  resume: "Resume",
  cancel: "Cancel",
  log: "Log",
  stepDuration: (s) => `${s.toFixed(1)}s`,
};

const ghostBtn =
  "flex h-6 items-center gap-[0.375rem] rounded-sm bg-[#161618] px-[0.5rem] text-[0.71875rem] font-medium text-muted transition-colors duration-150 hover:bg-[#232325] hover:text-fg active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45";

/** Compact live card for one running agent: current step, per-step timing bar, history, pause / cancel. */
export function AgentMonitor({
  name,
  subtitle,
  icon,
  steps,
  autoPlay = true,
  startDelay = 0.6,
  initialElapsed = 0,
  elapsed,
  onElapsedChange,
  currency = "USD",
  locale,
  formatCost,
  costPerSecond = 0.0058,
  emptyLabel = "No task yet",
  collapsed: collapsedProp,
  defaultCollapsed = false,
  onCollapsedChange,
  paused: pausedProp,
  defaultPaused = false,
  onPausedChange,
  cancelled: cancelledProp,
  defaultCancelled = false,
  onCancelledChange,
  onPause,
  onResume,
  onCancel,
  onOpenLog,
  onComplete,
  labels: labelOverrides,
  className,
  ...props
}: AgentMonitorProps) {
  const t = { ...defaultLabels, ...labelOverrides, statuses: { ...defaultLabels.statuses, ...labelOverrides?.statuses } };
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original output)
  const costFormat = new Intl.NumberFormat(locale ?? "en-US", { style: "currency", currency, minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const money = formatCost ?? ((v: number) => (v < 0.001 ? `<${costFormat.format(0.001)}` : costFormat.format(v)));
  const total = steps.reduce((a, s) => a + s.duration, 0);
  // Seconds since mount, excluding pauses.
  const [clock, setClock] = useControllableState({ value: elapsed, defaultValue: initialElapsed, onChange: onElapsedChange });
  const [paused, setPaused] = useControllableState({ value: pausedProp, defaultValue: defaultPaused, onChange: onPausedChange });
  const [cancelled, setCancelled] = useControllableState({ value: cancelledProp, defaultValue: defaultCancelled, onChange: onCancelledChange });
  const [collapsed, setCollapsed] = useControllableState({ value: collapsedProp, defaultValue: defaultCollapsed, onChange: onCollapsedChange });
  const ticking = elapsed === undefined;
  const base = useRef(clock);
  base.current = clock;

  const run = Math.max(0, Math.min(total, clock - startDelay)); // seconds of actual work
  const finished = run >= total;
  useEffect(() => {
    if (!autoPlay || !ticking || paused || cancelled || finished) return;
    const t0 = performance.now();
    const from = base.current;
    const id = window.setInterval(() => {
      base.current = from + (performance.now() - t0) / 1000;
      setClock(base.current);
    }, 50);
    return () => window.clearInterval(id);
  }, [autoPlay, ticking, paused, cancelled, finished, setClock]);

  const fired = useRef(false);
  useEffect(() => {
    if (finished && !fired.current) {
      fired.current = true;
      onComplete?.();
    }
  }, [finished, onComplete]);

  const started = clock >= startDelay && steps.length > 0;
  const status: AgentMonitorStatus = cancelled ? "cancelled" : !started ? "idle" : finished ? "done" : paused ? "paused" : "running";

  let acc = 0;
  let current = -1;
  steps.forEach((s, i) => {
    if (current === -1 && run < acc + s.duration) current = i;
    acc += s.duration;
  });
  if (finished) current = steps.length;
  const doneSteps = started ? steps.slice(0, current) : [];
  const active = started && !finished ? steps[current] : undefined;
  const activeElapsed = active ? run - doneSteps.reduce((a, s) => a + s.duration, 0) : 0;
  const last = steps[steps.length - 1];

  return (
    <section
      {...props}
      aria-label={name}
      className={cn(
        "w-[21.3125rem] max-w-full animate-fade-in rounded-[0.875rem] border border-line bg-[#1c1c1e] p-[0.875rem] pb-3 pt-[0.9375rem] shadow-overlay [animation-duration:500ms]",
        className,
      )}
    >
      <header className={cn("flex h-[1.6875rem] items-center gap-2 transition-opacity duration-300", status === "idle" && "opacity-60")}>
        <span className="flex size-[1.6875rem] shrink-0 items-center justify-center rounded-md border border-line bg-[#18181a] shadow-card">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.8125rem] font-medium leading-[1rem] text-fg">{name}</span>
          {subtitle && <span className="block truncate text-[0.71875rem] leading-[0.875rem] text-subtle">{subtitle}</span>}
        </span>
        <span className="ml-1 text-[0.6875rem] tabular-nums text-fg-soft">{money(run * costPerSecond)}</span>
        <span role="status" className={cn("flex h-[1.1875rem] items-center gap-[0.375rem] rounded-[0.3125rem] px-[0.375rem] text-[0.6875rem] font-medium transition-colors duration-300", chip[status])}>
          <span className={cn("size-[0.3125rem] rounded-[1.5px] bg-current", status === "running" && "animate-pulse-soft")} />
          {t.statuses[status]}
        </span>
        <button
          type="button"
          aria-label={collapsed ? t.expand : t.collapse}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((c) => !c)}
          className="-mr-1 ml-1 flex size-5 items-center justify-center rounded-sm text-subtle transition-colors hover:bg-raised hover:text-fg"
        >
          {collapsed ? <ChevronsUpDown className="size-3" /> : <ChevronsDownUp className="size-3" />}
        </button>
      </header>

      <div
        aria-live="polite"
        className="mt-[0.75rem] flex h-[2.25rem] items-center gap-[0.4375rem] rounded-lg bg-[#161618] pl-[0.375rem] pr-[0.625rem]"
      >
        {active || (finished && last) ? (
          <>
            <span key={(active ?? last).id} className="flex size-6 shrink-0 animate-pop-in items-center justify-center rounded-sm border border-line bg-[#1e1e20]">
              {(active ?? last).icon}
            </span>
            <span key={`${(active ?? last).id}-l`} className="min-w-0 flex-1 animate-fade-in truncate text-[0.75rem] font-medium text-fg">
              {active ? active.label : last.doneLabel}
            </span>
            <span className="text-[0.75rem] tabular-nums text-subtle" role="timer">{clockFmt(run)}</span>
          </>
        ) : (
          <span className="pl-1 text-[0.75rem] text-faint">{emptyLabel}</span>
        )}
      </div>

      {!collapsed && started && (
        <>
          <div
            role="progressbar"
            aria-label={t.stepTiming}
            aria-valuemin={0}
            aria-valuemax={steps.length}
            aria-valuenow={doneSteps.length}
            className="mt-[0.75rem] flex h-[0.375rem] gap-[0.125rem]"
          >
            {doneSteps.map((s) => (
              <span key={s.id} className="h-full min-w-[0.1875rem] rounded-full bg-[#343437]" style={{ flexGrow: s.duration, flexBasis: 0 }} />
            ))}
            {active && (
              <span
                className={cn("relative h-full min-w-[0.375rem] overflow-hidden rounded-full", status === "paused" ? "bg-[#4a3d26]" : "bg-[#2c446f]")}
                style={{ flexGrow: Math.max(activeElapsed, 0.02), flexBasis: 0 }}
              >
                {status === "running" && (
                  <span className="absolute inset-0 animate-shimmer bg-[linear-gradient(90deg,transparent_30%,rgb(160_190_240/0.55)_50%,transparent_70%)] bg-[length:200%_100%]" />
                )}
              </span>
            )}
          </div>
          {doneSteps.length > 0 && (
            <ol className="mt-[0.75rem] flex flex-col-reverse" aria-label={t.finishedSteps}>
              {(finished ? doneSteps.slice(0, -1) : doneSteps).map((s) => (
                <li key={s.id} className="flex h-[1.625rem] animate-slide-up items-center gap-2 pl-[0.4375rem] pr-2">
                  <span className="flex size-[1.1875rem] shrink-0 items-center justify-center rounded-[0.3125rem] border border-line bg-[#1e1e20]">{s.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-[0.75rem] text-muted">{s.doneLabel}</span>
                  <span className="text-[0.75rem] tabular-nums text-subtle">{t.stepDuration(s.duration)}</span>
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      <footer className="mt-[0.8125rem] flex h-6 items-center gap-1">
        {(status === "running" || status === "paused") && (
          <>
            <button
              type="button"
              className={ghostBtn}
              onClick={() => {
                setPaused((p) => !p);
                (paused ? onResume : onPause)?.();
              }}
            >
              {paused ? <Play className="size-[0.5625rem] fill-current" /> : <Pause className="size-[0.5625rem]" strokeWidth={2.5} />}
              {paused ? t.resume : t.pause}
            </button>
            <button
              type="button"
              className={ghostBtn}
              onClick={() => {
                setCancelled(true);
                onCancel?.();
              }}
            >
              <X className="size-[0.625rem]" strokeWidth={2} />
              {t.cancel}
            </button>
          </>
        )}
        <span className="ml-auto text-[0.71875rem] tabular-nums text-subtle">
          {Math.min(steps.length, Math.max(1, current + 1))}/{steps.length}
        </span>
        <button
          type="button"
          onClick={onOpenLog}
          className="ml-[0.625rem] flex h-6 items-center gap-[0.4375rem] rounded-sm px-[0.375rem] text-[0.71875rem] font-medium text-muted transition-colors hover:bg-raised hover:text-fg"
        >
          {t.log} <ArrowUpRight className="size-[0.625rem]" strokeWidth={2} />
        </button>
      </footer>
    </section>
  );
}
