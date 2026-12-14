import { useEffect, useMemo, useState, type HTMLAttributes } from "react";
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
  /** Detail of a pending step; `startsIn` is the forecast wait until it starts. `cost` is empty without a cost rate. */
  plannedDetail: (planned: string, startsIn: string) => string;
  /** Detail of a finished step. `cost` is the step's formatted spend, empty without a cost rate. */
  tookDetail: (elapsed: string, planned: string, cost: string) => string;
  /** Detail of a running step. `cost` is the step's formatted spend so far, empty without a cost rate. */
  runningDetail: (elapsed: string, planned: string, cost: string) => string;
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
  /** Called as the run clock moves (once per simulated second while auto-playing). */
  onTimeChange?: (time: number) => void;
  /** Id of the step whose dependencies are highlighted (controlled). Hovering or focusing a row sets it; `null` clears it. */
  activeStepId?: string | null;
  /** Initial highlighted step when uncontrolled. */
  defaultActiveStepId?: string | null;
  /** Called when the highlighted step changes. */
  onActiveStepChange?: (id: string | null) => void;
  /** Plays the run clock from 0 until the last recorded step finishes. */
  autoPlay?: boolean;
  /** Simulated seconds per real second while auto-playing (the clock moves in whole seconds). */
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
  row: (label, _status, detail) => `${label}: ${detail}`,
  plannedDetail: (_p, startsIn) => `starts in about ${startsIn}`,
  tookDetail: (e, p, cost) => `took ${e}, planned ${p}${cost ? `, ${cost}` : ""}`,
  runningDetail: (e, p, cost) => `running for ${e} of ${p} planned${cost ? `, ${cost}` : ""}`,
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
  <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden>
    <rect x="1" y="3" width="8" height="2.8" rx="1.4" fill="#4fb0fe" />
    <rect x="4.5" y="6.6" width="9" height="2.8" rx="1.4" fill="#4fb0fe" opacity="0.65" />
    <rect x="8" y="10.2" width="6" height="2.8" rx="1.4" fill="#4fb0fe" opacity="0.4" />
  </svg>
);

function StatusIcon({ status }: { status: Status }) {
  if (status === "done") return <Check className="size-3.5 text-subtle" strokeWidth={2} aria-hidden />;
  if (status === "running")
    return (
      <svg viewBox="0 0 14 14" className="size-3.5 animate-[spin_0.9s_linear_infinite]" aria-hidden>
        <circle cx="7" cy="7" r="5.5" fill="none" stroke="#4fb0fe" strokeOpacity="0.22" strokeWidth="1.6" />
        <path d="M7 1.5A5.5 5.5 0 0 0 2.24 9.75" fill="none" stroke="#4fb0fe" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 text-white/28" aria-hidden>
      <circle cx="7" cy="7" r="5.5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeDasharray="2 2.3" />
    </svg>
  );
}

const Stat = ({ label, value, total }: { label: string; value: string; total: string }) => (
  <div className="flex items-baseline gap-1.5 whitespace-nowrap text-xs tabular-nums">
    <dt className="text-subtle">{label}</dt>
    <dd className="m-0">
      <b className="font-medium text-fg">{value}</b>
      <span className="text-subtle"> / {total}</span>
    </dd>
  </div>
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
  activeStepId,
  defaultActiveStepId = null,
  onActiveStepChange,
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
    let t = 0;
    let id = 0;
    const tickMs = 960 / speed;
    const tick = () => {
      t += 1;
      setClock(Math.min(t, runEnd));
      if (t >= runEnd) window.clearInterval(id);
    };
    const first = window.setTimeout(() => {
      tick();
      id = window.setInterval(tick, tickMs);
    }, tickMs * 0.62);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controlled, autoPlay, speed, runEnd, setClock]);

  const [focusId, setFocusId] = useState<string | null>(null);
  const [activeId, setActiveId] = useControllableState<string | null>({ value: activeStepId, defaultValue: defaultActiveStepId, onChange: onActiveStepChange });
  const { rows, planTotal, eta, cost } = useMemo(() => compute(steps, now), [steps, now]);
  const related = useMemo(() => {
    if (activeId === null) return null;
    const ids = new Set<string>([activeId]);
    for (const st of steps) {
      if (st.id === activeId) st.after?.forEach((d) => ids.add(d));
      else if (st.after?.includes(activeId)) ids.add(st.id);
    }
    return ids;
  }, [activeId, steps]);
  const edges = useMemo(() => {
    if (activeId === null) return [];
    const index = new Map(rows.map((r, i) => [r.step.id, i]));
    const out: { key: string; from: number; to: number; end: number; start: number }[] = [];
    rows.forEach((c, ic) => {
      for (const d of c.step.after ?? []) {
        const ip = index.get(d);
        if (ip === undefined || (c.step.id !== activeId && d !== activeId)) continue;
        const p = rows[ip];
        out.push({ key: `${d}>${c.step.id}`, from: ip, to: ic, end: p.status === "done" ? (p.aEnd ?? p.fEnd) : p.fEnd, start: c.status === "pending" ? c.fStart : (c.aStart ?? c.fStart) });
      }
    });
    return out;
  }, [activeId, rows]);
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
        "@container relative w-full max-w-[47.25rem] overflow-y-hidden overflow-x-auto rounded-xl bg-card text-fg ring-card",
        className,
      )}
      {...props}
    >
      <style href="ui-plan-vs-actual" precedence="default">
        {"@keyframes ui-plan-draw{from{opacity:0;clip-path:inset(0 100% 0 0)}to{opacity:1;clip-path:inset(-4px calc(0% - 4px) -4px -4px)}}"}
      </style>
      {/* Header */}
      <div className="flex h-[47px] items-center gap-2 border-b border-line pr-3.5 pl-4 @max-[40rem]:h-auto @max-[40rem]:flex-wrap @max-[40rem]:py-2">
        <GanttIcon />
        <h3 className="text-[13px] font-medium text-white">{title}</h3>
        {subtitle && <span className="truncate text-[13px] text-subtle">{subtitle}</span>}
        <div className="ml-auto flex items-center gap-3.5 @max-[40rem]:ml-0 @max-[40rem]:w-full @max-[40rem]:flex-wrap @max-[40rem]:gap-x-4 @max-[40rem]:gap-y-1">
          <dl className="contents">
            <Stat label={l.time} value={fmt(Math.round(now))} total={fmt(planTotal)} />
            {budget !== undefined && (
              <Stat label={l.cost} value={formatCost(cost)} total={formatCost(budget)} />
            )}
          </dl>
          <span
            role="status"
            className={cn(
              "-ml-0.5 @max-[40rem]:ml-0 inline-flex h-[22px] min-w-[92px] items-center justify-center rounded-[6px] bg-white/7 px-2.5 text-xs font-medium tabular-nums transition-colors duration-300",
              !offPlan ? "text-fg-soft" : lead > 0 ? "text-[#5fc88a]" : "text-[#ffb35c]",
            )}
          >
            {badge}
          </span>
        </div>
      </div>

      <div className="relative @max-[40rem]:min-w-[36rem]" role="list">
        {/* Gridlines (behind rows) */}
        <div
          aria-hidden
          className="pointer-events-none absolute top-0 right-4 bottom-[2.5rem]"
          style={{ left: labelWidth }}
        >
          {ticks.map((t) => (
            <div key={t} className="absolute inset-y-0 w-[0.5px] animate-[ui-fade_0.42s_ease_both] bg-white/5" style={{ left: x(t) }} />
          ))}
        </div>

        {/* Column header */}
        <div className="relative flex h-[1.875rem] items-center border-b border-line">
          <span className="pl-4 text-[10px] font-medium tracking-[0.5px] text-subtle uppercase" style={{ width: labelWidth }}>
            {l.step}
          </span>
          <div className="relative h-full flex-1 mr-4" aria-hidden>
            {ticks.map((t) => (
              <span
                key={t}
                className="absolute top-1/2 -translate-y-1/2 pl-1.5 text-xs text-subtle tabular-nums"
                style={{ left: x(t) }}
              >
                {fmt(t)}
              </span>
            ))}
          </div>
        </div>

        {/* Rows */}
        <div className="relative pb-1">
          {rows.map((r) => {
            const s = r.step;
            const over = r.aStart !== undefined ? r.aStart + s.planned : Infinity;
            const aEnd = r.aEnd ?? 0;
            const labelAt = Math.max(r.planEnd, r.fEnd, r.aEnd ?? 0);
            const elapsed = r.aStart !== undefined ? aEnd - r.aStart : 0;
            const delta = elapsed - s.planned;
            const showDelta = r.status === "done" ? Math.abs(delta) >= 1 : r.status === "running" && delta >= 1;
            const rowCost = s.costRate === undefined ? "" : formatCost(elapsed * s.costRate);
            const desc =
              r.status === "pending"
                ? l.plannedDetail(fmt(s.planned), fmt(Math.ceil(Math.max(0, r.fStart - now) - 1e-6)))
                : (r.status === "done" ? l.tookDetail : l.runningDetail)(fmt(elapsed), fmt(s.planned), rowCost);
            return (
              <li
                key={s.id}
                role="listitem"
                tabIndex={0}
                onPointerEnter={() => setActiveId(s.id)}
                onPointerLeave={() => activeId === s.id && setActiveId(null)}
                onFocus={() => {
                  setFocusId(s.id);
                  setActiveId(s.id);
                }}
                onBlur={() => {
                  setFocusId(null);
                  if (activeId === s.id) setActiveId(null);
                }}
                className={cn(
                  "relative flex h-8 items-center outline-none focus-visible:outline-1 focus-visible:-outline-offset-1 focus-visible:outline-white/40",
                  activeId === s.id && "bg-white/2",
                  related && !related.has(s.id) && "opacity-45",
                )}
                style={{ transition: "opacity 0.2s ease, background-color 0.14s ease" }}
                aria-label={l.row(s.label, l.status[r.status], desc)}
              >
                <div className="flex items-center gap-2 pl-4" style={{ width: labelWidth }}>
                  <span className="flex h-3.5 w-4 items-center justify-center">
                    <span className={cn("flex", r.status !== "done" && "[--pop-from:0.85] animate-[ui-pop_0.24s_cubic-bezier(0.32,0.72,0.24,1)_both]")}>
                      <StatusIcon status={r.status} />
                    </span>
                  </span>
                  <span className={cn("truncate text-[0.8125rem]", r.status === "pending" ? "text-fg-soft" : "text-fg")}>
                    {s.label}
                  </span>
                </div>
                <div className="relative mr-4 h-3.5 flex-1" aria-hidden>
                  {/* forecast */}
                  {r.status !== "done" && (
                    <div
                      className={cn("absolute inset-y-0 animate-[ui-fade_0.32s_ease_both] bg-white/5 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.09)]", r.status === "pending" && "rounded-[4px]")}
                      style={{
                        left: x(r.status === "running" ? now : r.fStart),
                        width: `calc(${x(r.fEnd)} - ${x(r.status === "running" ? now : r.fStart)})`,
                      }}
                    />
                  )}
                  {/* actual */}
                  {r.aStart !== undefined && aEnd > r.aStart && (
                    <div
                      className={cn("absolute inset-y-0 overflow-hidden rounded-[4px] bg-[#b98af0]/16", activeId === s.id ? "[box-shadow:inset_0_0_0_1px_rgb(185_138_240/0.8)]" : "[box-shadow:inset_0_0_0_0.5px_rgb(185_138_240/0.38)]")}
                      style={{ left: x(r.aStart), width: `calc(${x(aEnd)} - ${x(r.aStart)})` }}
                    >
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
                    className="absolute inset-y-0 rounded-[4px] border border-dashed border-white/30"
                    style={{ left: x(r.planStart), width: `calc(${x(r.planEnd)} - ${x(r.planStart)})` }}
                  />
                  {/* label */}
                  {r.status === "pending" ? (
                    <span
                      className={cn("absolute top-1/2 ml-[3px] flex h-[18px] -translate-y-1/2 items-center rounded-[4px] px-1 text-xs whitespace-nowrap text-white/50 light:text-black/60 tabular-nums", activeId === s.id ? "bg-transparent" : "bg-card")}
                      style={{ left: x(labelAt) }}
                    >
                      {fmt(s.planned)}
                    </span>
                  ) : (
                    <div
                      className={cn("absolute top-1/2 ml-[3px] flex h-[18px] -translate-y-1/2 items-center gap-[5px] rounded-[4px] px-1 whitespace-nowrap", activeId === s.id ? "bg-transparent" : "bg-card")}
                      style={{ left: x(labelAt) }}
                    >
                      <span className="text-xs text-fg tabular-nums">{fmt(elapsed)}</span>
                      {showDelta && (
                        <span
                          className={cn(
                            "inline-flex h-4 [--pop-from:0.85] animate-[ui-pop_0.22s_cubic-bezier(0.32,0.72,0.24,1)_both] items-center rounded-[4px] px-1 text-xs font-medium tabular-nums",
                            delta < 0 ? "bg-[#7dcf9f]/14 text-[#5fc88a]" : "bg-[#ffb35c]/14 text-[#ffb35c]",
                          )}
                        >
                          {l.delta(delta)}
                        </span>
                      )}
                      {focusId === s.id && rowCost && (
                        <span className="inline-flex h-4 [--pop-from:0.85] animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] items-center px-1 text-xs text-fg-soft tabular-nums">{rowCost}</span>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-4" style={{ left: labelWidth }}>
            {edges.map((e) => (
              <span
                key={e.key}
                className="absolute animate-[ui-plan-draw_0.26s_cubic-bezier(0.32,0.72,0.24,1)_both] before:absolute before:inset-0 before:rounded-bl-[6px] before:border-b before:border-l before:border-white/70 before:content-[''] after:absolute after:-top-[2.5px] after:-left-[2.5px] after:size-[5px] after:rounded-[1px] after:border after:border-white/80 after:bg-card after:content-['']"
                style={{
                  left: `min(${x(e.end)}, calc(${x(e.start)} - 12.5px))`,
                  right: `calc(100% - ${x(e.start)})`,
                  top: e.from * 32 + 23,
                  height: (e.to - e.from) * 32 - 7,
                }}
              >
                <span className="absolute -right-[2.5px] -bottom-[2.5px] size-[5px] before:absolute before:inset-0 before:rounded-[1px] before:border before:border-white/80 before:bg-card before:content-['']" />
              </span>
            ))}
          </div>
        </div>

        {/* Footer / legend */}
        <div className="flex h-10 items-center gap-3.5 border-t border-white/8 px-4 text-xs text-subtle">
          <span className="flex items-center gap-[7px]">
            <span className="h-2 w-[0.8125rem] rounded-[0.1875rem] border border-dashed border-white/40" /> {l.plan}
          </span>
          <span className="flex items-center gap-[7px]">
            <span className="h-2 w-[0.8125rem] rounded-[0.1875rem] bg-[#4a3d5e]" /> {l.actual}
          </span>
          <span className="flex items-center gap-[7px]">
            <span className="h-2 w-[0.8125rem] rounded-[0.1875rem] bg-[#563e32]" /> {l.overPlan}
          </span>
        </div>

        {/* Markers (above rows) */}
        <div aria-hidden className="pointer-events-none absolute top-[1.875rem] right-4 bottom-0" style={{ left: labelWidth }}>
          {offPlan && (
            <div
              className={cn("absolute top-0 h-[229px] animate-[ui-fade_0.3s_ease_both]", lead > 0 ? "bg-[#7dcf9f]/6" : "bg-[#ffb35c]/6")}
              style={{ left: x(Math.min(eta, planTotal)), width: `calc(${x(Math.max(eta, planTotal))} - ${x(Math.min(eta, planTotal))})` }}
            />
          )}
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
            <div className="absolute top-0 bottom-[2.5rem] w-px bg-[#4fb0fe]/55" style={{ left: x(now) }}>
              
            </div>
          )}
          {/* chips */}
          <div className="absolute bottom-3 h-5 w-full">
            <AnimatePresence>
              {offPlan && (
                <motion.span
                  key="eta"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={fade}
                  className={cn(
                    "absolute inline-flex h-5 w-max items-center rounded-[5px] px-1.5 text-xs font-medium whitespace-nowrap tabular-nums",
                    lead > 0 ? "-translate-x-full bg-[#7dcf9f]/14 text-[#5fc88a]" : "bg-[#ffb35c]/14 text-[#ffb35c]",
                  )}
                  style={{ left: `calc(${x(eta)} ${lead > 0 ? "+ 2.3px" : "+ 2px"})` }}
                >
                  {l.eta(fmt(etaShown))}
                </motion.span>
              )}
            </AnimatePresence>
            <motion.span
              className="absolute inline-flex h-5 w-max items-center rounded-[5px] bg-white/7 px-1.5 text-xs font-medium whitespace-nowrap text-fg-soft tabular-nums"
              style={{ left: x(planTotal) }}
              initial={false}
              animate={{ x: !offPlan ? "-50%" : lead > 0 ? "0px" : "calc(-100% - 1px)" }}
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
