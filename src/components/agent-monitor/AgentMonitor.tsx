import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from "react";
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
  /** Tool the step runs in, shown under the step's name when the folded card announces it, e.g. "Linear". */
  tool?: string;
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
  /** Accessible name of the card: name, status and what it is doing (the task is empty while paused or cancelled). */
  summary: (name: string, status: string, task: string) => string;
  /** Second line of the hint a folded card shows for a step, e.g. "Linear · 1.7s". */
  stepPeek: (tool: string | undefined, duration: string) => string;
  /** Accessible name of the folded card's button, from the card's own name; pressing it unfolds the card. */
  unfoldCard: (summary: string) => string;
  /** Accessible name of the cost readout, e.g. "Cost so far $0.013". */
  costSoFar: (cost: string) => string;
  /** Accessible name of the run clock, e.g. "Running for 2s". */
  runningFor: (seconds: number) => string;
  /** Accessible name of a finished step's row, e.g. "Collected 14 issues – details". */
  stepDetails: (doneLabel: string) => string;
  /** Task row copy while paused, e.g. "Paused · Collecting the v3.2 issues". */
  pausedStep: (label: string) => string;
  /** Task row copy once cancelled, e.g. "Cancelled after 1s". */
  cancelledAfter: (seconds: number) => string;
  /** Accessible name of the step timing bar, from "label, duration" parts. */
  stepTimingSummary: (parts: string[]) => string;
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
  /** Called when a finished step's row is pressed. */
  onStepClick?: (step: AgentMonitorStep) => void;
  /** Fired when the last step finishes. */
  onComplete?: () => void;
  /** Override any UI text. */
  labels?: Partial<AgentMonitorLabels>;
}

const clockFmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

const chip: Record<AgentMonitorStatus, string> = {
  idle: "text-subtle",
  running: "bg-[#4fb0fe]/16 text-[#4fb0fe] light:bg-[#0070d6]/8 light:text-[#005bb0]",
  paused: "bg-white/4 text-muted",
  done: "bg-success/16 text-success",
  cancelled: "bg-white/4 text-muted",
};

const defaultLabels: AgentMonitorLabels = {
  statuses: { idle: "Idle", running: "Running", paused: "Paused", done: "Done", cancelled: "Cancelled" },
  collapse: "Fold away",
  expand: "Unfold",
  stepTiming: "Step timing",
  finishedSteps: "Finished steps",
  pause: "Pause",
  resume: "Resume",
  cancel: "Cancel",
  log: "Log",
  stepDuration: (s) => `${s.toFixed(1)}s`,
  summary: (name, status, task) => (task ? `${name}: ${status} – ${task}` : `${name}: ${status}`),
  stepPeek: (tool, duration) => (tool ? `${tool} · ${duration}` : duration),
  unfoldCard: (summary) => `${summary} – open`,
  costSoFar: (cost) => `Cost so far ${cost}`,
  runningFor: (s) => `Running for ${s}s`,
  stepDetails: (label) => `${label} – details`,
  pausedStep: (label) => `Paused · ${label}`,
  cancelledAfter: (s) => `Cancelled after ${s}s`,
  stepTimingSummary: (parts) => parts.join("; "),
};

const agmcKeyframes =
  "@keyframes ui-agmc-in{from{opacity:0;transform:translate(0,var(--in-y,0px)) scale(var(--in-scale,1));filter:blur(var(--in-blur,0px))}to{opacity:1;transform:none;filter:none}}@keyframes ui-agmc-join{from{opacity:0;transform:scale(0.5)}to{opacity:1;transform:none}}@keyframes ui-agmc-peek{0%{opacity:0;transform:translateY(4px) scale(0.97)}12%{opacity:1;transform:none}88%{opacity:1;transform:none}100%{opacity:0;transform:translateY(-2px) scale(0.97)}}@keyframes ui-agmc-morph-in{from{opacity:0;transform:scale(var(--in-scale,1));filter:blur(var(--in-blur,0px))}to{opacity:1;transform:scale(1);filter:blur(0px)}}";

const ghostBtn =
  "flex h-6 items-center gap-1 rounded-[7px] bg-[#161618] light:bg-[#f4f4f5] pl-[7px] pr-[9px] text-[11.5px] font-medium text-fg-soft transition-colors duration-150 hover:bg-white/11 hover:text-fg active:scale-[0.97] [&_svg]:size-[11px] [&_svg]:text-subtle";

const shineText =
  "bg-[linear-gradient(90deg,rgb(255_255_255/0.45)_0%,rgb(255_255_255/0.45)_38%,rgb(255_255_255)_50%,rgb(255_255_255/0.45)_62%,rgb(255_255_255/0.45)_100%)] bg-[length:300%_100%] bg-clip-text text-transparent animate-[ui-shine_1.5s_linear_infinite]";

/** Shows `children` and, when `id` changes, slides the previous content out while the new one slides in. */
function Morph({ id, children, y, scale = 1, blur = 2, className, still }: { id: string; children: ReactNode; y: number; scale?: number; blur?: number; className?: string; still?: boolean }) {
  const last = useRef({ id, children });
  const swapped = useRef(false);
  if (last.current.id !== id) swapped.current = true;
  const [gone, setGone] = useState<{ key: number; node: ReactNode }[]>([]);
  const n = useRef(0);
  useEffect(() => {
    if (last.current.id === id) {
      last.current = { id, children };
      return;
    }
    const key = n.current++;
    const old = last.current.children;
    last.current = { id, children };
    setGone((g) => [...g, { key, node: old }]);
    const t = window.setTimeout(() => setGone((g) => g.filter((x) => x.key !== key)), 400);
    return () => window.clearTimeout(t);
  }, [id, children]);
  return (
    <span className={cn("relative inline-flex min-w-0", className)}>
      {gone.map((g) => (
        <span
          key={g.key}
          aria-hidden
          style={{ "--out-y": `${-y}px`, "--out-scale": 1 / scale, "--out-blur": `${blur}px` } as CSSProperties}
          className={cn("pointer-events-none absolute inset-0 flex items-center", scale === 1 ? "animate-[ui-out_0.38s_var(--ease-grow)_both]" : "animate-[ui-out_0.24s_ease_both]")}
        >
          {g.node}
        </span>
      ))}
      <span
        key={id}
        style={{ "--in-y": `${y}px`, "--in-scale": scale, "--in-blur": `${blur}px` } as CSSProperties}
        className={cn("flex min-w-0 flex-1 items-center", (!still || swapped.current) && "animate-[ui-agmc-in_0.38s_var(--ease-grow)_both]")}
      >
        {children}
      </span>
    </span>
  );
}

/** Compact live card for one running agent: current step, per-step timing bar, history, pause / cancel. */
export function AgentMonitor({
  name,
  subtitle,
  icon,
  steps,
  autoPlay = true,
  startDelay = 0.3,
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
  onStepClick,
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
  const [begun, setBegun] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setBegun(true), 20);
    return () => window.clearTimeout(id);
  }, []);
  const base = useRef(clock);
  base.current = clock;

  const run = Math.max(0, Math.min(total, clock - startDelay)); // seconds of actual work
  const finished = run >= total;
  useEffect(() => {
    if (!autoPlay || !ticking || paused || cancelled || finished) return;
        const id = window.setInterval(() => {
      base.current = base.current + 0.1;
      setClock(base.current);
    }, 100);
    return () => window.clearInterval(id);
  }, [autoPlay, ticking, paused, cancelled, finished, setClock]);

  const fired = useRef(false);
  useEffect(() => {
    if (finished && !fired.current) {
      fired.current = true;
      onComplete?.();
    }
  }, [finished, onComplete]);

  const started = (clock > startDelay || (autoPlay && begun && clock >= startDelay)) && steps.length > 0;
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
  const shown = finished ? last : active;
  const listed = (finished ? doneSteps.slice(0, -1) : doneSteps).map((s) => ({ step: s, duration: s.duration, text: s.doneLabel }));
  if (cancelled && active) listed.push({ step: active, duration: activeElapsed, text: active.label });
  const bar = [...doneSteps.map((s) => ({ id: s.id, grow: s.duration, label: s.doneLabel, seconds: s.duration, live: false, cancelled: false }))];
  if (active) bar.push({ id: active.id, grow: Math.max(activeElapsed, 0.02), label: active.label, seconds: activeElapsed, live: !cancelled, cancelled });
  const task = cancelled ? t.cancelledAfter(Math.floor(run)) : !shown ? emptyLabel : finished ? last.doneLabel : paused ? t.pausedStep(shown.label) : shown.label;
  const cost = money(run * costPerSecond);
  const lit = status === "running";
  const counter = Math.min(steps.length, Math.max(1, current + 1));
  const quiet = paused || cancelled;
  const controls = status === "running" || status === "paused";
  const wasControls = useRef(controls);
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    if (wasControls.current && !controls) {
      setLeaving(true);
      const id = window.setTimeout(() => setLeaving(false), 260);
      wasControls.current = controls;
      return () => window.clearTimeout(id);
    }
    wasControls.current = controls;
  }, [controls]);
  const summary = t.summary(name, t.statuses[status], quiet ? "" : task);

  if (collapsed) {
    const joined = [...doneSteps, ...(active ? [active] : [])].slice(-2);
    return (
      <button
        type="button"
        {...(props as HTMLAttributes<HTMLButtonElement>)}
        aria-label={t.unfoldCard(summary)}
        aria-expanded={false}
        onClick={() => setCollapsed(false)}
        style={{ "--in-scale": 0.92, "--in-y": "0px" } as CSSProperties}
        className={cn(
          "relative mx-auto flex h-11 animate-[ui-agmc-in_0.3s_var(--ease-grow)_both] items-center rounded-[13px] bg-card pl-[9px] pr-[19px] text-left [box-shadow:0_0_0_1px_rgb(255_255_255/0.08),0_10px_16px_-6px_rgb(0_0_0/0.5)] light:[box-shadow:0_0_0_1px_rgb(239_238_238),0_10px_6px_rgb(0_0_0/0.02),0_5px_5px_rgb(0_0_0/0.03),0_1px_2px_rgb(0_0_0/0.04)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white/60",
          className,
        )}
      >
        <style href="ui-agmc-keyframes" precedence="default">
          {agmcKeyframes}
        </style>
        <span className="flex size-[26px] shrink-0 items-center justify-center rounded-[7px] bg-card text-fg ring-card [&_svg]:size-[14px]">{icon}</span>
        <span className="ml-2 text-[12.5px] font-medium leading-5 text-white">{name}</span>
        <span className="ml-3 flex">
          {joined.map((s, i) => {
            const isActive = s === active;
            const hold = i === joined.length - 1 ? 1.6 : 0.57;
            return (
              <span
                key={s.id}
                style={{ animationDelay: `${0.17 + i * 0.57}s` }}
                className={cn(
                  "relative flex size-6 animate-[ui-agmc-join_0.48s_var(--ease-grow)_backwards] items-center justify-center rounded-[7px] bg-card [box-shadow:inset_0_0_0_1px_rgb(255_255_255/0.08),0_0_0_2px_var(--color-card),0_1px_3px_1px_rgb(0_0_0/0.06)] [&_svg]:size-3",
                  i > 0 && "-ml-1.5",
                  i === joined.length - 1 ? "text-white" : "text-subtle",
                )}
              >
                {s.icon}
                <span aria-hidden className="pointer-events-none absolute bottom-[calc(100%+6px)] left-1/2 z-10 -translate-x-1/2">
                  <span
                    style={{ animationDuration: `${hold}s`, animationDelay: `${0.17 + i * 0.57}s` }}
                    className="block w-max animate-[ui-agmc-peek_1s_var(--ease-grow)_both] rounded-xl bg-card px-2.5 py-[7px] text-left ring-card"
                  >
                    <span className="block text-[12px] leading-[15.5px] text-fg">{isActive ? s.label : s.doneLabel}</span>
                    <span className="block text-[11px] leading-[13.5px] tabular-nums text-subtle">{t.stepPeek(s.tool, t.stepDuration(isActive ? activeElapsed : s.duration))}</span>
                  </span>
                </span>
              </span>
            );
          })}
        </span>
        <span className={cn("ml-3 text-[12px] font-medium leading-[15px] tabular-nums", lit ? shineText : "text-subtle")}>{clockFmt(run)}</span>
      </button>
    );
  }

  return (
    <section
      {...props}
      aria-label={summary}
      className={cn(
        "relative w-[340px] max-w-full animate-[ui-in_0.34s_var(--ease-grow)_both] rounded-[14px] bg-card p-[14px] pb-3 [box-shadow:0_0_0_1px_rgb(255_255_255/0.08),0_10px_16px_-6px_rgb(0_0_0/0.5)] light:[box-shadow:0_0_0_1px_rgb(239_238_238),0_10px_6px_rgb(0_0_0/0.02),0_5px_5px_rgb(0_0_0/0.03),0_1px_2px_rgb(0_0_0/0.04)] [--in-scale:0.92] [--in-y:0px]",
        className,
      )}
    >
      <style href="ui-agmc-keyframes" precedence="default">
        {agmcKeyframes}
      </style>
      <header className="flex h-[30px] items-center gap-2">
        <span className="flex size-[26px] shrink-0 items-center justify-center rounded-[7px] bg-card text-fg ring-card [&_svg]:size-[14px]">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[13px] font-medium leading-4 text-white">{name}</span>
          {subtitle && <span className="block truncate text-[11px] leading-[14px] text-subtle">{subtitle}</span>}
        </span>
        <span
          key={quiet ? status : "live"}
          aria-label={t.costSoFar(cost)}
          className={cn("text-[11px] leading-[14px] tabular-nums", lit ? shineText : "text-subtle", quiet && "animate-[ui-agmc-morph-in_0.38s_var(--ease-grow)_both]")}
        >
          {cost}
        </span>
        <span role="status" className={cn("flex h-[18px] items-center gap-[5px] rounded-[4px] px-1.5 text-[11px] font-medium transition-colors duration-300", chip[status])}>
          <span className={cn("size-1.5 rounded-[2px] bg-current transition-colors duration-300", quiet && "opacity-55", lit && "animate-[ui-pulse_1.4s_ease-in-out_infinite] [--pulse-min:0.37]")} />
          <Morph id={status} y={12.6} className="overflow-hidden">
            {t.statuses[status]}
          </Morph>
        </span>
        <button
          type="button"
          aria-label={collapsed ? t.expand : t.collapse}
          aria-expanded={!collapsed}
          onClick={() => setCollapsed((c) => !c)}
          className="-ml-0.5 -mr-1 flex size-[22px] items-center justify-center rounded-md text-white/28 transition-colors duration-150 hover:bg-white/7 hover:text-white/90"
        >
          {collapsed ? <ChevronsUpDown className="size-3" /> : <ChevronsDownUp className="size-3" />}
        </button>
      </header>

      {!collapsed && (
        <>
          <div aria-live="polite" className="mt-2.5 flex h-9 items-center gap-2 overflow-hidden rounded-[8px] bg-[#161618] light:bg-[#f4f4f5] pl-1.5 pr-2.5">
            <Morph id={`${shown?.id ?? "none"}:${status}`} y={16.8} className="min-w-0 flex-1">
              {shown ? (
                <span className={cn("flex min-w-0 flex-1 items-center gap-[7px]", quiet && "pl-1")}>
                  {!quiet && <span className="flex size-6 shrink-0 items-center justify-center rounded-[6px] bg-card text-white ring-card [&_svg]:size-[14px]">{shown.icon}</span>}
                  <span className={cn("min-w-0 flex-1 truncate text-[12px] leading-[15px]", lit ? shineText : quiet ? "text-white/50 light:text-black/60" : "text-white", !quiet && "font-medium", lit && "font-medium")}>{task}</span>
                </span>
              ) : (
                <span className="pl-1 text-[12px] text-subtle">{task}</span>
              )}
            </Morph>
            {!cancelled && <span
              role="timer"
              aria-label={t.runningFor(Math.floor(run))}
              className="shrink-0 animate-[ui-agmc-in_0.38s_var(--ease-grow)_both] text-[12px] leading-[15px] tabular-nums text-subtle [--in-blur:3px] [--in-scale:0.88] [--in-y:0px]"
            >
              {clockFmt(run)}
            </span>}
          </div>

          {started && (
            <>
              <div
                role="img"
                aria-label={bar.length ? t.stepTimingSummary(bar.map((b) => `${b.label}, ${t.stepDuration(b.seconds)}`)) : t.stepTiming}
                className="mt-3 flex h-1.5 gap-0.5"
              >
                {bar.map((b) => (
                  <span
                    key={b.id}
                    style={{ flexGrow: b.grow, flexBasis: 0, "--grow-radius": "3px" } as CSSProperties}
                    className={cn(
                      "h-full min-w-[3px] animate-[ui-grow-x_0.42s_var(--ease-grow)_backwards] rounded-[3px] transition-[flex-grow,background-color,opacity] [transition-duration:300ms,400ms,200ms] [transition-timing-function:linear,ease,ease]",
                      paused && b.live && "opacity-45",
                      b.live ? "bg-[#5b9aff]/28 light:bg-[#0070d6]/28" : b.cancelled ? "bg-white/40" : "bg-white/9 light:bg-black/8",
                    )}
                  />
                ))}
              </div>
              {listed.length > 0 && (
                <ol className="mt-3 flex flex-col-reverse" aria-label={t.finishedSteps}>
                  {listed.map(({ step: s, duration, text }) => (
                    <li key={s.id} className="animate-[ui-agmc-in_0.46s_var(--ease-grow)_backwards] rounded-[7px] transition-colors hover:bg-[#161618] light:hover:bg-[#f4f4f5] [--in-blur:2px] [--in-y:-6px]">
                      <button
                        type="button"
                        aria-label={t.stepDetails(`${text} ${t.stepDuration(duration)}`)}
                        onClick={() => onStepClick?.(s)}
                        className="flex h-[26px] w-full items-center gap-2 rounded-[7px] px-2 text-left"
                      >
                        <span className="flex size-[18px] shrink-0 items-center justify-center rounded-[5px] bg-card text-subtle ring-card [&_svg]:size-[11px]">{s.icon}</span>
                        <span className="min-w-0 flex-1 truncate text-[12px] leading-[15px] text-fg-soft">{text}</span>{" "}
                        <span className="text-[12px] leading-[15px] tabular-nums text-subtle">{t.stepDuration(duration)}</span>
                      </button>
                    </li>
                  ))}
                </ol>
              )}
            </>
          )}

          <footer className="mt-3 flex h-6 items-center">
            {(controls || leaving) && (
              <span
                inert={!controls}
                aria-hidden={!controls || undefined}
                className={cn(
                  "flex gap-1",
                  controls ? "animate-[ui-agmc-in_0.38s_var(--ease-grow)_both] [--in-blur:3px] [--in-scale:0.88] [--in-y:0px]" : "pointer-events-none animate-[ui-out_0.24s_ease_both] [--out-blur:3px] [--out-scale:0.88] [--out-y:0px]",
                )}
              >
                <button
                  type="button"
                  className={ghostBtn}
                  onClick={() => {
                    setPaused((p) => !p);
                    (paused ? onResume : onPause)?.();
                  }}
                >
                  {paused ? <Play className="fill-current" /> : <Pause strokeWidth={2.5} />}
                  <Morph id={paused ? "resume" : "pause"} y={0} scale={0.88} blur={3} still>
                    {paused ? t.resume : t.pause}
                  </Morph>
                </button>
                <button
                  type="button"
                  className={ghostBtn}
                  onClick={() => {
                    setCancelled(true);
                    onCancel?.();
                  }}
                >
                  <X strokeWidth={2} />
                  {t.cancel}
                </button>
              </span>
            )}
            <span className="ml-auto text-[11px] tabular-nums text-white/50 light:text-black/60">
              {counter}/{cancelled ? counter : steps.length}
            </span>
            <button
              type="button"
              onClick={onOpenLog}
              className="-mr-1 ml-2 flex h-[26px] items-center gap-[5px] rounded-md px-2 text-[12px] font-medium text-subtle transition-colors duration-150 hover:bg-white/7 hover:text-white/90 [&_svg]:size-3 [&_svg]:text-subtle"
            >
              {t.log} <ArrowUpRight strokeWidth={2} />
            </button>
          </footer>
        </>
      )}
    </section>
  );
}
