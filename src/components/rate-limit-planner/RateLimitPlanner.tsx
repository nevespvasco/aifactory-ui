import { useEffect, useId, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface RateLimitRun {
  /** Unique id. */
  id: string;
  /** Run name. */
  name: string;
  /** Small glyph before the name (12px). */
  glyph?: ReactNode;
  /** Accent colour of the bar and of the run's own curve. */
  color: string;
  /** Start time in hours since midnight (15.5 = 15:30). */
  start: number;
  /** Length of the bar in hours. */
  duration: number;
  /** Peak load in thousands of tokens per minute. */
  peak: number;
  /** Hours from start to peak load. */
  rise?: number;
  /** Decay time constant after the peak, in hours. */
  decay?: number;
  /** A run that is already executing: it cannot be moved and shows `runningLabel` instead of a time. */
  running?: boolean;
}

export interface RateLimitMarker {
  /** Time in hours since midnight (may exceed 24 for the next day). */
  time: number;
  /** Label above the chart. */
  label: string;
}

export interface RateLimitAutoPlay {
  /** Run whose start is animated. */
  runId: string;
  /** Target start in hours. */
  to: number;
  /** Duration of the move in ms. */
  duration: number;
  /** Delay before the move starts, in ms. */
  delay?: number;
}

/** Every piece of UI text the planner builds itself. The caption props (`nowLabel`, `runningLabel`, `addLabel`, `spreadLabel`) stay separate. Times arrive formatted as `HH:MM`. */
export interface RateLimitPlannerLabels {
  /** Status badge while the projected peak exceeds the limit. */
  overLimit: (from: string, to: string) => string;
  /** Status badge while the projected peak is at least 80% of the limit; `percent` is the peak. */
  closeToLimit: (percent: number) => string;
  /** Status badge while the projected peak is comfortably below the limit. */
  underLimit: (percent: number) => string;
  /** Chip above the chart's peak. */
  peak: (value: number, time: string) => string;
  /** Accessible name of a run's draggable bar. */
  startTime: (name: string) => string;
  /** Advice when the selected run pushes the day over the limit and a fitting start exists. */
  takesOver: (name: string, overFrom: string, fits: string) => string;
  /** Label of the button that moves the run to the fitting start. */
  moveTo: (time: string) => string;
  /** Accessible name of the list of scheduled runs. */
  scheduledRuns: string;
  /** Footer sentence: where the projected peak lands. `paceDelta` is the planner's `paceDelta` (0 = no pace remark). */
  projection: (percent: number, time: string, paceDelta: number) => string;
}

export interface RateLimitPlannerProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Card heading. */
  title: string;
  /** Line under the heading. */
  subtitle?: string;
  /** Scheduled runs. */
  runs: RateLimitRun[];
  /** Rate limit in thousands of tokens per minute. */
  limit: number;
  /** Secondary guide line (same unit as `limit`). */
  softLimit?: number;
  /** Current time in hours since midnight. */
  now: number;
  /** Label prefix of the now marker. */
  nowLabel?: string;
  /** Extra dotted marker, e.g. a nightly batch. */
  marker?: RateLimitMarker;
  /** First hour on the time axis; the axis spans 24 hours. */
  dayStart?: number;
  /** How far today's usage runs above plan (0.12 = 12%). */
  paceDelta?: number;
  /** Id of the selected run (controlled). */
  selectedId?: string;
  /** Initially selected run when uncontrolled. Defaults to the first run that is not running. */
  defaultSelectedId?: string;
  /** Called when the selected run changes. */
  onSelectedIdChange?: (id: string) => void;
  /** Step for dragging and arrow keys, in minutes. */
  step?: number;
  /** Label of the running state. */
  runningLabel?: string;
  /** Label of the add button. Omit to hide it. */
  addLabel?: string;
  /** Label of the header action. Omit to hide it. */
  spreadLabel?: string;
  /** Icon of the header action. */
  spreadIcon?: ReactNode;
  /** Fires when a run is moved. */
  onRunChange?: (id: string, start: number) => void;
  /** Fires when the add button is pressed. */
  onAddRun?: () => void;
  /** Fires when the header action is pressed (after the built-in rearrangement). */
  onSpreadOut?: () => void;
  /** Animates one run's start after mount (the self-playing demo of the recording). */
  autoPlay?: RateLimitAutoPlay;
  /** Override any UI text. */
  labels?: Partial<RateLimitPlannerLabels>;
}

const defaultLabels: RateLimitPlannerLabels = {
  overLimit: (from, to) => `Over limit · ${from}–${to}`,
  closeToLimit: (pct) => `Close to limit · peak ${pct}%`,
  underLimit: (pct) => `Under limit · peak ${pct}%`,
  peak: (value, time) => `Peak ${value}k · ${time}`,
  scheduledRuns: "Scheduled runs",
  startTime: (name) => name,
  takesOver: (name, from, fits) => `${name} takes the day over the limit at ${from}. It fits at ${fits}.`,
  moveTo: (time) => `Move to ${time}`,
  projection: (pct, time, pace) =>
    `${
      pace
        ? `Today runs ${Math.round(Math.abs(pace) * 100)}% ${pace > 0 ? "above" : "below"} plan – at this pace the peak reaches `
        : "The peak reaches "
    }${pct}% of the limit at ${time}`,
};

const W = 548;
const HOURS = 24;
const PX = W / HOURS;
const BASE = 130.5;
const LIMIT_Y = 29.5;
const LEFT = 196;
const SAMPLES = 480;

const fmtTime = (hours: number) => {
  const total = Math.round((((hours % 24) + 24) % 24) * 60) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
};

function load(run: RateLimitRun, t: number, start = run.start) {
  const rise = run.rise ?? 0.9;
  const decay = run.decay ?? 2.1;
  const dt = t - start;
  if (dt <= 0) return 0;
  if (dt < rise) {
    const p = dt / rise;
    return run.peak * p * p * (3 - 2 * p);
  }
  return run.peak * Math.exp(-(dt - rise) / decay);
}

/** Day planner for token rate limits: drag a run along the day and watch the projected peak against the limit. */
export function RateLimitPlanner({
  title,
  subtitle,
  runs,
  limit,
  softLimit,
  now,
  nowLabel = "Now",
  marker,
  dayStart = 6,
  paceDelta = 0,
  selectedId: selectedIdProp,
  defaultSelectedId,
  onSelectedIdChange,
  step = 5,
  runningLabel = "Running",
  addLabel,
  spreadLabel,
  spreadIcon,
  onRunChange,
  onAddRun,
  onSpreadOut,
  autoPlay,
  labels: labelOverrides,
  className,
  ...rest
}: RateLimitPlannerProps) {
  const t = { ...defaultLabels, ...labelOverrides };
  const uid = useId().replace(/:/g, "");
  const [starts, setStarts] = useState<Record<string, number>>(() => Object.fromEntries(runs.map((r) => [r.id, r.start])));
  const [selectedId, setSelectedId] = useControllableState<string | undefined>({
    value: selectedIdProp,
    defaultValue: defaultSelectedId ?? runs.find((r) => !r.running)?.id ?? runs[0]?.id,
    onChange: (id) => id !== undefined && onSelectedIdChange?.(id),
  });
  const drag = useRef<{ id: string; x: number; start: number } | null>(null);
  const tween = useRef(0);

  useEffect(() => setStarts(Object.fromEntries(runs.map((r) => [r.id, r.start]))), [runs]);

  const snap = (hours: number) => Math.round((hours * 60) / step) * (step / 60);
  const yOf = (value: number) =>
    value <= limit ? BASE - (value / limit) * (BASE - LIMIT_Y) : LIMIT_Y - ((value - limit) / limit) * (BASE - LIMIT_Y) * 0.78;
  const xOf = (hours: number) => (hours - dayStart) * PX;

  const move = (id: string, start: number, notify = true) => {
    const run = runs.find((r) => r.id === id);
    if (!run || run.running) return;
    const next = Math.min(dayStart + HOURS - run.duration, Math.max(dayStart, start));
    setStarts((prev) => ({ ...prev, [id]: next }));
    if (notify) onRunChange?.(id, next);
  };

  const animateTo = (id: string, to: number, duration: number, notify = true) => {
    cancelAnimationFrame(tween.current);
    const from = starts[id] ?? to;
    const t0 = performance.now();
    const tick = (time: number) => {
      const p = Math.min(1, (time - t0) / duration);
      move(id, p === 1 ? to : from + (to - from) * p, notify && p === 1);
      if (p < 1) tween.current = requestAnimationFrame(tick);
    };
    tween.current = requestAnimationFrame(tick);
  };

  useEffect(() => {
    if (!autoPlay) return;
    setSelectedId(autoPlay.runId);
    const timer = window.setTimeout(() => animateTo(autoPlay.runId, autoPlay.to, autoPlay.duration, false), autoPlay.delay ?? 0);
    return () => {
      window.clearTimeout(timer);
      cancelAnimationFrame(tween.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoPlay]);

  const model = useMemo(() => {
    const analyse = (override?: { id: string; start: number }) => {
      const totals: number[] = [];
      let peak = 0;
      let peakAt = dayStart;
      let overFrom = -1;
      let overTo = -1;
      for (let i = 0; i <= SAMPLES; i++) {
        const t = dayStart + (i / SAMPLES) * HOURS;
        let sum = 0;
        for (const run of runs) sum += load(run, t, override?.id === run.id ? override.start : (starts[run.id] ?? run.start));
        totals.push(sum);
        if (sum > peak && t >= now) {
          peak = sum;
          peakAt = t;
        }
        if (sum > limit && t >= now) {
          if (overFrom < 0) overFrom = t;
          overTo = t;
        }
      }
      return { totals, peak, peakAt, overFrom, overTo };
    };
    const current = analyse();
    let fit: number | null = null;
    const selected = runs.find((r) => r.id === selectedId);
    if (current.overFrom >= 0 && selected && !selected.running) {
      const from = starts[selected.id] ?? selected.start;
      for (let delta = step / 60; delta < HOURS && fit === null; delta += step / 60) {
        for (const candidate of [from - delta, from + delta]) {
          if (candidate < now || candidate > dayStart + HOURS - selected.duration) continue;
          if (analyse({ id: selected.id, start: candidate }).peak <= limit) {
            fit = Math.round(candidate * 60) / 60;
            break;
          }
        }
      }
    }
    return { ...current, fit };
  }, [runs, starts, selectedId, limit, now, dayStart, step]);

  const selected = runs.find((r) => r.id === selectedId);
  const selectedStart = selected ? (starts[selected.id] ?? selected.start) : 0;
  const over = model.overFrom >= 0;
  const ratio = model.peak / limit;
  const tone = over ? "danger" : ratio >= 0.8 ? "warning" : "success";
  const timeAt = (i: number) => dayStart + (i / SAMPLES) * HOURS;

  const path = (values: number[], from = 0, to = SAMPLES) => {
    let d = "";
    for (let i = from; i <= to; i++) d += `${i === from ? "M" : "L"}${xOf(timeAt(i)).toFixed(1)} ${yOf(values[i]!).toFixed(1)}`;
    return d;
  };
  const nowIndex = Math.round(((now - dayStart) / HOURS) * SAMPLES);
  const own = selected ? Array.from({ length: SAMPLES + 1 }, (_, i) => load(selected, timeAt(i), selectedStart)) : [];
  const ticks = Array.from({ length: 8 }, (_, i) => dayStart + i * 3);
  const peakX = xOf(model.peakAt);
  const peakY = yOf(model.peak);

  const onBarKey = (event: KeyboardEvent, run: RateLimitRun) => {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    move(run.id, snap((starts[run.id] ?? run.start) + (delta * (event.shiftKey ? 30 : step)) / 60));
  };
  const onPointerDown = (event: PointerEvent<HTMLDivElement>, run: RateLimitRun) => {
    setSelectedId(run.id);
    if (run.running) return;
    cancelAnimationFrame(tween.current);
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id: run.id, x: event.clientX, start: starts[run.id] ?? run.start };
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag.current) return;
    move(drag.current.id, snap(drag.current.start + (event.clientX - drag.current.x) / PX));
  };

  const status = over
    ? t.overLimit(fmtTime(model.overFrom), fmtTime(model.overTo))
    : (ratio >= 0.8 ? t.closeToLimit : t.underLimit)(Math.round(ratio * 100));

  return (
    <section
      {...rest}
      className={cn("@container w-full max-w-[47.5rem] overflow-x-auto rounded-[10px] bg-surface pb-5 pt-[18px] ring-card", className)}
    >
      <header className="flex items-start gap-2 px-4 @max-[46rem]:flex-wrap">
        <div className="min-w-0 flex-1 @max-[46rem]:basis-full">
          <h3 className="text-[15px] font-medium leading-[19px] text-white/90">{title}</h3>
          {subtitle && <p className="mt-1.5 text-[12px] leading-[15px] tabular-nums text-white/46">{subtitle}</p>}
        </div>
        <span
          role="status"
          className={cn(
            "mt-px inline-flex h-[22px] items-center rounded-[7px] px-2 text-[12px] font-medium tabular-nums transition-colors duration-200",
            tone === "danger" && "bg-danger-bg text-[#f08a7d]",
            tone === "warning" && "bg-[#f2a15c]/14 text-[#ffb35c]",
            tone === "success" && "bg-[#7dcf9f]/14 text-[#7dcf9f]",
          )}
        >
          {status}
        </span>
        {spreadLabel && (
          <button
            type="button"
            disabled={model.fit === null}
            onClick={() => {
              if (selected && model.fit !== null) animateTo(selected.id, model.fit, 450);
              onSpreadOut?.();
            }}
            className="-mt-0.5 inline-flex h-7 items-center gap-1.5 rounded-[7px] bg-surface pl-[7.5px] pr-[10.5px] text-[12.5px] font-medium text-white/90 ring-card transition-[box-shadow] duration-[160ms] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_2px_0_rgb(0_0_0/0.4)] disabled:pointer-events-none [&_svg]:size-4 [&_svg]:text-white/46"
          >
            {spreadIcon}
            {spreadLabel}
          </button>
        )}
      </header>

      <div className="relative mt-8 tabular-nums" style={{ marginLeft: LEFT, width: W, height: 131 }}>
        <svg aria-hidden width={W} height={131} className="block overflow-visible">
          <defs>
            <pattern id={`${uid}-hatch`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
              <rect width="5" height="5" fill="rgb(217 101 92 / 0.22)" />
              <line x1="0" y1="0" x2="5" y2="0" stroke="#d9655c" strokeWidth="1.6" opacity="0.75" />
            </pattern>
            <linearGradient id={`${uid}-own`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={selected?.color ?? "#a56cf0"} stopOpacity="0.2" />
              <stop offset="1" stopColor={selected?.color ?? "#a56cf0"} stopOpacity="0" />
            </linearGradient>
            <clipPath id={`${uid}-above`}>
              <rect x="0" y="-100" width={W} height={LIMIT_Y + 100} />
            </clipPath>
          </defs>

          {marker && <line x1={xOf(marker.time)} x2={xOf(marker.time)} y1="-2" y2={BASE} stroke="#55555a" strokeDasharray="1.5 2.5" />}
          {softLimit !== undefined && <line x1="0" x2={W} y1={yOf(softLimit)} y2={yOf(softLimit)} stroke="#4a4a4e" strokeDasharray="1.5 3" />}
          <line x1="0" x2={W} y1={LIMIT_Y} y2={LIMIT_Y} stroke="#b9584f" strokeDasharray="4 4" />

          <path d={`${path(model.totals, nowIndex)}V${BASE}H${xOf(now)}Z`} fill="rgb(255 255 255 / 0.025)" />
          {over && (
            <path
              d={`${path(
                model.totals,
                Math.round(((model.overFrom - dayStart) / HOURS) * SAMPLES),
                Math.round(((model.overTo - dayStart) / HOURS) * SAMPLES),
              )}V${BASE}H${xOf(model.overFrom)}Z`}
              fill={`url(#${uid}-hatch)`}
              className="animate-fade-in"
            />
          )}
          <path d={path(model.totals, 0, nowIndex)} fill="none" stroke="#8f8f94" strokeWidth="1.5" strokeLinejoin="round" />
          <path d={path(model.totals, nowIndex)} fill="none" stroke="#5a5a5f" strokeWidth="1.25" strokeDasharray="4 3" strokeLinejoin="round" />
          {over && (
            <path d={path(model.totals, nowIndex)} fill="none" stroke="#f0766a" strokeWidth="1.5" clipPath={`url(#${uid}-above)`} />
          )}
          {selected && (
            <>
              <path d={`${path(own)}V${BASE}H0Z`} fill={`url(#${uid}-own)`} />
              <path d={path(own)} fill="none" stroke={selected.color} strokeWidth="1.75" strokeLinejoin="round" />
            </>
          )}
          <line x1={xOf(now)} x2={xOf(now)} y1="-2" y2={BASE} stroke="#7d7d82" />
        </svg>

        <span className="absolute top-[-19px] -translate-x-1/2 whitespace-nowrap text-[11px] font-medium leading-[14px] text-white/46" style={{ left: xOf(now) }}>
          {nowLabel} {fmtTime(now)}
        </span>
        {marker && (
          <span className="absolute top-[-19px] -translate-x-full whitespace-nowrap text-[11px] leading-[14px] text-white/46" style={{ left: xOf(marker.time) - 6 }}>
            {marker.label} {fmtTime(marker.time)}
          </span>
        )}
        {softLimit !== undefined && (
          <span className="absolute -translate-x-full whitespace-nowrap text-[11px] leading-[14px] text-white/30" style={{ left: -10, top: yOf(softLimit) - 7 }}>
            {softLimit}k
          </span>
        )}
        <span className="absolute -translate-x-full whitespace-nowrap text-[11px] leading-[14px] text-[#ff8a7a]" style={{ left: -10, top: LIMIT_Y - 7 }}>
          {limit}k
        </span>
        {ticks.map((tick, i) => (
          <span
            key={tick}
            className={cn("absolute top-[138px] whitespace-nowrap text-[11px] leading-[14px] text-white/30", i > 0 && "-translate-x-1/2")}
            style={{ left: xOf(tick) }}
          >
            {fmtTime(tick)}
          </span>
        ))}
        <i
          aria-hidden
          className={cn("absolute size-[7px] rounded-[50%] bg-surface", over ? "[box-shadow:inset_0_0_0_1.5px_#f0766a]" : "[box-shadow:inset_0_0_0_1.5px_rgb(255_255_255/0.2)]")}
          style={{ left: peakX - 3.5, top: peakY - 3.5 }}
        />
        <b
          className={cn(
            "pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-[5px] px-[7px] text-[11.5px] font-medium leading-5 transition-colors duration-300",
            over ? "bg-[#4a2a26] text-[#f5978b]" : "bg-[#303032] text-white/90",
          )}
          style={{ left: Math.min(W - 60, Math.max(60, peakX)), top: peakY - 27 }}
        >
          {t.peak(Math.round(model.peak), fmtTime(model.peakAt))}
        </b>
      </div>

      <div role="group" aria-label={t.scheduledRuns} className="relative mr-4 mt-[27px] pb-[5px]">
        <svg aria-hidden width={W} height={runs.length * 34} className="pointer-events-none absolute top-0" style={{ left: LEFT }}>
          {ticks.slice(1).map((tick) => (
            <line key={tick} x1={xOf(tick)} x2={xOf(tick)} y1="0" y2="100%" stroke="rgb(255 255 255 / 0.06)" />
          ))}
          {marker && <line x1={xOf(marker.time)} x2={xOf(marker.time)} y1="0" y2="100%" stroke="#4a4a4e" strokeDasharray="1.5 2.5" />}
          <line x1={xOf(now)} x2={xOf(now)} y1="0" y2="100%" stroke="#7d7d82" />
        </svg>
        {runs.map((run) => {
          const start = starts[run.id] ?? run.start;
          const isSelected = run.id === selectedId;
          const hatchFrom = Math.max(start, model.overFrom);
          const hatchTo = Math.min(start + run.duration, model.overTo);
          const tint = run.running ? "#ffffff" : run.color;
          return (
            <div
              key={run.id}
              className="relative flex h-[34px] items-center transition-colors duration-200"
              style={isSelected && !run.running ? { background: `color-mix(in srgb, ${run.color} 5%, transparent)` } : undefined}
            >
              <div className="flex w-[184px] shrink-0 items-center pl-[18px]">
                <span className={cn("relative mr-2.5 size-3 shrink-0 [&_svg]:size-3", run.running && "opacity-[0.56]")}>{run.glyph}</span>
                <span className={cn("min-w-0 flex-1 truncate text-[13px]", run.running ? "text-white/46" : "text-white/90")}>{run.name}</span>
                <span
                  className="text-right text-[12px] tabular-nums text-white/46"
                  style={isSelected && !run.running ? { color: run.color } : undefined}
                >
                  {run.running ? runningLabel : fmtTime(start)}
                </span>
              </div>
              <div
                role="slider"
                tabIndex={run.running ? -1 : 0}
                aria-label={t.startTime(run.name)}
                aria-valuemin={dayStart * 60}
                aria-valuemax={(dayStart + HOURS - run.duration) * 60}
                aria-valuenow={Math.round(start * 60)}
                aria-valuetext={fmtTime(start)}
                aria-disabled={run.running || undefined}
                onKeyDown={(event) => onBarKey(event, run)}
                onFocus={() => setSelectedId(run.id)}
                onPointerDown={(event) => onPointerDown(event, run)}
                onPointerMove={onPointerMove}
                onPointerUp={() => (drag.current = null)}
                onPointerCancel={() => (drag.current = null)}
                className={cn(
                  "absolute top-[9px] flex h-4 touch-none select-none items-center justify-end overflow-hidden rounded-[5px] pr-1.5 text-[10.5px] font-medium tabular-nums transition-[box-shadow,background-color] duration-[160ms]",
                  run.running ? "cursor-default" : "cursor-grab active:cursor-grabbing",
                )}
                style={{
                  left: LEFT + xOf(start),
                  width: run.duration * PX,
                  color: run.running ? "rgb(255 255 255 / 0.46)" : `color-mix(in srgb, ${run.color} ${isSelected ? 87 : 72}%, white)`,
                  boxShadow: run.running ? "inset 0 0 0 0.5px rgb(255 255 255 / 0.2)" : `inset 0 0 0 0.5px color-mix(in srgb, ${tint} ${isSelected ? 50 : 30}%, transparent)`,
                  background: `color-mix(in srgb, ${tint} ${run.running ? 4 : isSelected ? 15 : 8}%, transparent)`,
                }}
              >
                {over && hatchTo > hatchFrom && (
                  <svg aria-hidden className="absolute inset-y-0 h-full animate-fade-in" style={{ left: (hatchFrom - start) * PX, width: (hatchTo - hatchFrom) * PX }}>
                    <rect width="100%" height="100%" fill={`url(#${uid}-hatch)`} />
                  </svg>
                )}
                <span className="relative">{Math.round(run.peak)}k</span>
              </div>
            </div>
          );
        })}
        {addLabel && (
          <button
            type="button"
            onClick={onAddRun}
            className="ml-2.5 mt-[5px] flex h-6 items-center gap-1.5 rounded-md px-1.5 text-[12.5px] text-white/46 transition-colors hover:bg-white/7 hover:text-white/90"
          >
            <Plus aria-hidden className="size-3.5 stroke-[1.75]" />
            {addLabel}
          </button>
        )}
      </div>

      <div className="mt-[19px] flex min-h-[15px] items-center gap-3 pl-4 pr-[0.6875rem] text-[12.5px] leading-[15px] text-white/46" aria-live="polite">
        {over && selected && model.fit !== null ? (
          <>
            <p className="min-w-0 flex-1 truncate">
              {t.takesOver(selected.name, fmtTime(model.overFrom), fmtTime(model.fit))}
            </p>
            <button
              type="button"
              onClick={() => animateTo(selected.id, model.fit!, 450)}
              className="inline-flex h-7 animate-pop-in items-center rounded-md bg-[#f0f0f0] px-2.5 text-[0.8125rem] font-medium tabular-nums text-solid-fg transition-[background-color,transform] hover:bg-white active:scale-[0.97]"
            >
              {t.moveTo(fmtTime(model.fit))}
            </button>
          </>
        ) : (
          <p className="min-w-0 flex-1 truncate tabular-nums">
            {t.projection(Math.round(ratio * (1 + paceDelta) * 100), fmtTime(model.peakAt), paceDelta)}
          </p>
        )}
      </div>
    </section>
  );
}
