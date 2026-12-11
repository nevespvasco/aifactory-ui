import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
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
  /** Label per x position (used in the tooltip and for ticks). */
  labels: string[];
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
   * Plot width in px (the SVG viewBox width; the card is 34px wider for its padding), or `"full"` to fill the
   * parent and track its width. Defaults to 408 (card 442px).
   */
  width?: number | "full";
  className?: string;
}

const DEFAULT_W = 408;
const H = 160;
const PLOT_BASE = { left: 30, top: 8, bottom: 132 };

/** KPI card with a headline number and a multi-series line chart. */
export function KpiChart({
  title,
  value,
  delta,
  trend = "up",
  series,
  labels,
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
  const svgRef = useRef<SVGSVGElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [measured, setMeasured] = useState(DEFAULT_W);
  useEffect(() => {
    const el = svgRef.current;
    if (width !== "full" || !el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setMeasured(Math.max(120, Math.round(el.getBoundingClientRect().width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, [width]);
  const W = width === "full" ? measured : width;
  const PLOT = { ...PLOT_BASE, right: W };
  const n = labels.length;
  const min = yTicks[0] ?? 0;
  const max = yTicks[yTicks.length - 1] ?? 1;
  const x = (i: number) => PLOT.left + (n > 1 ? (i / (n - 1)) * (PLOT.right - PLOT.left) : 0);
  const y = (v: number) => PLOT.bottom - ((v - min) / (max - min || 1)) * (PLOT.bottom - PLOT.top);
  const ticks = xTicks ?? [0, Math.floor((n - 1) / 2), n - 1];

  const paths = useMemo(
    () => series.map((s) => s.values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("")),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [series, n, min, max, W],
  );

  const onMove = (e: PointerEvent<SVGSVGElement>) => {
    const r = svgRef.current?.getBoundingClientRect();
    if (!r) return;
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - PLOT.left) / (PLOT.right - PLOT.left)) * (n - 1));
    setActive(Math.max(0, Math.min(n - 1, i)));
  };
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    if (e.key === "ArrowRight") setActive((a) => Math.min(n - 1, (a ?? -1) + 1));
    else if (e.key === "ArrowLeft") setActive((a) => Math.max(0, (a ?? n) - 1));
    else if (e.key === "Escape") setActive(null);
    else return;
    e.preventDefault();
  };

  const tipLeft = active !== null ? x(active) : 0;
  const flip = active !== null && active > (n - 1) / 2;

  return (
    <section style={width === "full" || width === DEFAULT_W ? undefined : { width: width + 34, maxWidth: "100%" }}
      className={cn(width === "full" ? "w-full" : width === DEFAULT_W && "w-[27.625rem] max-w-full", "rounded-xl border border-line bg-surface shadow-card", className)}>
      <div className="px-4 pt-[1.0625rem] pb-[0.5rem]">
        <h3 className="text-[0.90625rem] leading-[1.125rem] font-medium text-fg">{title}</h3>
        <div className="mt-[0.5rem] flex items-center gap-2">
          <span className="text-[1.5rem] leading-8 font-medium tracking-[-0.01em] text-fg">{value}</span>
          {delta && (
            <span
              className={cn(
                "rounded-md px-[0.375rem] text-[0.75rem] leading-5 font-medium",
                trend === "up" && "bg-success-bg text-success",
                trend === "down" && "bg-danger-bg text-danger",
                trend === "neutral" && "bg-raised text-muted",
              )}
            >
              {delta}
            </span>
          )}
        </div>
        <div className="relative mt-[0.8125rem]">
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="block w-full touch-none overflow-visible rounded-sm"
            role="img"
            tabIndex={0}
            aria-label={`${title}: ${series.length} series over ${labels[0]} to ${labels[n - 1]}. Use arrow keys to inspect values.`}
            onPointerMove={onMove}
            onPointerLeave={() => setActive(null)}
            onKeyDown={onKey}
            onBlur={() => setActive(null)}
          >
            {yTicks.map((t) => (
              <g key={t}>
                <line x1={PLOT.left} x2={PLOT.right} y1={y(t)} y2={y(t)} stroke="rgb(255 255 255 / 0.06)" strokeWidth={1} />
                <text x={0} y={y(t) + 4} className="fill-subtle text-[0.71875rem]">
                  {formatValue(t)}
                </text>
              </g>
            ))}
            {ticks.map((i) => (
              <text
                key={i}
                x={x(i)}
                y={H - 8}
                textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"}
                className="fill-subtle text-[0.6875rem]"
              >
                {labels[i]}
              </text>
            ))}
            {active !== null && (
              <line x1={x(active)} x2={x(active)} y1={PLOT.top} y2={PLOT.bottom} stroke="rgb(255 255 255 / 0.16)" strokeWidth={1} />
            )}
            {paths.map((d, i) => (
              <motion.path
                key={series[i]!.id}
                d={d}
                fill="none"
                stroke={series[i]!.color}
                strokeWidth={1.5}
                strokeLinejoin="round"
                strokeLinecap="round"
                initial={animate && !reduce ? { pathLength: 0, opacity: 0 } : false}
                animate={{ pathLength: 1, opacity: 1 }}
                transition={{ duration: 0.7, delay: i * 0.06, ease: [0.22, 1, 0.36, 1] }}
              />
            ))}
            {active !== null &&
              series.map((s) => (
                <circle key={s.id} cx={x(active)} cy={y(s.values[active] ?? 0)} r={3} fill={s.color} stroke="var(--color-surface)" strokeWidth={1.5} />
              ))}
          </svg>
          {active !== null && (
            <div
              id={`${uid}-tip`}
              role="status"
              className="pointer-events-none absolute top-1 z-10 min-w-[8.25rem] rounded-md border border-line-strong bg-overlay px-2.5 py-2 text-[0.75rem] shadow-overlay"
              style={{
                left: `${(tipLeft / W) * 100}%`,
                transform: flip ? "translateX(calc(-100% - 10px))" : "translateX(10px)",
              }}
            >
              <p className="mb-1 text-muted">{labels[active]}</p>
              {[...series]
                .sort((a, b) => (b.values[active] ?? 0) - (a.values[active] ?? 0))
                .map((s) => (
                  <p key={s.id} className="flex items-center gap-1.5 leading-[1.125rem] text-fg">
                    <span className="size-1.5 rounded-full" style={{ background: s.color }} />
                    <span className="text-fg-soft">{s.label}</span>
                    <span className="ml-auto pl-3 tabular-nums">{formatValue(s.values[active] ?? 0)}</span>
                  </p>
                ))}
            </div>
          )}
        </div>
      </div>
      {footer && <footer className="flex h-[2.3125rem] items-center border-t border-line px-4 text-[0.75rem] text-muted">{footer}</footer>}
    </section>
  );
}
