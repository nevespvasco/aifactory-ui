/**
 * KPI dashboard: three metric tiles, a large comparison chart and a license summary card.
 * Reuses: Card (surfaces) and Button (range / filter / actions). Charts are hand-written SVG (AreaChart).
 */
import { useId, type ReactNode } from "react";
import { Box, Calendar, ChevronDown, ListFilter, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/button";
import { Card } from "@/components/card";
import { cn } from "@/lib/cn";

export interface KpiDelta {
  /** Badge text, e.g. `20.5%`. */
  label: string;
  direction: "up" | "down";
  /** Defaults to good (green); `bad` is red. */
  tone?: "good" | "bad";
}

export interface KpiTile {
  id: string;
  label: string;
  /** Formatted headline value. */
  value: string;
  delta: KpiDelta;
  /** Text after the badge, e.g. `vs. last period`. */
  caption: string;
  /** Normalised 0..1 series. */
  series: number[];
  startLabel: string;
  endLabel: string;
}

export interface KpiSalesCard {
  label: string;
  value: string;
  delta: KpiDelta;
  caption: string;
  /** Label of the filter button. */
  filterLabel: string;
  /** Normalised 0..1 series. */
  series: number[];
  /** Same range, previous period; drawn dashed. */
  previous?: number[];
  /** Labels under the chart: first, middle, last. */
  axis: [string, string, string];
}

export interface KpiLicenseCard {
  name: string;
  kind: string;
  icon?: ReactNode;
  actionLabel: string;
  metricLabel: string;
  value: string;
  delta: KpiDelta;
  caption: string;
  series: number[];
  lastPeriod: { label: string; value: string };
  thisPeriod: { label: string; value: string };
  ctaLabel: string;
}

export interface KpiBoardProps {
  title?: string;
  /** Label of the range button, top right. */
  rangeLabel?: string;
  tiles: KpiTile[];
  sales: KpiSalesCard;
  license: KpiLicenseCard;
  onRangeClick?: () => void;
  onFilterClick?: () => void;
  onActionClick?: () => void;
  onCtaClick?: () => void;
  className?: string;
}

const BLUE = "#4aa8f5";

/** Line + gradient area over a normalised series; an optional dashed series and horizontal guides. */
function AreaChart({
  values,
  previous,
  height,
  guides = 0,
  className,
}: {
  values: number[];
  previous?: number[];
  height: number;
  guides?: number;
  className?: string;
}) {
  const id = useId();
  const W = 100;
  const pts = (v: number[]) => v.map((y, i) => [(i / (v.length - 1)) * W, height - y * height] as const);
  const path = (v: number[]) => pts(v).map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(2)} ${y.toFixed(2)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${height}`} preserveAspectRatio="none" className={cn("block w-full overflow-visible", className)} style={{ height }} aria-hidden>
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={BLUE} stopOpacity="0.28" />
          <stop offset="1" stopColor={BLUE} stopOpacity="0" />
        </linearGradient>
      </defs>
      {Array.from({ length: guides }, (_, i) => (
        <line key={i} x1="0" x2={W} y1={(i * height) / (guides - 1) || 0.5} y2={(i * height) / (guides - 1) || 0.5} stroke="rgb(255 255 255 / 0.07)" vectorEffect="non-scaling-stroke" />
      ))}
      <path d={`${path(values)}L${W} ${height}L0 ${height}Z`} fill={`url(#${id})`} />
      {previous && <path d={path(previous)} fill="none" stroke="#3b6ea8" strokeWidth="1.25" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />}
      <path d={path(values)} fill="none" stroke={BLUE} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function DeltaBadge({ delta }: { delta: KpiDelta }) {
  const good = (delta.tone ?? "good") === "good";
  return (
    <span className={cn("inline-flex h-[0.96875rem] items-center gap-[0.25rem] rounded-[0.25rem] px-[0.3125rem] text-[0.58125rem] font-medium leading-none tabular-nums", good ? "bg-[#233a2e] text-[#6ccb94]" : "bg-[#3a2323] text-[#ec7f77]")}>
      <svg aria-hidden viewBox="0 0 8 8" className={cn("size-[0.3125rem]", delta.direction === "down" && "rotate-180")} fill="currentColor">
        <path d="M4 1 7.5 6.5h-7Z" />
      </svg>
      {delta.label}
    </span>
  );
}

function Metric({ label, value, delta, caption, valueClass }: { label: string; value: string; delta: KpiDelta; caption: string; valueClass?: string }) {
  return (
    <>
      <p className="text-[0.60625rem] leading-[0.875rem] text-muted">{label}</p>
      <p className={cn("mt-[0.1875rem] text-[1.2125rem] font-normal leading-[1.5rem] tracking-[-0.01em] text-fg", valueClass)}>{value}</p>
      <p className="mt-[0.3125rem] flex items-center gap-[0.3125rem] text-[0.55625rem] leading-4 text-[#909096] light:text-[#68686e]">
        <DeltaBadge delta={delta} />
        {caption}
      </p>
    </>
  );
}

const hairline = "text-[0.546875rem] leading-[0.875rem] text-[#909096] light:text-[#68686e]";

/** Dashboard of KPI tiles around one large comparison chart. */
export function KpiBoard({ title = "Dashboard", rangeLabel, tiles, sales, license, onRangeClick, onFilterClick, onActionClick, onCtaClick, className }: KpiBoardProps) {
  const small = "h-[1.375rem] gap-[0.3125rem] rounded-[0.4375rem] px-[0.4375rem] text-[0.6125rem] [&_svg]:size-[0.6875rem]";
  return (
    <div className={cn("w-full max-w-[45.4375rem]", className)}>
      <header className="flex h-6 items-center justify-between">
        <h2 className="text-[0.70625rem] font-medium text-fg">{title}</h2>
        {rangeLabel && (
          <Button variant="secondary" size="sm" className={small} onClick={onRangeClick} leadingIcon={<Calendar />} trailingIcon={<ChevronDown className="!size-[0.625rem]" />}>
            {rangeLabel}
          </Button>
        )}
      </header>

      <div className="mt-[0.4375rem] grid grid-cols-3 gap-2">
        {tiles.map((t) => (
          <Card key={t.id} className="h-[9.5rem] rounded-[0.875rem] p-0 px-3 pt-[0.6875rem]">
            <Metric label={t.label} value={t.value} delta={t.delta} caption={t.caption} />
            <AreaChart values={t.series} height={37} className="mt-[0.8125rem]" />
            <p className={cn("mt-[0.625rem] flex justify-between", hairline)}>
              <span>{t.startLabel}</span>
              <span>{t.endLabel}</span>
            </p>
          </Card>
        ))}
      </div>

      <div className="mt-[0.53125rem] grid grid-cols-[2fr_1fr] gap-[0.5625rem]">
        <Card className="relative h-[15.875rem] rounded-[0.875rem] p-0 px-3 pt-[0.625rem]">
          <Metric label={sales.label} value={sales.value} delta={sales.delta} caption={sales.caption} />
          <Button variant="secondary" size="sm" className={cn(small, "absolute right-[0.75rem] top-[0.4375rem]")} onClick={onFilterClick} leadingIcon={<ListFilter />} trailingIcon={<ChevronDown className="!size-[0.625rem]" />}>
            {sales.filterLabel}
          </Button>
          <div className="mt-[0.5625rem] h-px bg-line" />
          <AreaChart values={sales.series} previous={sales.previous} height={143} guides={3} className="mt-0" />
          <p className={cn("mt-[0.375rem] grid grid-cols-3", hairline)}>
            <span>{sales.axis[0]}</span>
            <span className="text-center">{sales.axis[1]}</span>
            <span className="text-right">{sales.axis[2]}</span>
          </p>
        </Card>

        <Card className="h-[15.875rem] rounded-[0.875rem] p-0 px-3 pt-[0.5625rem]">
          <div className="flex items-center gap-[0.4375rem]">
            <span className="grid size-6 shrink-0 place-items-center rounded-[0.4375rem] border border-line bg-[#1b1b1d] text-muted [&_svg]:size-[0.6875rem]">{license.icon ?? <Box />}</span>
            <div className="min-w-0">
              <p className="text-[0.625rem] font-medium leading-4 text-fg">{license.name}</p>
              <p className="text-[0.55625rem] leading-4 text-[#909096] light:text-[#68686e]">{license.kind}</p>
            </div>
            <Button variant="secondary" size="sm" className={cn(small, "ml-auto")} onClick={onActionClick} leadingIcon={<SlidersHorizontal />}>
              {license.actionLabel}
            </Button>
          </div>
          <div className="mt-[0.8125rem]">
            <p className="text-[0.55625rem] leading-4 text-[#909096] light:text-[#68686e]">{license.metricLabel}</p>
            <p className="mt-[0.1875rem] flex items-center gap-[0.4375rem] text-[0.95rem] leading-6 tracking-[-0.01em] text-fg">
              {license.value}
              <DeltaBadge delta={license.delta} />
              <span className="text-[0.55625rem] tracking-normal text-[#909096] light:text-[#68686e]">{license.caption}</span>
            </p>
          </div>
          <AreaChart values={license.series} height={85} className="mt-[0.625rem]" />
          <p className="mt-[0.625rem] flex gap-[0.6875rem] text-[0.55625rem] leading-4 text-[#909096] light:text-[#68686e]">
            <span>
              {license.lastPeriod.label} <span className="ml-[0.1875rem] text-muted">{license.lastPeriod.value}</span>
            </span>
            <span>
              {license.thisPeriod.label} <span className="ml-[0.1875rem] font-medium text-fg">{license.thisPeriod.value}</span>
            </span>
          </p>
          <Button variant="secondary" size="sm" className="mt-[0.5rem] h-[1.53125rem] w-full rounded-[0.5rem] border border-line text-[0.60625rem]" onClick={onCtaClick}>
            {license.ctaLabel}
          </Button>
        </Card>
      </div>
    </div>
  );
}

