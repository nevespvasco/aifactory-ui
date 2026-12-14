import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Minus, PencilLine, Plus } from "lucide-react";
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
  /** Accessible name of a run's remove button. */
  removeRun: (name: string) => string;
  /** Accessible name of a run's edit button. */
  editRun: (name: string) => string;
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
  /** Fires when a run's remove button is pressed. The button shows on row hover and focus only when this is set. */
  onRemoveRun?: (id: string) => void;
  /** Fires when a run's edit button is pressed. The button shows on row hover and focus only when this is set. */
  onEditRun?: (id: string) => void;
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
  removeRun: (name) => `Remove ${name}`,
  editRun: (name) => `Edit ${name}`,
};

const rowAction =
  "grid size-5 place-items-center rounded-[5px] bg-black/5 text-white/50 transition-colors duration-[140ms] hover:bg-white/8 hover:text-white/90 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/40";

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
  onRemoveRun,
  onEditRun,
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
      const at = from + (to - from) * p;
      move(id, p === 1 ? to : notify ? at : snap(at), notify && p === 1);
      if (p < 1) tween.current = requestAnimationFrame(tick);
    };
    tween.current = requestAnimationFrame(tick);
  };

  const spreadOut = (duration: number) => {
    const fixed = runs.filter((r) => r.running).map((r) => ({ run: r, start: starts[r.id] ?? r.start }));
    const movable = runs.filter((r) => !r.running).sort((a, b) => (starts[a.id] ?? a.start) - (starts[b.id] ?? b.start));
    if (!movable.length) return;
    const peakOf = (placed: { run: RateLimitRun; start: number }[]) => {
      let peak = 0;
      for (let i = 0; i <= SAMPLES; i++) {
        const t = dayStart + (i / SAMPLES) * HOURS;
        if (t < now) continue;
        let sum = 0;
        for (const p of placed) sum += load(p.run, t, p.start);
        peak = Math.max(peak, sum);
      }
      return peak;
    };
    const first = Math.ceil(now * 4) / 4;
    let target = Math.ceil(Math.max(peakOf(fixed), ...movable.map((r) => r.peak)));
    let result: { run: RateLimitRun; start: number }[] | null = null;
    for (; target <= limit * 2 && !result; target++) {
      const placed = [...fixed];
      for (const run of movable) {
        let found: number | null = null;
        for (let c = first; c <= dayStart + HOURS - run.duration && found === null; c += 0.25)
          if (peakOf([...placed, { run, start: c }]) <= target) found = c;
        if (found === null) break;
        placed.push({ run, start: found });
      }
      if (placed.length === fixed.length + movable.length) result = placed.slice(fixed.length);
    }
    if (!result) return;
    cancelAnimationFrame(tween.current);
    const from = Object.fromEntries(result.map((p) => [p.run.id, starts[p.run.id] ?? p.run.start]));
    const t0 = performance.now();
    const tick = (time: number) => {
      const p = Math.min(1, (time - t0) / duration);
      const e = 1 - (1 - p) ** 5;
      for (const r of result!) move(r.run.id, p === 1 ? r.start : from[r.run.id]! + (r.start - from[r.run.id]!) * e, p === 1 && r.start !== from[r.run.id]);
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

  const chipRef = useRef<HTMLElement>(null);
  const nowRef = useRef<HTMLSpanElement>(null);
  const [nowCovered, setNowCovered] = useState(false);
  useLayoutEffect(() => {
    const a = chipRef.current?.getBoundingClientRect();
    const b = nowRef.current?.getBoundingClientRect();
    if (a && b) setNowCovered(a.left < b.right + 12 && a.right > b.left - 12);
  });

  const projection = t.projection(Math.round(ratio * (1 + paceDelta) * 100), fmtTime(model.peakAt), paceDelta);

  const strip = (x: number, image: string) => `${image} ${LEFT + x - 0.5}px 0 / 1px 100% no-repeat`;
  const lanes = [
    strip(xOf(now), "linear-gradient(#7d7d82,#7d7d82)"),
    ...(marker ? [strip(xOf(marker.time), "repeating-linear-gradient(#4a4a4e 0 1.5px,transparent 1.5px 4px)")] : []),
    ...ticks.slice(1).map((tick) => strip(xOf(tick), "linear-gradient(rgb(255 255 255/0.06),rgb(255 255 255/0.06))")),
  ].join(",");

  const status = over
    ? t.overLimit(fmtTime(model.overFrom), fmtTime(model.overTo))
    : (ratio >= 0.8 ? t.closeToLimit : t.underLimit)(Math.round(ratio * 100));

  return (
    <section
      {...rest}
      className={cn("@container w-full max-w-[47.5rem] overflow-x-auto rounded-[10px] bg-surface pb-[18px] pt-[18px] ring-card", className)}
    >
      <header className="flex items-start gap-2 px-4 @max-[46rem]:flex-wrap">
        <div className="min-w-0 flex-1 @max-[46rem]:basis-full">
          <h3 className="text-[15px] font-medium leading-[19px] text-white/90">{title}</h3>
          {subtitle && <p className="mt-1.5 text-[12px] leading-[15px] tabular-nums text-white/50 light:text-black/60">{subtitle}</p>}
        </div>
        <span
          role="status"
          className={cn(
            "mt-px inline-flex h-[22px] items-center rounded-[7px] px-2 text-[12px] font-medium tabular-nums transition-colors duration-200",
            tone === "danger" && "bg-danger-bg text-[#f08a7d]",
            tone === "warning" && "bg-[#f2a15c]/14 text-[#ffb35c] light:text-[#9a5200]",
            tone === "success" && "bg-[#7dcf9f]/14 text-[#7dcf9f]",
          )}
        >
          {status}
        </span>
        {spreadLabel && (
          <button
            type="button"
            disabled={runs.every((r) => r.running)}
            onClick={() => {
              spreadOut(700);
              onSpreadOut?.();
            }}
            className="-mt-0.5 inline-flex h-7 items-center gap-1.5 rounded-[7px] bg-surface pl-[7.5px] pr-[10.5px] text-[12.5px] font-medium text-white/90 ring-card transition-[box-shadow] duration-[160ms] hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.2),0_1px_2px_0_rgb(0_0_0/0.4)] disabled:pointer-events-none [&_svg]:size-4 [&_svg]:text-white/50"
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

        <span
          ref={nowRef}
          className={cn("absolute top-[-19px] -translate-x-1/2 whitespace-nowrap text-[11px] font-medium leading-[14px] text-white/50 light:text-black/60", nowCovered && "opacity-0")}
          style={{ left: xOf(now) }}
        >
          {nowLabel} {fmtTime(now)}
        </span>
        {marker && (
          <span className="absolute top-[-19px] -translate-x-full whitespace-nowrap text-[11px] leading-[14px] text-white/50 light:text-black/60" style={{ left: xOf(marker.time) - 6 }}>
            {marker.label} {fmtTime(marker.time)}
          </span>
        )}
        {softLimit !== undefined && (
          <span className="absolute -translate-x-full whitespace-nowrap text-[11px] leading-[14px] text-white/50 light:text-black/60" style={{ left: -10, top: yOf(softLimit) - 7 }}>
            {softLimit}k
          </span>
        )}
        <span className="absolute -translate-x-full whitespace-nowrap text-[11px] leading-[14px] text-[#ff8a7a] light:text-[#c4320a]" style={{ left: -10, top: LIMIT_Y - 7 }}>
          {limit}k
        </span>
        {ticks.map((tick, i) => (
          <span
            key={tick}
            className={cn("absolute top-[138px] whitespace-nowrap text-[11px] leading-[14px] text-white/50 light:text-black/60", i > 0 && "-translate-x-1/2")}
            style={{ left: xOf(tick) }}
          >
            {fmtTime(tick)}
          </span>
        ))}
        <i
          aria-hidden
          className={cn("absolute size-[7px] rounded-[50%] bg-surface", over ? "[box-shadow:inset_0_0_0_1.5px_#f0766a]" : "[box-shadow:inset_0_0_0_1.5px_rgb(255_255_255/0.2)] light:[box-shadow:inset_0_0_0_1.5px_rgb(0_0_0/0.13)]")}
          style={{ left: peakX - 3.5, top: peakY - 3.5 }}
        />
        <b
          ref={chipRef}
          className={cn(
            "pointer-events-none absolute -translate-x-1/2 whitespace-nowrap rounded-[5px] px-[7px] text-[11.5px] font-medium leading-5 transition-colors duration-300",
            over ? "bg-[#4a2a26] text-[#f5978b]" : "bg-[#303032] text-white/90 light:bg-[#f0f0f0]",
          )}
          style={{ left: Math.min(W - 60, Math.max(60, peakX)), top: peakY - 27 }}
        >
          {t.peak(Math.round(model.peak), fmtTime(model.peakAt))}
        </b>
      </div>

      <div
        role="group"
        aria-label={t.scheduledRuns}
        className="relative mr-4 mt-[27px] pb-[5px] before:pointer-events-none before:absolute before:top-0 before:left-0 before:h-[var(--lanes-h)] before:w-full before:content-[''] before:[background:var(--lanes)]"
        style={{ "--lanes": lanes, "--lanes-h": `${runs.length * 34}px` } as CSSProperties}
      >
        {runs.map((run) => {
          const start = starts[run.id] ?? run.start;
          const isSelected = run.id === selectedId;
          const hatchFrom = Math.max(start, model.overFrom);
          const hatchTo = Math.min(start + run.duration, model.overTo);
          const tint = run.running ? "#ffffff" : run.color;
          return (
            <div
              key={run.id}
              className="group/row relative flex h-[34px] items-center transition-colors duration-[160ms]"
              style={isSelected && !run.running ? { background: `color-mix(in srgb, ${run.color} 5%, transparent)` } : undefined}
            >
              <div className="flex w-[184px] shrink-0 items-center pl-[18px]">
                <span className={cn("relative mr-2.5 size-3 shrink-0 [&_svg]:size-3", run.running && "opacity-[0.56]")}>{run.glyph}</span>
                <span className={cn("min-w-0 flex-1 truncate text-[13px]", run.running ? "text-white/50 light:text-black/60" : "text-white/90")}>{run.name}</span>
                <span
                  className="text-right text-[12px] tabular-nums text-white/50 light:text-black/60"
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
                  run.running
                    ? "cursor-default bg-white/4 text-white/50 light:text-black/60 [box-shadow:inset_0_0_0_0.5px_rgb(255_255_255/0.2)] light:bg-black/3 light:[box-shadow:inset_0_0_0_0.5px_rgb(0_0_0/0.13)]"
                    : "cursor-grab text-(--bar-fg) active:cursor-grabbing light:text-(--bar-fg-light)",
                )}
                style={
                  {
                    left: LEFT + xOf(start),
                    width: run.duration * PX,
                    ...(!run.running && {
                      "--bar-fg": `color-mix(in srgb, ${run.color} ${isSelected ? 87 : 72}%, white)`,
                      "--bar-fg-light": `color-mix(in srgb, ${run.color} ${isSelected ? 87 : 75}%, black)`,
                      boxShadow: `inset 0 0 0 0.5px color-mix(in srgb, ${tint} ${isSelected ? 50 : 30}%, transparent)`,
                      background: `color-mix(in srgb, ${tint} ${isSelected ? 15 : 8}%, transparent)`,
                    }),
                  } as CSSProperties
                }
              >
                {over && hatchTo > hatchFrom && (
                  <svg aria-hidden className="absolute inset-y-0 h-full animate-fade-in" style={{ left: (hatchFrom - start) * PX, width: (hatchTo - hatchFrom) * PX }}>
                    <rect width="100%" height="100%" fill={`url(#${uid}-hatch)`} />
                  </svg>
                )}
                <span className="relative">{Math.round(run.peak)}k</span>
              </div>
              {(onRemoveRun || onEditRun) && !run.running && (
                <span className="invisible absolute right-0 top-[7px] z-10 flex gap-1 opacity-0 transition-[opacity,visibility] duration-[140ms] group-hover/row:visible group-hover/row:opacity-100 group-focus-within/row:visible group-focus-within/row:opacity-100">
                  {onRemoveRun && (
                    <button type="button" aria-label={t.removeRun(run.name)} onClick={() => onRemoveRun(run.id)} className={rowAction}>
                      <Minus aria-hidden className="size-3" />
                    </button>
                  )}
                  {onEditRun && (
                    <button type="button" aria-label={t.editRun(run.name)} onClick={() => onEditRun(run.id)} className={rowAction}>
                      <PencilLine aria-hidden className="size-3" />
                    </button>
                  )}
                </span>
              )}
            </div>
          );
        })}
        {addLabel && (
          <button
            type="button"
            onClick={onAddRun}
            className="ml-2.5 mt-[5px] flex h-6 items-center gap-1.5 rounded-md px-1.5 text-[12.5px] text-white/50 light:text-black/60 transition-colors hover:bg-white/7 hover:text-white/90"
          >
            <Plus aria-hidden className="size-3.5 stroke-[1.75]" />
            {addLabel}
          </button>
        )}
      </div>

      <div className="mt-[18px] flex min-h-[15px] items-center gap-3 pl-4 pr-[0.6875rem] text-[12.5px] leading-[15px] text-white/50 light:text-black/60" aria-live="polite">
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
          <p className="min-w-0 truncate leading-[18px] tabular-nums">
            {projection.split(/(\d+(?:[.,]\d+)?\s?%)/).map((part, i) => (i % 2 ? <span key={i}>{part}</span> : part))}
          </p>
        )}
      </div>
    </section>
  );
}
