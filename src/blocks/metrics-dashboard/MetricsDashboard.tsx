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
        "block h-[89px] rounded-[11px] border border-line bg-[#1c1c1e] px-[13px] pt-[13px] text-left transition-opacity duration-300 enabled:hover:opacity-90",
        selected ? "opacity-100" : "opacity-45",
        "disabled:cursor-default",
      )}
    >
      <span className="block text-[10.8px] leading-[14px] text-muted">{tile.label}</span>
      <span className="mt-[4px] block text-[22.9px] font-normal leading-[26px] text-fg">{tile.format(shown)}</span>
      <span
        className={cn(
          "mt-[7px] inline-flex h-[16.5px] items-center gap-[4px] rounded-[5px] px-[7px] text-[11px] font-medium leading-none",
          good ? "bg-[#1f3328] text-[#5ec28a]" : "bg-[#3a2323] text-[#d96b63]",
        )}
      >
        <svg aria-hidden viewBox="0 0 8 8" className="size-[5px]" fill="currentColor">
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
    <svg viewBox={`0 0 ${PW} ${PH}`} width={PW} height={PH} className="absolute left-[45.5px] top-[52.5px] overflow-visible" role="img" aria-label="Chart">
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
    <section aria-label={list.title} className="h-[191px] rounded-[11px] border border-line bg-[#1c1c1e] px-[10px] pt-[11px]">
      <header className="flex h-[17px] items-center justify-between px-[6px]">
        <h3 className="text-[10.6px] font-medium text-fg">{list.title}</h3>
        <span className="text-[8.3px] uppercase tracking-[0.06em] text-[#909096]">{list.caption}</span>
      </header>
      <ul className="mt-[8px] flex flex-col gap-[3px]">
        {list.rows.map((r, i) => (
          <li key={r.id} className="relative flex h-[26.5px] items-center justify-between px-[6px] text-[10.7px] text-fg-soft">
            <motion.span
              aria-hidden
              className="absolute inset-y-0 left-0 origin-left rounded-[6px] bg-[#232c37]"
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
    <div className={cn("w-full max-w-[722px]", className)}>
      <header className="flex items-center justify-between">
        <div>
          <h2 className="text-[12.15px] font-medium leading-4 text-fg">{title}</h2>
          {subtitle && <p className="mt-[1.5px] text-[9.9px] leading-[14px] text-[#909096]">{subtitle}</p>}
        </div>
        <div className="flex items-center gap-[5.5px]">
          <SegmentedControl
            variant="track"
            aria-label="Period"
            options={periods}
            value={period}
            defaultValue={periods[1]?.value ?? periods[0]?.value}
            onValueChange={onPeriodChange}
            className="[&>button]:h-[19px] [&>button]:px-[10px] [&>button]:text-[10.5px] !rounded-[8px] !p-[2px]"
          />
          <Button variant="secondary" size="sm" className="h-[23px] gap-[8px] rounded-[7px] px-[9px] text-[10.8px] [&_svg]:size-[12px]" leadingIcon={<Download />} onClick={onExport}>
            {exportLabel}
          </Button>
        </div>
      </header>

      <div className="mt-[9.5px] grid grid-cols-4 gap-[9.5px]">
        {tiles.map((t) => (
          <Tile key={t.id} tile={t} selected={t.id === tile?.id} onSelect={() => setSelected(t.id)} />
        ))}
      </div>

      <section aria-label={`${tile?.label} over time`} className="relative mt-[9.5px] h-[250px] rounded-[11px] border border-line bg-[#1c1c1e]">
        <div className="absolute inset-x-[13px] top-[13px] flex h-[23px] items-center justify-between">
          <p className="flex items-center gap-[7px] text-[10.9px] font-medium text-fg">
            <span aria-hidden className="size-[6px] rounded-full border-[1.5px] border-[#4aa8f5]" />
            {tile?.label}
          </p>
          <div className="flex items-center gap-[12px]">
            <ToggleGroup
              type="single"
              variant="toolbar"
              aria-label="Chart type"
              value={type}
              onValueChange={(v) => v && setType(v as "line" | "bar")}
              className="h-[23px] rounded-[7px] bg-[#252527] p-[2px]"
              items={[
                { value: "line", icon: <TrendingUp />, ariaLabel: "Line chart" },
                { value: "bar", icon: <ChartColumn />, ariaLabel: "Bar chart" },
              ]}
            />
            <label className="flex cursor-pointer items-center gap-[7px] text-[10.7px] text-fg-soft">
              <Switch size="sm" checked={compare} onCheckedChange={setCompare} aria-label={compareLabel} className="h-3 w-[23px] [&>span]:size-2 data-[state=checked]:[&>span]:translate-x-[11px]" />
              {compareLabel}
            </label>
          </div>
        </div>
        {[1, 0.5, 0].map((f) => (
          <span key={f} className="absolute left-0 w-[37.5px] -translate-y-1/2 text-right text-[10.2px] leading-none text-[#909096]" style={{ top: 52.5 + PH - f * PH }}>
            {formatTick(yMax * f)}
          </span>
        ))}
        <Plot values={values} previous={compare ? tile?.previous : undefined} type={type} yMax={yMax} />
        <div className="absolute left-[45.5px] top-[222px] flex w-[663px] justify-between text-[10.5px] leading-[14px] text-[#909096]">
          <span>{xLabels[0]}</span>
          <span className="absolute left-[342px]">{xLabels[1]}</span>
          <span>{xLabels[2]}</span>
        </div>
      </section>

      <div className="mt-[9.5px] grid grid-cols-2 gap-[9.5px]">
        {lists.map((l) => (
          <BarList key={l.title} list={l} />
        ))}
      </div>
    </div>
  );
}
