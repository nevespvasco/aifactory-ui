/**
 * Sales metrics dashboard: period switch + export, four metric tiles, a revenue chart and two ranked lists.
 * Reuses: SegmentedControl (period), Button (export), ToggleGroup (chart type), Switch (compare). The chart,
 * tiles and bar lists are block-specific markup.
 */
import { useEffect, useId, useMemo, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ChartColumn, Download, TrendingUp } from "lucide-react";
import { Button } from "@/components/button";
import { SegmentedControl } from "@/components/segmented-control";
import { Switch } from "@/components/switch";
import { ToggleGroup } from "@/components/toggle-group";
import { cn } from "@/lib/cn";

export interface MetricTile {
  id: string;
  label: string;
  /** Final value. */
  value: number;
  /** Turns the animated number into text. */
  format: (n: number) => string;
  /** Change badge text. */
  delta: string;
  /** Colours the badge; defaults to good (green). */
  deltaTone?: "good" | "bad";
  /** Daily values that the chart plots while this tile is selected; tiles without it cannot be selected. */
  series?: number[];
  /** Previous-period series (dashed). */
  previous?: number[];
}

export interface RankedRow {
  id: string;
  label: string;
  value: number;
}

export interface RankedList {
  title: string;
  /** Column caption on the right. */
  caption: string;
  rows: RankedRow[];
  format: (n: number) => string;
}

export interface MetricsDashboardProps {
  title?: string;
  subtitle?: string;
  /** Period options for the segmented control. */
  periods: { value: string; label: string }[];
  period?: string;
  onPeriodChange?: (value: string) => void;
  exportLabel?: string;
  onExport?: () => void;
  tiles: MetricTile[];
  /** Initially selected tile id. */
  defaultTile?: string;
  /** Y-axis top value (in series units). */
  yMax: number;
  /** Format for y-axis ticks. */
  formatTick: (n: number) => string;
  /** X-axis labels: first, middle, last. */
  xLabels: [string, string, string];
  compareLabel?: string;
  lists: [RankedList, RankedList];
  className?: string;
}

const BLUE = "#4aa8f5";
const PW = 663;
const PH = 164;

function useCountUp(target: number, duration = 900) {
  const reduced = useReducedMotion();
  const [v, setV] = useState(reduced ? target : target * 0.998);
  useEffect(() => {
    if (reduced) return setV(target);
    const t0 = performance.now();
    const from = target * 0.998;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      setV(from + (target - from) * (1 - Math.pow(1 - p, 4)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration, reduced]);
  return v;
}

function Tile({ tile, selected, onSelect }: { tile: MetricTile; selected: boolean; onSelect: () => void }) {
  const shown = useCountUp(tile.value);
  const good = (tile.deltaTone ?? "good") === "good";
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      disabled={!tile.series}
      className={cn(
        "block h-[5.5625rem] rounded-[0.6875rem] border border-line bg-[#1c1c1e] px-[0.8125rem] pt-[0.8125rem] text-left transition-opacity duration-300 enabled:hover:opacity-90",
        selected ? "opacity-100" : "opacity-45",
        "disabled:cursor-default",
      )}
    >
      <span className="block text-[0.675rem] leading-[0.875rem] text-muted">{tile.label}</span>
      <span className="mt-[0.25rem] block text-[1.43125rem] font-normal leading-[1.625rem] text-fg">{tile.format(shown)}</span>
      <span
        className={cn(
          "mt-[0.4375rem] inline-flex h-[1.03125rem] items-center gap-[0.25rem] rounded-[0.3125rem] px-[0.4375rem] text-[0.6875rem] font-medium leading-none",
          good ? "bg-[#1f3328] text-[#5ec28a]" : "bg-[#3a2323] text-[#d96b63]",
        )}
      >
        <svg aria-hidden viewBox="0 0 8 8" className="size-[0.3125rem]" fill="currentColor">
          <path d="M4 1 7.5 6.5h-7Z" />
        </svg>
        {tile.delta}
      </span>
    </button>
  );
}

function Plot({ values, previous, type, yMax }: { values: number[]; previous?: number[]; type: "line" | "bar"; yMax: number }) {
  const id = useId();
  const reduced = useReducedMotion();
  const x = (i: number, n = values.length) => (i / (n - 1)) * PW;
  const y = (v: number) => PH - (v / yMax) * PH;
  const line = (v: number[]) => v.map((p, i) => `${i ? "L" : "M"}${x(i, v.length).toFixed(1)} ${y(p).toFixed(1)}`).join("");
  const bw = (PW / values.length) * 0.62;
  return (
    <svg viewBox={`0 0 ${PW} ${PH}`} width={PW} height={PH} className="absolute left-[2.84375rem] top-[3.28125rem] overflow-visible" role="img" aria-label="Chart">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor={BLUE} stopOpacity="0.24" />
          <stop offset="1" stopColor={BLUE} stopOpacity="0.02" />
        </linearGradient>
        <clipPath id={`${id}-c`}>
          <motion.rect x="0" y="-4" height={PH + 8} initial={reduced ? false : { width: 0 }} animate={{ width: PW + 4 }} transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }} />
        </clipPath>
      </defs>
      {[0, 0.5, 1].map((f) => (
        <line key={f} x1="0" x2={PW} y1={PH - f * PH + 0.5} y2={PH - f * PH + 0.5} stroke="rgb(255 255 255 / 0.07)" />
      ))}
      <g clipPath={`url(#${id}-c)`}>
        {type === "line" ? (
          <>
            <path d={`${line(values)}L${PW} ${PH}L0 ${PH}Z`} fill={`url(#${id})`} />
            {previous && <path d={line(previous)} fill="none" stroke="#3b6ea8" strokeWidth="1.25" strokeDasharray="3 3" />}
            <path d={line(values)} fill="none" stroke={BLUE} strokeWidth="1.5" strokeLinejoin="round" />
          </>
        ) : (
          values.map((v, i) => <rect key={i} x={x(i) - bw / 2} y={y(v)} width={bw} height={PH - y(v)} rx="2" fill={BLUE} opacity="0.85" />)
        )}
      </g>
    </svg>
  );
}

function BarList({ list }: { list: RankedList }) {
  const max = Math.max(...list.rows.map((r) => r.value), 1);
  const reduced = useReducedMotion();
  return (
    <section aria-label={list.title} className="h-[11.9375rem] rounded-[0.6875rem] border border-line bg-[#1c1c1e] px-[0.625rem] pt-[0.6875rem]">
      <header className="flex h-[1.0625rem] items-center justify-between px-[0.375rem]">
        <h3 className="text-[0.6625rem] font-medium text-fg">{list.title}</h3>
        <span className="text-[0.51875rem] uppercase tracking-[0.06em] text-[#909096]">{list.caption}</span>
      </header>
      <ul className="mt-[0.5rem] flex flex-col gap-[0.1875rem]">
        {list.rows.map((r, i) => (
          <li key={r.id} className="relative flex h-[1.65625rem] items-center justify-between px-[0.375rem] text-[0.66875rem] text-fg-soft">
            <motion.span
              aria-hidden
              className="absolute inset-y-0 left-0 origin-left rounded-[0.375rem] bg-[#232c37]"
              style={{ width: `${(r.value / max) * 100}%` }}
              initial={reduced ? false : { scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: 0.1 + i * 0.05 }}
            />
            <span className="relative text-fg">{r.label}</span>
            <span className="relative text-fg-soft">{list.format(r.value)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Sales overview: metric tiles drive a chart, with ranked breakdown lists underneath. */
export function MetricsDashboard({
  title = "Sales",
  subtitle,
  periods,
  period,
  onPeriodChange,
  exportLabel = "Export",
  onExport,
  tiles,
  defaultTile,
  yMax,
  formatTick,
  xLabels,
  compareLabel = "Compare to previous period",
  lists,
  className,
}: MetricsDashboardProps) {
  const [selected, setSelected] = useState(defaultTile ?? tiles.find((t) => t.series)?.id ?? tiles[0]?.id);
  const [type, setType] = useState<"line" | "bar">("line");
  const [compare, setCompare] = useState(false);
  const tile = tiles.find((t) => t.id === selected) ?? tiles[0];
  const values = useMemo(() => tile?.series ?? [], [tile]);
  return (
    <div className={cn("w-full max-w-[45.125rem]", className)}>
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-[0.759375rem] font-medium leading-4 text-fg">{title}</h2>
          {subtitle && <p className="mt-[1.5px] text-[0.61875rem] leading-[0.875rem] text-[#909096]">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-[0.34375rem]">
          <SegmentedControl
            variant="track"
            aria-label="Period"
            options={periods}
            value={period}
            defaultValue={periods[1]?.value ?? periods[0]?.value}
            onValueChange={onPeriodChange}
            className="[&>button]:h-[1.1875rem] [&>button]:px-[0.625rem] [&>button]:text-[0.65625rem] !rounded-[0.5rem] !p-[0.125rem]"
          />
          <Button variant="secondary" size="sm" className="h-[1.4375rem] gap-[0.5rem] rounded-[0.4375rem] px-[0.5625rem] text-[0.675rem] [&_svg]:size-[0.75rem]" leadingIcon={<Download />} onClick={onExport}>
            {exportLabel}
          </Button>
        </div>
      </header>

      <div className="mt-[0.59375rem] grid grid-cols-4 gap-[0.59375rem]">
        {tiles.map((t) => (
          <Tile key={t.id} tile={t} selected={t.id === tile?.id} onSelect={() => setSelected(t.id)} />
        ))}
      </div>

      <section aria-label={`${tile?.label} over time`} className="relative mt-[0.59375rem] h-[15.625rem] rounded-[0.6875rem] border border-line bg-[#1c1c1e]">
        <div className="absolute inset-x-[0.8125rem] top-[0.8125rem] flex h-[1.4375rem] items-center justify-between">
          <p className="flex items-center gap-[0.4375rem] text-[0.68125rem] font-medium text-fg">
            <span aria-hidden className="size-[0.375rem] rounded-full border-[1.5px] border-[#4aa8f5]" />
            {tile?.label}
          </p>
          <div className="flex items-center gap-[0.75rem]">
            <ToggleGroup
              type="single"
              variant="toolbar"
              aria-label="Chart type"
              value={type}
              onValueChange={(v) => v && setType(v as "line" | "bar")}
              className="h-[1.4375rem] rounded-[0.4375rem] bg-[#252527] p-[0.125rem]"
              items={[
                { value: "line", icon: <TrendingUp />, ariaLabel: "Line chart" },
                { value: "bar", icon: <ChartColumn />, ariaLabel: "Bar chart" },
              ]}
            />
            <label className="flex cursor-pointer items-center gap-[0.4375rem] text-[0.66875rem] text-fg-soft">
              <Switch size="sm" checked={compare} onCheckedChange={setCompare} aria-label={compareLabel} className="h-3 w-[1.4375rem] [&>span]:size-2 data-[state=checked]:[&>span]:translate-x-[0.6875rem]" />
              {compareLabel}
            </label>
          </div>
        </div>
        {[1, 0.5, 0].map((f) => (
          <span key={f} className="absolute left-0 w-[2.34375rem] -translate-y-1/2 text-right text-[0.6375rem] leading-none text-[#909096]" style={{ top: 52.5 + PH - f * PH }}>
            {formatTick(yMax * f)}
          </span>
        ))}
        <Plot values={values} previous={compare ? tile?.previous : undefined} type={type} yMax={yMax} />
        <div className="absolute left-[2.84375rem] top-[13.875rem] flex w-[41.4375rem] justify-between text-[0.65625rem] leading-[0.875rem] text-[#909096]">
          <span>{xLabels[0]}</span>
          <span className="absolute left-[21.375rem]">{xLabels[1]}</span>
          <span>{xLabels[2]}</span>
        </div>
      </section>

      <div className="mt-[0.59375rem] grid grid-cols-2 gap-[0.59375rem]">
        {lists.map((l) => (
          <BarList key={l.title} list={l} />
        ))}
      </div>
    </div>
  );
}
