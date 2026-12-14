import { useEffect, useId, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { cn } from "@/lib/cn";

export interface MeteringChartStat {
  /** Caption, e.g. "Total events". */
  label: string;
  /** Pre-formatted value. */
  value: string;
}

export interface MeteringChartTick {
  /** Index of the bar the label sits under. */
  index: number;
  /** Label text. */
  label: string;
}

/** One line of a bar's breakdown in its tooltip. */
export interface MeteringChartShare {
  /** Source name. */
  label: string;
  /** Mark shown before the name. Omit for a neutral dot. */
  icon?: ReactNode;
  /** Share of the bar's value, 0 to 100. */
  share: number;
}

/** Every piece of UI text the chart builds itself (the badge, period and total captions have their own props). */
export interface MeteringChartLabels {
  /** Accessible name of the chart: how to read the values. */
  chart: (title: string, periods: number) => string;
}

export interface MeteringChartProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Meter name. */
  title: string;
  /** Badge next to the title while `live`. */
  liveLabel?: string;
  /** Period caption on the right. */
  range?: string;
  /** Caption of the running total. */
  volumeLabel?: string;
  /** Running total at mount. Grows with the live bar. */
  volume: number;
  /** Formats the running total. Defaults to a whole amount in `currency`, formatted with `locale`. */
  formatVolume?: (value: number) => string;
  /** BCP-47 locale of the default formatters (defaults to English). */
  locale?: string;
  /** ISO 4217 currency code of the default total (defaults to US dollars). */
  currency?: string;
  /** Formats a bar's value in its tooltip. Defaults to a whole number in `locale`. */
  formatValue?: (value: number) => string;
  /** Override any UI text. */
  labels?: Partial<MeteringChartLabels>;
  /** Additional static stats after the total. */
  stats?: MeteringChartStat[];
  /** One value per bar. The last bar is the current, still-filling period. */
  data: number[];
  /** Date caption of each bar, shown in its tooltip. */
  dates?: string[];
  /** Breakdown shown in a bar's tooltip. Return nothing to show the value alone. */
  breakdown?: (index: number, value: number) => MeteringChartShare[] | undefined;
  /** Index of the bar whose tooltip is open (controlled). `null` closes it. */
  activeIndex?: number | null;
  /** Initial open tooltip when uncontrolled. */
  defaultActiveIndex?: number | null;
  /** Called when the pointer or the arrow keys move to another bar, or leave the chart (`null`). */
  onActiveIndexChange?: (index: number | null) => void;
  /** Upper bound of the y axis. */
  max: number;
  /** Y axis ticks, lowest first. */
  yTicks: { value: number; label: string }[];
  /** X axis labels. */
  xTicks?: MeteringChartTick[];
  /** Stream usage into the last bar and the total. */
  live?: boolean;
  /** Ms between live updates. */
  tickMs?: number;
  /** Range of units added to the last bar per update. */
  liveStep?: [number, number];
  /** Exact units added by each update, in turn (repeats). Overrides `liveStep`. */
  liveSteps?: number[];
  /** Amount added to `volume` per unit. */
  unitPrice?: number;
  /** Called with the new value of the live bar on every update. */
  onTick?: (value: number) => void;
}

// api-audit-ignore format the default locale is a single named constant, kept so the chart renders as before
const DEFAULT_LOCALE = "en-US";

const defaultLabels: MeteringChartLabels = { chart: (title) => `${title} per day – use the arrow keys to read the values` };

const PLOT_H = 168;
const TIP_W = 212;
const TIP_GAP = 14;
const TRACK_W = 36;
const COUNT_MS = 875;
const COUNT_STEP_MS = 48;
const LIVE_RGB = "94 92 255";

/** cubic-bezier(0.22, 1, 0.36, 1), the count-up curve of the running total. */
function easeOutQuint(x: number) {
  const sx = (t: number) => ((1 - 3 * 0.36 + 3 * 0.22) * t + (3 * 0.36 - 6 * 0.22)) * t * t + 3 * 0.22 * t;
  const sy = (t: number) => ((1 - 3 + 3) * t + (3 - 6)) * t * t + 3 * t;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 24; i++) {
    const m = (lo + hi) / 2;
    if (sx(m) < x) lo = m;
    else hi = m;
  }
  return sy((lo + hi) / 2);
}

const STOPS: [number, [number, number, number]][] = [
  [0, [108, 190, 214]],
  [0.2, [140, 166, 216]],
  [0.45, [181, 154, 216]],
  [0.7, [194, 166, 214]],
  [1, [172, 178, 216]],
];
/** Lighter tints of the same ramp, for the share bars in the tooltip. */
const TINTS: [number, [number, number, number]][] = [
  [0, [185, 218, 250]],
  [3 / 19, [196.7, 210.8, 245.5]],
  [6 / 19, [209.2, 204.4, 243.4]],
  [7 / 19, [212.8, 203.4, 242.8]],
  [10 / 19, [220, 207, 241]],
  [13 / 19, [230.8, 221.4, 236.5]],
  [14 / 19, [229.6, 222.4, 236.6]],
  [17 / 19, [219, 219.5, 239.4]],
  [1, [213, 216.5, 241.8]],
];
function ramp(stops: [number, [number, number, number]][], t: number) {
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i];
    const [t0, c0] = stops[i - 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return c0.map((c, j) => Math.round(c + (c1[j] - c) * k)).join(" ");
    }
  }
  return stops[stops.length - 1][1].join(" ");
}
const barColor = (t: number) => ramp(STOPS, t);

/** Usage-metering bar chart whose last bar and running total fill up in real time. */
export function MeteringChart({
  title,
  liveLabel = "Real-time",
  range,
  volumeLabel = "Total volume",
  volume,
  locale = DEFAULT_LOCALE,
  currency = "USD",
  formatVolume = (v: number) =>
    new Intl.NumberFormat(locale, { style: "currency", currency, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(Math.round(v)),
  formatValue = (v: number) => Math.round(v).toLocaleString(locale),
  labels: labelOverrides,
  stats = [],
  data,
  dates,
  breakdown,
  activeIndex: activeProp,
  defaultActiveIndex = null,
  onActiveIndexChange,
  max,
  yTicks,
  xTicks = [],
  live = true,
  tickMs = 900,
  liveStep = [50, 110],
  liveSteps,
  unitPrice = 0.7,
  onTick,
  className,
  ...rest
}: MeteringChartProps) {
  const l = { ...defaultLabels, ...labelOverrides };
  const titleId = useId();
  const [added, setAdded] = useState(0);
  const [activeState, setActiveState] = useState<number | null>(defaultActiveIndex);
  const controlled = activeProp !== undefined;
  const active = controlled ? activeProp : activeState;
  const [pos, setPos] = useState({ x: 0, y: PLOT_H / 2 });
  const [shown, setShown] = useState<number | null>(active);
  const plotRef = useRef<HTMLDivElement>(null);
  const last = data.length - 1;
  const stepsRef = useRef({ liveStep, liveSteps, max, last, base: data[last] });
  stepsRef.current = { liveStep, liveSteps, max, last, base: data[last] };

  const setActive = (i: number | null) => {
    if (!controlled) setActiveState(i);
    onActiveIndexChange?.(i);
  };
  if (active !== null && active !== shown) setShown(active);

  useEffect(() => {
    if (!live) return;
    let goal = 0;
    let cur = 0;
    let n = 0;
    let step: ReturnType<typeof setTimeout> | undefined;
    const tick = () => {
      const s = stepsRef.current;
      const room = s.max * 0.98 - (s.base + goal);
      if (room <= 0) return;
      const raw = s.liveSteps?.length ? s.liveSteps[n % s.liveSteps.length] : s.liveStep[0] + Math.random() * (s.liveStep[1] - s.liveStep[0]);
      n++;
      const d = Math.min(room, raw);
      const from = cur;
      goal += d;
      const to = goal;
      let j = 0;
      clearTimeout(step);
      const advance = () => {
        const k = Math.min(1, ((j + 1) * COUNT_STEP_MS) / COUNT_MS);
        j++;
        cur = from + (to - from) * easeOutQuint(k);
        const next = cur;
        flushSync(() => setAdded(next));
        if (k < 1) step = setTimeout(advance, COUNT_STEP_MS);
      };
      advance();
    };
    const first = setTimeout(tick, 0);
    const every = setInterval(tick, tickMs);
    return () => {
      clearTimeout(first);
      clearInterval(every);
      clearTimeout(step);
    };
  }, [live, tickMs]);

  useEffect(() => {
    if (added) onTick?.(data[last] + added);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [added]);

  const values = data.map((v, i) => (i === last ? v + added : v));
  const slot = (i: number) => (i + 0.5) / data.length;

  const place = (x: number, y: number) => {
    const w = plotRef.current?.clientWidth ?? 0;
    setPos({ x: x + TIP_GAP + TIP_W > w ? x - TIP_GAP - TIP_W : x + TIP_GAP, y });
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - r.left;
    const i = Math.min(last, Math.max(0, Math.floor((x / r.width) * data.length)));
    place(x, Math.min(PLOT_H - 68, Math.max(68, e.clientY - r.top)));
    if (i !== active) setActive(i);
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (e.key === "Escape") return setActive(null);
    if (!dir) return;
    e.preventDefault();
    const i = active === null ? (dir > 0 ? 0 : last) : Math.min(last, Math.max(0, active + dir));
    const w = plotRef.current?.clientWidth ?? 0;
    place(slot(i) * w, PLOT_H / 2);
    setActive(i);
  };

  const tipIndex = shown ?? 0;
  const rgbOf = (i: number) => (i === last ? LIVE_RGB : barColor(i / Math.max(1, last - 1)));
  const tintOf = (i: number) => (i === last ? LIVE_RGB : ramp(TINTS, i / Math.max(1, last - 1)));
  const rows = breakdown?.(tipIndex, values[tipIndex]);
  const open = active !== null;

  return (
    <section
      {...rest}
      aria-labelledby={rest["aria-labelledby"] ?? (rest["aria-label"] ? undefined : titleId)}
      className={cn("@container w-[32.5rem] max-w-full rounded-[10px] bg-surface tabular-nums px-4 pb-3 pt-[14px] ring-card", className)}
    >
      <header className="flex items-start @max-[30rem]:flex-wrap">
        <h3 id={titleId} className="h-6 text-[0.9375rem] font-medium leading-6 text-white">{title}</h3>
        {live && (
          <span className="ml-2.5 mt-0.5 flex h-5 items-center gap-[5.5px] rounded-[5px] bg-[#ee3e9e]/[0.18] pl-[5px] pr-1.5 text-xs text-[#f472b6] light:bg-[#ee3e9e]/10 light:text-[#e0338f]">
            <svg aria-hidden viewBox="-0.75 -0.75 13.5 13.5" className="size-[13.5px]">
              <g className="origin-center animate-[spin_0.9s_linear_infinite] [transform-box:fill-box]">
                <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="1.25" />
                <path d="M6 1.5A4.5 4.5 0 0 1 10.5 6" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" />
              </g>
            </svg>
            {liveLabel}
          </span>
        )}
        {range && <span className="ml-auto mt-0.5 text-xs leading-5 text-muted">{range}</span>}
      </header>

      <div className="mt-1.5 flex h-6 items-baseline gap-5 text-[0.8125rem] leading-6 text-fg @max-[30rem]:h-auto @max-[30rem]:flex-wrap @max-[30rem]:gap-x-4">
        <div className="relative flex gap-1.5">
          <span className="absolute size-px overflow-hidden whitespace-nowrap">{formatVolume(volume + added * unitPrice)}</span>
          <span className="text-fg-soft">{volumeLabel}</span>
          <b aria-hidden className="text-[0.9375rem] font-medium">
            {formatVolume(volume + added * unitPrice)}
          </b>
        </div>
        {stats.map((s) => (
          <div key={s.label} className="relative flex gap-1.5">
            <span className="absolute size-px overflow-hidden whitespace-nowrap">{s.value}</span>
            <span className="text-fg-soft">{s.label}</span>
            <b aria-hidden className="text-[0.9375rem] font-medium">
              {s.value}
            </b>
          </div>
        ))}
      </div>

      <div className="relative ml-9 mt-6" style={{ height: PLOT_H }}>
        {yTicks.map((t) => {
          const y = PLOT_H - (t.value / max) * PLOT_H;
          return (
            <span key={t.value}>
              <span className="absolute inset-x-0 border-t border-dashed border-white/14" style={{ top: y }} />
              <span className="absolute right-full mr-3 w-6 text-right text-[0.6875rem] leading-4 text-muted" style={{ top: y - 8 }}>
                {t.label}
              </span>
            </span>
          );
        })}
        <div
          ref={plotRef}
          role="group"
          tabIndex={0}
          aria-label={l.chart(title, data.length)}
          className="absolute inset-0 flex outline-none"
          onPointerMove={onMove}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onBlur={() => setActive(null)}
        >
          {values.map((v, i) => {
            const isLive = i === last;
            const rgb = rgbOf(i);
            return (
              <div key={i} className="flex flex-1 items-end justify-center">
                <span
                  className={cn(
                    "block w-[11px] origin-bottom rounded-[3.5px] animate-[ui-grow-y_0.9s_var(--ease-out-quint)_both] motion-reduce:animate-none @max-[30rem]:w-[70%]",
                    isLive ? "[transition:height_0.6s_var(--ease-out-quint),opacity_0.18s_ease]" : "[transition:height_0.18s_ease,opacity_0.18s_ease]",
                    open && active !== i && "opacity-30",
                  )}
                  style={{
                    height: Math.max(2, (Math.min(v, max) / max) * PLOT_H),
                    animationDelay: `${i * 0.028}s`,
                    background: isLive
                      ? `linear-gradient(180deg,rgb(${rgb}),rgb(${rgb}) 0%,rgb(${rgb} / 0.7))`
                      : `linear-gradient(180deg,rgb(${rgb}) 0%,rgb(${rgb} / 0.72) 45%,rgb(${rgb} / 0.3) 100%)`,
                  }}
                />
              </div>
            );
          })}
          <div
            role="status"
            aria-live="polite"
            className={cn(
              "pointer-events-none absolute z-10 w-[212px] rounded-[8px] bg-[#ededed] px-2.5 pb-2 pt-[7px] text-[0.6875rem] leading-4 text-[#111]",
              "[transition:left_0.14s_var(--ease-out-quint),top_0.14s_var(--ease-out-quint),opacity_0.14s_ease,transform_0.18s_var(--ease-out-quint)]",
              open ? "opacity-100 [transform:none]" : "opacity-0 [transform:translateY(3px)]",
            )}
            style={{ left: pos.x, top: pos.y - 68 }}
          >
            {open && (
              <>
                <div className="flex gap-1.5">
                  <b className="font-medium">{formatValue(values[tipIndex])}</b>
                  {dates?.[tipIndex] && <span className="text-[#5c5c5c]">{dates[tipIndex]}</span>}
                </div>
                {rows && rows.length > 0 && (
                  <div className="mt-1.5 flex flex-col gap-[3px] border-t border-[#d5d5d5] pt-1.5">
                    {rows.map((r) => (
                      <div key={r.label} className="flex items-center gap-2">
                        <span className="flex h-4 w-3.5 items-center justify-center [&>svg]:size-3">
                          {r.icon ?? <i className="size-[5px] rounded-[50%] bg-[#959595]" />}
                        </span>
                        <span className="w-[88px] text-[#4f4f4f]">{r.label}</span>
                        <span className="h-1 rounded-[2px] bg-[#d5d5d5]" style={{ width: TRACK_W }}>
                          <span
                            className="block h-1 rounded-[2px] transition-[width] duration-[0.3s] ease-out-quint"
                            style={{ width: (r.share / 100) * TRACK_W, background: `rgb(${tintOf(tipIndex)})` }}
                          />
                        </span>
                        <span className="w-[30px] text-right font-medium">{Math.round(r.share)}%</span>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        </div>
        {xTicks.map((t) => (
          <span
            key={t.index}
            className="absolute top-[calc(100%+10px)] -translate-x-1/2 whitespace-nowrap text-[0.6875rem] leading-4 text-muted"
            style={{ left: `${slot(t.index) * 100}%` } as CSSProperties}
          >
            {t.label}
          </span>
        ))}
      </div>
      <div className="h-[26px]" aria-hidden />
    </section>
  );
}
