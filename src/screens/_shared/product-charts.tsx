/**
 * Small hand-written SVG charts used by the product screens (analytics, evals, prompt-explorer):
 * `LineChart` (multi-series polyline chart with y/x labels), `Sparkbars`, `Sparkline`, `DeltaBadge`.
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface LineSeries {
  id: string;
  color: string;
  /** Values in the y-axis unit, oldest first. */
  values: number[];
}

export interface LineChartProps {
  series: LineSeries[];
  /** Axis maximum. */
  yMax: number;
  /** Axis minimum (default 0). */
  yMin?: number;
  /** Tick labels with their value. */
  yTicks: { value: number; label: string }[];
  /** Labels spread along the x axis (first left aligned, last right aligned). */
  xLabels: string[];
  /** Plot height in native px. */
  height: number;
  /** Width of the y label gutter. */
  gutter?: number;
  /** Inset of the first/last point from the plot edges (px, native). */
  inset?: number;
  className?: string;
  "aria-label"?: string;
}

/** Multi-series line chart. Lines are 1.5px, grid lines hairline. */
export function LineChart({ series, yMax, yMin = 0, yTicks, xLabels, height, gutter = 38, inset = 0, className, ...aria }: LineChartProps) {
  const W = 1000;
  const n = series[0]?.values.length ?? 0;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * W : 0);
  const y = (v: number) => height - ((v - yMin) / (yMax - yMin || 1)) * height;
  return (
    <div className={cn("flex", className)}>
      <div className="relative shrink-0 text-[0.75rem] text-[#909096] light:text-[#68686e]" style={{ width: gutter, height }}>
        {yTicks.map((t) => (
          <span key={t.label} className="absolute left-0 -translate-y-1/2 leading-4" style={{ top: y(t.value) }}>
            {t.label}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1" style={{ paddingLeft: inset, paddingRight: inset }}>
        <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className="block w-full overflow-visible" style={{ height }} role="img" aria-label={aria["aria-label"]}>
          {yTicks.map((t) => (
            <line key={t.label} x1={0} x2={W} y1={y(t.value)} y2={y(t.value)} stroke="#ffffff" strokeOpacity="0.07" vectorEffect="non-scaling-stroke" />
          ))}
          {series.map((s) => (
            <polyline
              key={s.id}
              points={s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}
              fill="none"
              stroke={s.color}
              strokeWidth="1.5"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <div className="mt-2 flex justify-between text-[0.75rem] leading-4 text-[#909096] light:text-[#68686e]">
          {xLabels.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Row of rounded vertical bars (KPI card decoration). Values 0-1. */
export function Sparkbars({ values, color = "#8d8d92", className }: { values: number[]; color?: string; className?: string }) {
  return (
    <div className={cn("flex h-8 items-end gap-[0.5625rem]", className)} aria-hidden>
      {values.map((v, i) => (
        <span key={i} className="w-1.5 rounded-full" style={{ height: `${Math.round(v * 100)}%`, background: color, opacity: 0.55 + 0.45 * v }} />
      ))}
    </div>
  );
}

/** Tiny polyline (table rows). Values are normalised to the box. */
export function Sparkline({ values, color, width = 56, height = 18, className }: { values: number[]; color: string; width?: number; height?: number; className?: string }) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const pts = values.map((v, i) => `${(i / Math.max(1, values.length - 1)) * width},${height - 1.5 - ((v - lo) / (hi - lo || 1)) * (height - 3)}`).join(" ");
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className} aria-hidden>
      <polyline points={pts} fill="none" stroke={color} strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/** Small tinted pill: "▲ 12.5%". `tone` picks green / red; `down` flips the arrow. */
export function DeltaBadge({ children, down, tone = "success", className }: { children: ReactNode; down?: boolean; tone?: "success" | "danger"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center gap-1 rounded-[0.3125rem] px-1.5 text-[0.8125rem] leading-none tabular-nums",
        tone === "success" ? "bg-success-bg text-success" : "bg-danger-bg text-danger",
        className,
      )}
    >
      <svg viewBox="0 0 8 8" className={cn("size-[0.4375rem] fill-current", down && "rotate-180")} aria-hidden><path d="M4 1 7.5 7h-7z" /></svg>
      {children}
    </span>
  );
}
