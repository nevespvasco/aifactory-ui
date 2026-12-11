import { useEffect, useMemo, type HTMLAttributes } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

/** One step of the run: its planned duration, dependencies and (when known) what actually happened. */
export interface PlanStep {
  /** Stable id, referenced by other steps' `after`. */
  id: string;
  /** Step name shown in the left column. */
  label: string;
  /** Planned duration in seconds. */
  planned: number;
  /** Ids of steps that must finish before this one can start. Planned start = latest planned end of these. */
  after?: string[];
  /** Actual start, in seconds since the run began. Leave undefined while the step has not been started. */
  startedAt?: number;
  /** Actual end, in seconds since the run began. Leave undefined while the step is still running. */
  finishedAt?: number;
  /** Spend in dollars per second while the step runs; summed into the header cost. */
  costRate?: number;
}

/** Every piece of UI text, so the chart can be translated. Durations arrive already formatted as `m:ss`. */
export interface PlanVsActualLabels {
  /** Header of the step-name column. */
  step: string;
  /** Header stat before the elapsed time. */
  time: string;
  /** Header stat before the running cost. */
  cost: string;
  /** Status badge when the run is on plan. */
  onPlan: string;
  /** Status badge when the run is ahead of plan, by `seconds`. */
  ahead: (seconds: number) => string;
  /** Status badge when the run is behind plan, by `seconds`. */
  behind: (seconds: number) => string;
  /** Chip at the forecast end; `time` is formatted. */
  eta: (time: string) => string;
  /** Chip at the planned end; `time` is formatted. */
  planAt: (time: string) => string;
  /** Legend entry of the planned bar. */
  plan: string;
  /** Legend entry of the actual bar. */
  actual: string;
  /** Legend entry of the over-plan segment. */
  overPlan: string;
  /** Badge after a step's time; `seconds` is signed (negative = faster than planned). */
  delta: (seconds: number) => string;
  /** Status words used in a row's accessible name. */
  status: Record<"done" | "running" | "pending", string>;
  /** Accessible name of a step row. */
  row: (label: string, status: string, detail: string) => string;
  /** Detail of a pending step. */
  plannedDetail: (planned: string) => string;
  /** Detail of a finished step. */
  tookDetail: (elapsed: string, planned: string) => string;
  /** Detail of a running step. */
  runningDetail: (elapsed: string, planned: string) => string;
}

export interface PlanVsActualProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Card title. */
  title: string;
  /** Muted text after the title (e.g. the task). */
  subtitle?: string;
  /** Steps of the plan, in display order. */
  steps: PlanStep[];
  /** Cost budget in dollars, shown after the running cost. */
  budget?: number;
  /** Elapsed run time in seconds. When set, the chart is controlled and `autoPlay` is ignored. */
  time?: number;
  /** Initial run time in seconds when uncontrolled. Defaults to 0 while auto-playing, else the end of the run. */
  defaultTime?: number;
  /** Called as the run clock moves (about 60 times a second while auto-playing). */
  onTimeChange?: (time: number) => void;
  /** Plays the run clock from 0 until the last recorded step finishes. */
  autoPlay?: boolean;
  /** Simulated seconds per real second while auto-playing. */
  speed?: number;
  /** Seconds covered by the time axis. Defaults to the plan total rounded up to the next tick, plus two ticks. */
  axisMax?: number;
  /** Seconds between axis ticks. */
  tick?: number;
  /** Width of the step-name column in px. */
  labelWidth?: number;
  /** Override any UI text. */
  labels?: Partial<PlanVsActualLabels>;
  /** BCP-47 locale of the default cost formatter (defaults to English). */
  locale?: string;
  /** ISO 4217 currency code of the default cost formatter (defaults to US dollars). */
  currency?: string;
  /** Formats the running cost and the budget; overrides `locale` and `currency`. */
  formatCost?: (amount: number) => string;
}

// api-audit-ignore format the default locale is a single named constant, kept so the cost renders as before
const DEFAULT_LOCALE = "en-US";

/* ---------- helpers ---------- */

const fmt = (s: number) => {
  const v = Math.max(0, Math.floor(s));
  return `${Math.floor(v / 60)}:${String(v % 60).padStart(2, "0")}`;
};
const fmtDelta = (d: number) => {
  const v = Math.floor(d);
  return v < 0 ? `−${-v}s` : `+${v}s`;
};

type Status = "done" | "running" | "pending";

const defaultLabels: PlanVsActualLabels = {
  step: "Step",
  time: "Time",
  cost: "Cost",
  onPlan: "On plan",
  ahead: (n) => `${n}s ahead`,
  behind: (n) => `${n}s behind`,
  eta: (t) => `ETA ${t}`,
  planAt: (t) => `Plan ${t}`,
  plan: "Plan",
  actual: "Actual",
  overPlan: "Over plan",
  delta: (d) => fmtDelta(d),
  status: { done: "done", running: "running", pending: "pending" },
  row: (label, status, detail) => `${label}: ${status}, ${detail}`,
  plannedDetail: (p) => `planned ${p}`,
  tookDetail: (e, p) => `took ${e} of ${p} planned`,
  runningDetail: (e, p) => `running for ${e} of ${p} planned`,
};
interface Computed {
  step: PlanStep;
  status: Status;
  planStart: number;
  planEnd: number;
  fStart: number;
  fEnd: number;
  /** Actual span visible so far. */
  aStart?: number;
  aEnd?: number;
}

function compute(steps: PlanStep[], now: number) {
  const byId = new Map(steps.map((s) => [s.id, s]));
  const plan = new Map<string, [number, number]>();
  const fc = new Map<string, [number, number]>();
  const planOf = (s: PlanStep): [number, number] => {
    const hit = plan.get(s.id);
    if (hit) return hit;
    const start = Math.max(0, ...(s.after ?? []).map((d) => (byId.get(d) ? planOf(byId.get(d)!)[1] : 0)));
    const v: [number, number] = [start, start + s.planned];
    plan.set(s.id, v);
    return v;
  };
  const statusOf = (s: PlanStep): Status =>
    s.startedAt === undefined || s.startedAt > now
      ? "pending"
      : s.finishedAt !== undefined && s.finishedAt <= now
        ? "done"
        : "running";
  const fcOf = (s: PlanStep): [number, number] => {
    const hit = fc.get(s.id);
    if (hit) return hit;
    const st = statusOf(s);
    let v: [number, number];
    if (st === "done") v = [s.startedAt!, s.finishedAt!];
    else if (st === "running") v = [s.startedAt!, Math.max(s.startedAt! + s.planned, now)];
    else {
      const start = Math.max(now, ...(s.after ?? []).map((d) => (byId.get(d) ? fcOf(byId.get(d)!)[1] : 0)));
      v = [start, start + s.planned];
    }
    fc.set(s.id, v);
    return v;
  };
  const rows: Computed[] = steps.map((s) => {
    const status = statusOf(s);
    const [planStart, planEnd] = planOf(s);
    const [fStart, fEnd] = fcOf(s);
    return {
      step: s,
      status,
      planStart,
      planEnd,
      fStart,
      fEnd,
      aStart: status === "pending" ? undefined : s.startedAt,
      aEnd: status === "done" ? s.finishedAt : status === "running" ? now : undefined,
    };
  });
  const planTotal = Math.max(0, ...rows.map((r) => r.planEnd));
  const eta = Math.max(0, ...rows.map((r) => r.fEnd));
  const cost = steps.reduce((sum, s) => {
    if (s.startedAt === undefined || s.startedAt > now) return sum;
    const end = Math.min(now, s.finishedAt ?? now);
    return sum + Math.max(0, end - s.startedAt) * (s.costRate ?? 0);
  }, 0);
  return { rows, planTotal, eta, cost };
}

/* ---------- small pieces ---------- */

const GanttIcon = () => (
  <svg viewBox="0 0 14 10" className="h-[0.625rem] w-[0.875rem] shrink-0" aria-hidden>
    <rect x="0" y="0" width="7" height="2.8" rx="1.4" fill="#54b4ff" />
    <rect x="3.5" y="3.5" width="8" height="2.8" rx="1.4" fill="#54b4ff" opacity="0.65" />
    <rect x="7" y="7" width="6" height="2.8" rx="1.4" fill="#54b4ff" opacity="0.4" />
  </svg>
);

function StatusIcon({ status }: { status: Status }) {
  if (status === "done") return <Check className="size-[0.875rem] text-muted" strokeWidth={2} aria-hidden />;
  if (status === "running")
    return (
      <svg viewBox="0 0 14 14" className="size-[0.8125rem] animate-spin-slow" aria-hidden>
        <circle cx="7" cy="7" r="5.5" fill="none" stroke="#54b4ff" strokeOpacity="0.22" strokeWidth="1.6" />
        <path d="M7 1.5A5.5 5.5 0 0 0 2.24 9.75" fill="none" stroke="#54b4ff" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 14 14" className="size-[0.75rem] text-subtle" aria-hidden>
      <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2 2.3" />
    </svg>
  );
}

const Stat = ({ label, value, total }: { label: string; value: string; total: string }) => (
  <span className="whitespace-nowrap text-[0.75rem] text-muted tabular-nums">
    {label}&nbsp; <span className="text-fg">{value}</span> / {total}
  </span>
);

/* ---------- component ---------- */

/** Gantt-style comparison of a run's planned schedule against what actually happened, with a live clock, forecast ETA and cost. */
export function PlanVsActual({
  title,
  subtitle,
  steps,
  budget,
  time,
  defaultTime,
  onTimeChange,
  autoPlay = true,
  speed = 10,
  axisMax,
  tick = 30,
  labelWidth = 218,
  labels: labelOverrides,
  locale = DEFAULT_LOCALE,
  currency = "USD",
  formatCost = (n: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false }).format(n),
  className,
  ...props
}: PlanVsActualProps) {
  const l = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const runEnd = useMemo(
    () => Math.max(0, ...steps.map((s) => s.finishedAt ?? s.startedAt ?? 0)),
    [steps],
  );
  const controlled = time !== undefined;
  const [now, setClock] = useControllableState({ value: time, defaultValue: defaultTime ?? (autoPlay ? 0 : runEnd), onChange: onTimeChange });

  useEffect(() => {
    if (controlled) return;
    if (!autoPlay) { setClock(defaultTime ?? runEnd); return; }
    setClock(0);
    const t0 = performance.now();
    const id = window.setInterval(() => {
      const t = ((performance.now() - t0) / 1000) * speed;
      setClock(Math.min(t, runEnd));
      if (t >= runEnd) window.clearInterval(id);
    }, 1000 / 60);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlled, autoPlay, speed, runEnd, setClock]);

  const { rows, planTotal, eta, cost } = useMemo(() => compute(steps, now), [steps, now]);
  const max = axisMax ?? (Math.ceil(planTotal / tick) + 2) * tick;
  const x = (t: number) => `${(Math.min(Math.max(t, 0), max) / max) * 100}%`;
  const ticks = Array.from({ length: Math.floor((max - 1) / tick) }, (_, i) => (i + 1) * tick);

  const lead = planTotal - eta; // > 0 ahead, < 0 behind
  const offPlan = Math.abs(lead) >= 1;
  const etaShown = Math.ceil(eta - 1e-6);
  const diff = Math.abs(planTotal - etaShown);
  const badge = !offPlan ? l.onPlan : lead > 0 ? l.ahead(diff) : l.behind(diff);

  const fade = reduce ? { duration: 0 } : { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div
      className={cn(
        "@container relative w-full max-w-[47.3125rem] overflow-y-hidden overflow-x-auto rounded-xl border border-line bg-surface text-fg",
        className,
      )}
      {...props}
    >
      {/* Header */}
      <div className="flex h-[2.875rem] items-center gap-2.5 border-b border-line px-4 @max-[40rem]:h-auto @max-[40rem]:flex-wrap @max-[40rem]:py-2">
        <GanttIcon />
        <h3 className="text-[0.8125rem] font-medium text-fg">{title}</h3>
        {subtitle && <span className="truncate text-[0.8125rem] text-muted">{subtitle}</span>}
        <div className="ml-auto flex items-center gap-[1.625rem] @max-[40rem]:ml-0 @max-[40rem]:w-full @max-[40rem]:flex-wrap @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1">
          <Stat label={l.time} value={fmt(now)} total={fmt(planTotal)} />
          {budget !== undefined && (
            <Stat label={l.cost} value={formatCost(cost)} total={formatCost(budget)} />
          )}
          <span
            role="status"
            className={cn(
              "-ml-[0.8125rem] @max-[40rem]:ml-0 inline-flex h-[1.375rem] min-w-[5.75rem] items-center justify-center rounded-md bg-hover px-2.5 text-[0.8125rem] transition-colors duration-300",
              !offPlan ? "text-fg-soft" : lead > 0 ? "text-success" : "text-warning",
            )}
          >
            {badge}
          </span>
        </div>
      </div>

      <div className="relative @max-[40rem]:min-w-[36rem]">
        {/* Gridlines (behind rows) */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 right-4 bottom-[2.5rem]"
          style={{ left: labelWidth }}
        >
          {ticks.map((t) => (
            <div key={t} className="absolute inset-y-0 w-px bg-white/[0.035]" style={{ left: x(t) }} />
          ))}
        </div>

        {/* Column header */}
        <div className="relative flex h-[1.875rem] items-center border-b border-line">
          <span className="pl-4 text-[0.6875rem] font-medium tracking-[0.06em] text-muted uppercase" style={{ width: labelWidth }}>
            {l.step}
          </span>
          <div className="relative h-full flex-1 mr-4" aria-hidden>
            {ticks.map((t) => (
              <span
                key={t}
                className="absolute top-1/2 -translate-y-1/2 pl-1.5 text-[0.75rem] text-muted tabular-nums"
                style={{ left: x(t) }}
              >
                {fmt(t)}
              </span>
            ))}
          </div>
        </div>

        {/* Rows */}
        <ul className="relative pb-1">
          {rows.map((r) => {
            const s = r.step;
            const over = r.aStart !== undefined ? r.aStart + s.planned : Infinity;
            const aEnd = r.aEnd ?? 0;
            const labelAt = Math.max(r.planEnd, r.fEnd, r.aEnd ?? 0);
            const elapsed = r.aStart !== undefined ? aEnd - r.aStart : 0;
            const delta = elapsed - s.planned;
            const showDelta = r.status === "done" ? Math.abs(delta) >= 1 : r.status === "running" && delta >= 1;
            const desc =
              r.status === "pending"
                ? l.plannedDetail(fmt(s.planned))
                : (r.status === "done" ? l.tookDetail : l.runningDetail)(fmt(elapsed), fmt(s.planned));
            return (
              <li key={s.id} className="relative flex h-8 items-center" aria-label={l.row(s.label, l.status[r.status], desc)}>
                <div className="flex items-center gap-2.5 pl-4" style={{ width: labelWidth }}>
                  <span className="flex size-[0.875rem] items-center justify-center">
                    <StatusIcon status={r.status} />
                  </span>
                  <span className={cn("truncate text-[0.8125rem]", r.status === "pending" ? "text-[#b3b3b7]" : "text-fg")}>
                    {s.label}
                  </span>
                </div>
                <div className="relative mr-4 h-3.5 flex-1" aria-hidden>
                  {/* forecast */}
                  {r.status !== "done" && (
                    <div
                      className="absolute inset-y-0 rounded-[0.25rem] bg-white/[0.04]"
                      style={{ left: x(r.fStart), width: `calc(${x(r.fEnd)} - ${x(r.fStart)})` }}
                    />
                  )}
                  {/* actual */}
                  {r.aStart !== undefined && aEnd > r.aStart && (
                    <div
                      className="absolute inset-y-0 overflow-hidden rounded-[0.25rem] bg-[#352d42]"
                      style={{ left: x(r.aStart), width: `calc(${x(aEnd)} - ${x(r.aStart)})` }}
                    >
                      {r.status === "running" && aEnd <= over && (
                        <div className="absolute inset-y-0 right-0 w-7 max-w-full animate-pulse-soft bg-gradient-to-r from-transparent to-[#5b4875]">
                          <div className="absolute inset-y-0 right-0 w-px bg-[#6d6fa2]" />
                        </div>
                      )}
                      {aEnd > over && (
                        <div
                          className="absolute inset-y-0 right-0 bg-[#563e32]"
                          style={{ width: `${((aEnd - over) / (aEnd - r.aStart)) * 100}%` }}
                        />
                      )}
                    </div>
                  )}
                  {/* plan */}
                  <div
                    className="absolute top-[1.5px] bottom-[1.5px] rounded-[0.1875rem] border border-dashed border-white/30"
                    style={{ left: `calc(${x(r.planStart)} + 1px)`, width: `calc(${x(r.planEnd)} - ${x(r.planStart)} - 2px)` }}
                  />
                  {/* label */}
                  <div
                    className="absolute top-1/2 flex -translate-y-1/2 items-center gap-1.5 pl-[0.4375rem] whitespace-nowrap"
                    style={{ left: x(labelAt) }}
                  >
                    <span className={cn("text-[0.8125rem] tabular-nums", r.status === "pending" ? "text-subtle" : "text-fg")}>
                      {fmt(r.status === "pending" ? s.planned : elapsed)}
                    </span>
                    {showDelta && (
                      <motion.span
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={fade}
                        className={cn(
                          "inline-flex h-[1.0625rem] items-center rounded-[0.25rem] px-1 text-[0.75rem] tabular-nums",
                          delta < 0 ? "bg-success-bg text-success" : "bg-warning-bg text-warning",
                        )}
                      >
                        {l.delta(delta)}
                      </motion.span>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Footer / legend */}
        <div className="flex h-10 items-center gap-3.5 border-t border-line px-4 text-[0.75rem] text-muted">
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-[0.8125rem] rounded-[0.1875rem] border border-dashed border-white/40" /> {l.plan}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-[0.8125rem] rounded-[0.1875rem] bg-[#4a3d5e]" /> {l.actual}
          </span>
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-[0.8125rem] rounded-[0.1875rem] bg-[#563e32]" /> {l.overPlan}
          </span>
        </div>

        {/* Markers (above rows) */}
        <div aria-hidden className="pointer-events-none absolute top-[1.875rem] right-4 bottom-0" style={{ left: labelWidth }}>
          {/* plan total */}
          <div
            className="absolute top-0 bottom-5 w-px bg-[repeating-linear-gradient(to_bottom,rgb(255_255_255/0.25)_0_3px,transparent_3px_6px)]"
            style={{ left: x(planTotal) }}
          />
          <AnimatePresence>
            {offPlan && (
              <motion.div
                key="eta-line"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={fade}
                className={cn("absolute top-0 bottom-5 w-px", lead > 0 ? "bg-success/45" : "bg-warning/45")}
                style={{ left: x(eta) }}
              />
            )}
          </AnimatePresence>
          {/* now */}
          {now < max && (
            <div className="absolute top-0 bottom-[2.5rem] w-px bg-[#54b4ff]/50" style={{ left: x(now) }}>
              <span className="absolute -top-[0.15625rem] -left-[0.15625rem] size-[0.375rem] rounded-full bg-[#54b4ff]" />
            </div>
          )}
          {/* chips */}
          <div className="absolute bottom-[0.625rem] h-5 w-full">
            <AnimatePresence>
              {offPlan && (
                <motion.span
                  key="eta"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={fade}
                  className={cn(
                    "absolute inline-flex h-5 w-max items-center rounded-[0.3125rem] px-1.5 text-[0.75rem] whitespace-nowrap tabular-nums",
                    lead > 0 ? "-translate-x-full bg-success-bg text-success" : "bg-warning-bg text-warning",
                  )}
                  style={{ left: `calc(${x(eta)} ${lead > 0 ? "- 1px" : "+ 2px"})` }}
                >
                  {l.eta(fmt(etaShown))}
                </motion.span>
              )}
            </AnimatePresence>
            <motion.span
              className="absolute inline-flex h-5 w-max items-center rounded-[0.3125rem] bg-hover px-1.5 text-[0.75rem] whitespace-nowrap text-fg-soft tabular-nums"
              style={{ left: x(planTotal) }}
              initial={false}
              animate={{ x: !offPlan ? "-50%" : lead > 0 ? "2px" : "calc(-100% - 1px)" }}
              transition={fade}
            >
              {l.planAt(fmt(planTotal))}
            </motion.span>
          </div>
        </div>
      </div>
    </div>
  );
}
