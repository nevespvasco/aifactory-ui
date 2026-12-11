import { useEffect, useState, type CSSProperties, type HTMLAttributes } from "react";
import { motion, useReducedMotion } from "motion/react";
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

/** Every piece of UI text the chart builds itself (the badge, period and total captions have their own props). */
export interface MeteringChartLabels {
  /** Accessible name of the chart image. */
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
  /** Formats a bar's value in its hover tooltip. Defaults to a whole number in `locale`. */
  formatValue?: (value: number) => string;
  /** Override any UI text. */
  labels?: Partial<MeteringChartLabels>;
  /** Additional static stats after the total. */
  stats?: MeteringChartStat[];
  /** One value per bar. The last bar is the current, still-filling period. */
  data: number[];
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
  /** Amount added to `volume` per unit. */
  unitPrice?: number;
  /** Called with the new value of the live bar on every update. */
  onTick?: (value: number) => void;
}

// api-audit-ignore format the default locale is a single named constant, kept so the chart renders as before
const DEFAULT_LOCALE = "en-US";

const defaultLabels: MeteringChartLabels = { chart: (title, n) => `${title}: ${n} periods` };

const PLOT_H = 168;
const PITCH = 21.5;
const BAR_W = 11;

const STOPS: [number, [number, number, number]][] = [
  [0, [108, 190, 214]],
  [0.2, [140, 166, 216]],
  [0.45, [181, 154, 216]],
  [0.7, [194, 166, 214]],
  [1, [172, 178, 216]],
];
function barColor(t: number) {
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    const [t0, c0] = STOPS[i - 1];
    if (t <= t1) {
      const k = (t - t0) / (t1 - t0);
      return c0.map((c, j) => Math.round(c + (c1[j] - c) * k)).join(" ");
    }
  }
  return STOPS[STOPS.length - 1][1].join(" ");
}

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
  max,
  yTicks,
  xTicks = [],
  live = true,
  tickMs = 300,
  liveStep = [50, 110],
  unitPrice = 0.7,
  onTick,
  className,
  ...rest
}: MeteringChartProps) {
  const l = { ...defaultLabels, ...labelOverrides };
  const reduce = useReducedMotion();
  const [added, setAdded] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const last = data.length - 1;

  useEffect(() => {
    if (!live) return;
    const id = setInterval(() => {
      setAdded((a) => {
        const room = max * 0.98 - (data[last] + a);
        if (room <= 0) return a;
        return a + Math.min(room, liveStep[0] + Math.random() * (liveStep[1] - liveStep[0]));
      });
    }, tickMs);
    return () => clearInterval(id);
  }, [live, tickMs, liveStep, max, data, last]);

  useEffect(() => {
    if (added) onTick?.(data[last] + added);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [added]);

  const values = data.map((v, i) => (i === last ? v + added : v));
  const plotW = (data.length - 1) * PITCH + BAR_W;

  return (
    <section {...rest} className={cn("@container w-[32.5rem] max-w-full rounded-xl border border-line bg-surface p-4 shadow-card", className)} aria-label={title}>
      <header className="flex h-[1.3125rem] items-center @max-[30rem]:h-auto @max-[30rem]:flex-wrap @max-[30rem]:gap-y-1">
        <h3 className="text-[0.9375rem] font-medium text-fg">{title}</h3>
        {live && (
          <span className="ml-[0.625rem] flex h-5 items-center gap-[0.375rem] rounded-[0.3125rem] bg-[#3a2031] px-[0.4375rem] text-[0.78125rem] font-medium text-[#e668a4]">
            <svg aria-hidden viewBox="0 0 12 12" className="size-3 animate-spin-slow">
              <circle cx="6" cy="6" r="4.25" fill="none" stroke="currentColor" strokeOpacity=".3" strokeWidth="1.5" />
              <path d="M6 1.75A4.25 4.25 0 0 1 10.25 6" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            {liveLabel}
          </span>
        )}
        {range && <span className="ml-auto text-[0.78125rem] text-subtle">{range}</span>}
      </header>

      <dl className="mt-[0.625rem] flex h-[1.3125rem] items-baseline gap-5 text-[0.8125rem] @max-[30rem]:h-auto @max-[30rem]:flex-wrap @max-[30rem]:gap-x-4 @max-[30rem]:gap-y-1">
        <div className="flex items-baseline gap-[0.4375rem]">
          <dt className="text-muted">{volumeLabel}</dt>
          <dd className="text-[0.9375rem] font-medium tabular-nums text-fg" aria-live="off">
            {formatVolume(volume + added * unitPrice)}
          </dd>
        </div>
        {stats.map((s) => (
          <div key={s.label} className="flex items-baseline gap-[0.4375rem]">
            <dt className="text-muted">{s.label}</dt>
            <dd className="text-[0.9375rem] font-medium text-fg">{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="relative mt-[1.5625rem]" style={{ height: PLOT_H + 22 }} role="img" aria-label={l.chart(title, data.length)}>
        {yTicks.map((t) => {
          const y = PLOT_H - (t.value / max) * PLOT_H;
          return (
            <div key={t.value} className="absolute inset-x-0 flex items-center" style={{ top: y - 8, height: 16 }}>
              <span className="w-[1.375rem] text-right text-xs tabular-nums text-subtle">{t.label}</span>
              <span className="ml-[0.90625rem] h-px flex-1 border-t border-dashed border-line" />
            </div>
          );
        })}
        <div className="absolute bottom-[1.375rem] left-[2.5625rem] top-0 @max-[30rem]:right-0 @max-[30rem]:w-auto!" style={{ width: plotW, "--n": data.length } as CSSProperties} onMouseLeave={() => setHover(null)}>
          {values.map((v, i) => {
            const isLive = i === last;
            const rgb = barColor(i / Math.max(1, last - 1));
            const h = Math.max(2, (Math.min(v, max) / max) * PLOT_H);
            return (
              <div
                key={i}
                className="absolute bottom-0 flex items-end justify-center @max-[30rem]:left-[calc(var(--i)*100%/var(--n))]! @max-[30rem]:w-[calc(100%/var(--n))]!"
                style={{ left: i * PITCH - (PITCH - BAR_W) / 2, width: PITCH, height: PLOT_H, "--i": i } as CSSProperties}
                onMouseEnter={() => setHover(i)}
              >
                {hover === i && (
                  <span
                    className="pointer-events-none absolute z-10 -translate-y-1.5 whitespace-nowrap rounded-md border border-line bg-overlay px-1.5 py-0.5 text-[0.71875rem] tabular-nums text-fg shadow-overlay"
                    style={{ bottom: h }}
                  >
                    {formatValue(v)}
                  </span>
                )}
                <motion.span
                  className="block origin-bottom rounded-[0.1875rem] transition-[height,filter] duration-300 ease-out @max-[30rem]:w-[70%]!"
                  style={{
                    width: BAR_W,
                    height: h,
                    filter: hover === i ? "brightness(1.2)" : undefined,
                    background: isLive
                      ? "linear-gradient(180deg,#5a5cf0,#5350d6)"
                      : `linear-gradient(180deg,rgb(${rgb}) 0%,rgb(${rgb} / 0.72) 45%,rgb(${rgb} / 0.3) 100%)`,
                  }}
                  initial={reduce ? false : { scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ duration: 0.7, delay: i * 0.025, ease: [0.22, 1, 0.36, 1] }}
                />
              </div>
            );
          })}
          {xTicks.map((t) => (
            <span
              key={t.index}
              className="absolute top-[calc(100%+10px)] w-20 -translate-x-1/2 text-center text-xs text-subtle @max-[30rem]:left-[calc((var(--i)+0.5)*100%/var(--n))]! @max-[30rem]:w-10"
              style={{ left: t.index * PITCH + BAR_W / 2, "--i": t.index } as CSSProperties}
            >
              {t.label}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}
