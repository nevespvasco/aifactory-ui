import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface KpiSeries {
  /** Unique id. */
  id: string;
  /** Name shown in the tooltip. */
  label: string;
  /** Stroke colour (any CSS colour). */
  color: string;
  /** One value per x position. */
  values: number[];
}

export interface KpiChartProps {
  /** Metric name. */
  title: string;
  /** Headline value, already formatted. */
  value: ReactNode;
  /** Change badge next to the value. */
  delta?: ReactNode;
  /** Colours the delta badge. */
  trend?: "up" | "down" | "neutral";
  /** Lines to plot. */
  series: KpiSeries[];
  /** Label per x position (used for ticks and, unless `tooltipLabels` is set, in the tooltip). */
  labels: string[];
  /** Longer label per x position shown as the tooltip heading. Defaults to `labels`. */
  tooltipLabels?: string[];
  /** Accessible name of the plot. Defaults to "<title> chart – use the arrow keys to read the values per day". */
  ariaLabel?: string;
  /** Indices of `labels` rendered as x-axis ticks. Defaults to first, middle and last. */
  xTicks?: number[];
  /** Y-axis tick values, ascending. The first and last define the domain. */
  yTicks: number[];
  /** Formats y ticks and tooltip values. */
  formatValue?: (value: number) => string;
  /** Footer caption. */
  footer?: ReactNode;
  /** Draw the lines in on mount (the recording shows them already drawn). */
  animate?: boolean;
  /**
   * Plot width in px (the card is 62px wider for its padding and the y axis), or `"full"` to fill the
   * parent and track its width. Defaults to 378 (card 440px).
   */
  width?: number | "full";
  className?: string;
}

const DEFAULT_W = 378;
const H = 124;

/** KPI card with a headline number and a multi-series line chart. */
export function KpiChart({
  title,
  value,
  delta,
  trend = "up",
  series,
  labels,
  tooltipLabels,
  ariaLabel,
  xTicks,
  yTicks,
  formatValue = (v) => String(v),
  footer,
  animate = false,
  width = DEFAULT_W,
  className,
}: KpiChartProps) {
  const reduce = useReducedMotion();
  const uid = useId();
  const plotRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [shown, setShown] = useState(0);
  const [measured, setMeasured] = useState(DEFAULT_W);
  useEffect(() => {
    const el = plotRef.current;
    if (width !== "full" || !el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setMeasured(Math.max(120, Math.round(el.getBoundingClientRect().width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  useEffect(() => {
    const el = svgRef.current;
    if (!animate || reduce || !el || typeof el.animate !== "function") return;
    const a = el.animate(
      [{ clipPath: "inset(-10% 100% -10% 0px)" }, { clipPath: "inset(-10% -2% -10% 0px)" }],
      { duration: 1100, easing: "cubic-bezier(0.22, 1, 0.36, 1)", fill: "both" },
    );
    return () => a.cancel();
  }, [animate, reduce]);
  const W = width === "full" ? measured : width;
  const n = labels.length;
  const min = yTicks[0] ?? 0;
  const max = yTicks[yTicks.length - 1] ?? 1;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * W : 0);
  const y = (v: number) => H - ((v - min) / (max - min || 1)) * H;
  const ticks = xTicks ?? [0, Math.floor((n - 1) / 2), n - 1];

  const paths = useMemo(
    () => series.map((s) => s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("")),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, n, min, max, W],
  );

  const show = (i: number | null) => {
    setActive(i);
    if (i !== null) setShown(i);
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (!r.width) return;
    show(Math.max(0, Math.min(n - 1, Math.round(((e.clientX - r.left) / r.width) * (n - 1)))));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") show(Math.min(n - 1, (active ?? -1) + 1));
    else if (e.key === "ArrowLeft") show(Math.max(0, (active ?? n) - 1));
    else if (e.key === "Escape") show(null);
    else return;
    e.preventDefault();
  };

  const flip = x(shown) + 14 + 160 > W && x(shown) - 14 - 160 >= 0;
  const sorted = [...series].sort((a, b) => (b.values[shown] ?? 0) - (a.values[shown] ?? 0));
  const fixed = width !== "full";

  return (
    <section
      style={fixed ? { width: width + 62, maxWidth: "100%" } : undefined}
      className={cn("rounded-[10px] bg-surface ring-card", !fixed && "w-full", className)}
    >
      <div className="px-4 pt-3.5 pb-3">
        <h3 className="text-[15px] leading-6 font-medium text-white">{title}</h3>
        <div className="mt-1.5 flex items-center gap-2">
          <span className="text-[24px] leading-8 font-medium tracking-[-0.5px] text-white tabular-nums">{value}</span>
          {delta && (
            <span
              className={cn(
                "rounded-[5px] px-1.5 text-[12px] leading-5 font-medium tabular-nums",
                trend === "up" && "bg-[#7dcf9f]/14 text-[#5fc88a]",
                trend === "down" && "bg-danger-bg text-danger",
                trend === "neutral" && "bg-raised text-muted",
              )}
            >
              {delta}
            </span>
          )}
        </div>
        <div ref={plotRef} className="relative mt-5 ml-[30px]">
          {yTicks.map((t) => (
            <span
              key={t}
              className="absolute right-full mr-2.5 -translate-y-1/2 text-[11px] leading-4 text-muted tabular-nums"
              style={{ top: y(t) }}
            >
              {formatValue(t)}
            </span>
          ))}
          <div
            role="group"
            tabIndex={0}
            aria-label={ariaLabel ?? `${title} chart – use the arrow keys to read the values per day`}
            aria-describedby={active !== null ? `${uid}-tip` : undefined}
            className="relative h-[124px] touch-none outline-none"
            onPointerMove={onMove}
            onPointerDown={onMove}
            onPointerLeave={() => show(null)}
            onKeyDown={onKey}
            onBlur={() => show(null)}
          >
            {yTicks.map((t) => (
              <span key={t} className="absolute inset-x-0 border-t border-white/8" style={{ top: y(t) }} />
            ))}
            <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 size-full overflow-visible text-fg" aria-hidden>
              {paths.map((d, i) => (
                <path key={series[i]!.id} d={d} fill="none" stroke={series[i]!.color} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round" />
              ))}
            </svg>
            <div className={cn("pointer-events-none absolute inset-0 transition-opacity", active === null && "opacity-0")}>
              <span
                className="absolute -top-1 h-[128px] w-px before:absolute before:inset-0 before:bg-white/14 transition-[left] duration-90 ease-out"
                style={{ left: x(shown) - 0.5 }}
              />
              {series.map((s) => (
                <span
                  key={s.id}
                  className="absolute size-2 rounded-[50%] transition-[left,top] duration-90 ease-out"
                  style={{ boxShadow: "0 0 0 2px var(--color-surface)", left: x(shown) - 4, top: y(s.values[shown] ?? 0) - 4, background: s.color }}
                />
              ))}
            </div>
            <div
              id={`${uid}-tip`}
              role="status"
              className={cn(
                "pointer-events-none absolute -top-2 z-10 w-max min-w-40 rounded-[10px] bg-raised px-2.5 pt-1.5 pb-2 shadow-[0_0_0_0.5px_rgb(255_255_255/0.12),0_12px_28px_-10px_rgb(0_0_0/0.6)]",
                "[transition:left_0.09s_ease-out,opacity_0.14s_ease,transform_0.18s_cubic-bezier(0.22,1,0.36,1)]",
                flip ? "origin-top-right" : "origin-top-left",
                active === null && "opacity-0",
              )}
              style={{
                left: x(shown),
                transform: `${flip ? "translateX(calc(-100% - 14px))" : "translateX(14px)"} scale(${active === null ? 0.98 : 1})`,
              }}
            >
              <p className="text-[13px] leading-5 font-medium text-white">{tooltipLabels?.[shown] ?? labels[shown]}</p>
              <ul className="mt-1 border-t border-white/8 pt-1">
                {sorted.map((s) => (
                  <li key={s.id} className="flex items-center gap-2 text-[12px] leading-5">
                    <span className="size-2 rounded-[2px]" style={{ background: s.color }} />
                    <span className="flex-1 text-fg-soft">{s.label}</span>
                    <span className="pl-4 text-right text-fg tabular-nums">{formatValue(s.values[shown] ?? 0)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
          <div className="relative mt-2 h-4">
            {ticks.map((i) => (
              <span
                key={i}
                className={cn("absolute top-0 text-[11px] leading-4 whitespace-nowrap text-muted tabular-nums", i !== 0 && i !== n - 1 && "-translate-x-1/2")}
                style={i === 0 ? { left: 0 } : i === n - 1 ? { right: 0 } : { left: x(i) }}
              >
                {labels[i]}
              </span>
            ))}
          </div>
        </div>
      </div>
      {footer && <footer className="border-t border-white/8 px-4 py-2.5 text-[12px] leading-4 text-muted tabular-nums">{footer}</footer>}
    </section>
  );
}
