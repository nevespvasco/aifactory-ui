/**
 * Screen: Brand > Regions (Northwind). Tabs, range pills, filter buttons, a world map heat view with legend and a ranked
 * region list with visibility / delta. The map re-uses the land silhouette of illustrations/world-map and tints regions.
 * Reuses: screens/_shared/{product-app,product-flags,agent-bits (PillTabs)}, illustrations/world-map (LAND_PATH), lucide-react.
 */
import { useId, type HTMLAttributes } from "react";
import { ArrowUpRight, ChevronDown, Layers, MoreHorizontal, Hash, Tag } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { LAND_PATH } from "@/illustrations/world-map/geometry";
import { type ScreenShell } from "../_layouts";
import { PillTabs } from "../_shared/agent-bits";
import { Flag } from "../_shared/product-flags";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";

export interface RegionRow {
  id: string;
  name: string;
  /** Metric text per metric tab, e.g. `{ visibility: ["64.1%", "+11.0%"] }`. */
  values: Record<string, [string, string]>;
}
export interface MapTint {
  id: string;
  /** Polygon points in map viewBox units. */
  points: string;
  /** Fill colour. */
  color: string;
}
/** Fixed words of the screen. */
export interface BrandRegionsLabels {
  /** Accessible name of the "more" icon button. */
  more: string;
  /** Accessible name of the range pills. */
  range: string;
  /** Accessible name of the metric tabs. */
  metric: string;
  /** Accessible name of the world map. */
  map: string;
}
const defaultLabels: BrandRegionsLabels = { more: "More", range: "Range", metric: "Metric", map: "World map coloured by visibility" };

export interface BrandRegionsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translated labels, `fluid`. */
  shell?: ScreenShell;
  /** Extra classes for the scrolling content area (added to `overflow-hidden`). */
  contentClassName?: string;
  /** Fixed words (aria-labels). */
  labels?: Partial<BrandRegionsLabels>;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  title: string;
  tabs: string[];
  /** Initial tab (uncontrolled); use `selectedTab` + `onTabChange` to control it. */
  activeTab: string;
  /** Controlled tab. */
  selectedTab?: string;
  /** Called with the tab id when another tab is chosen. */
  onTabChange?: (id: string) => void;
  /** Right-hand button of the tab row. */
  answers: string;
  /** Called when the answers button is pressed. */
  onAnswers?: () => void;
  /** Called when the "more" icon button is pressed. */
  onMore?: () => void;
  ranges: string[];
  /** Initial range (uncontrolled); use `selectedRange` + `onRangeChange` to control it. */
  range: string;
  /** Controlled range. */
  selectedRange?: string;
  /** Called with the range id when another range is chosen. */
  onRangeChange?: (id: string) => void;
  filters: string[];
  /** Called with the filter (id = its text) and its index when a filter pill is pressed. */
  onFilterClick?: (id: string, index: number) => void;
  chartConfig: string;
  /** Called when the chart config button is pressed. */
  onChartConfig?: () => void;
  /** Metric tabs of the side panel. */
  metrics: { id: string; label: string; column: string }[];
  /** Initial metric id (uncontrolled); use `selectedMetric` + `onMetricChange` to control it. */
  metric: string;
  /** Controlled metric id. */
  selectedMetric?: string;
  /** Called with the metric id when another metric tab is chosen. */
  onMetricChange?: (id: string) => void;
  regionHeader: string;
  rows: RegionRow[];
  tints: MapTint[];
  legend: { low: string; high: string };
}

const pill = "inline-flex h-8 items-center gap-2 rounded-lg bg-raised px-3 text-[0.875rem] text-fg hover:bg-[#2e2e30] [&_svg]:size-4 [&_svg]:stroke-[1.5] [&_svg]:text-muted";

function RegionMap({ tints, legend, label }: { tints: MapTint[]; legend: BrandRegionsScreenProps["legend"]; label: string }) {
  const id = useId();
  return (
    <div className="relative min-w-0 flex-1">
      <svg viewBox="179 139 545 244" className="absolute left-[0.125rem] top-[11.75rem] w-[52.25rem] @max-[56rem]/main:left-0 @max-[56rem]/main:top-14 @max-[56rem]/main:w-full" role="img" aria-label={label}>
        <defs>
          <clipPath id={`${id}-land`}>
            <path d={LAND_PATH} fillRule="evenodd" />
          </clipPath>
          <linearGradient id={`${id}-fade`} x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".08" stopColor="#fff" />
            <stop offset=".92" stopColor="#fff" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id={`${id}-m`}>
            <rect x="179" y="139" width="545" height="244" fill={`url(#${id}-fade)`} />
          </mask>
        </defs>
        <g mask={`url(#${id}-m)`}>
          <path d={LAND_PATH} fill="#2f2f31" fillRule="evenodd" />
          <g clipPath={`url(#${id}-land)`}>
            {tints.map((t) => (
              <polygon key={t.id} points={t.points} fill={t.color} />
            ))}
          </g>
        </g>
      </svg>
      <div className="absolute bottom-[1.125rem] left-[1.1875rem] flex items-center gap-2 text-[0.6875rem] text-[#909096] light:text-[#68686e]">
        {legend.low}
        <span className="h-[0.25rem] w-[5.75rem] rounded-full" style={{ background: "linear-gradient(90deg,#233752,#3763b8)" }} />
        {legend.high}
      </div>
    </div>
  );
}

/** Brand > Regions screen. */
export function BrandRegionsScreen({
  shell,
  labels,
  workspace,
  nav,
  active,
  footer,
  title,
  tabs,
  activeTab,
  selectedTab,
  onTabChange,
  answers,
  onAnswers,
  onMore,
  ranges,
  range: initialRange,
  selectedRange,
  onRangeChange,
  filters,
  onFilterClick,
  chartConfig,
  onChartConfig,
  metrics,
  metric: initialMetric,
  selectedMetric,
  onMetricChange,
  regionHeader,
  rows,
  tints,
  legend,
  contentClassName,
  ...rest
}: BrandRegionsScreenProps) {
  const t = { ...defaultLabels, ...labels };
  const [tab, setTab] = useControllableState<string>({ value: selectedTab, defaultValue: activeTab, onChange: onTabChange });
  const [range, setRange] = useControllableState<string>({ value: selectedRange, defaultValue: initialRange, onChange: onRangeChange });
  const [metric, setMetric] = useControllableState<string>({ value: selectedMetric, defaultValue: initialMetric, onChange: onMetricChange });
  const col = metrics.find((m) => m.id === metric)?.column ?? "";
  return (
    <ProductApp shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName={cn("overflow-hidden", contentClassName)} {...rest}>
      <div className="flex h-full flex-col px-[2.125rem] pb-[1.625rem] pt-[1.8125rem] @max-[56rem]/main:overflow-y-auto @max-[40rem]/main:px-4">
        <h1 className="h-9 text-[1.5625rem] font-medium leading-9 tracking-[-0.01em] text-fg">{title}</h1>
        <div className="mt-[0.8125rem] flex items-start justify-between border-b border-line @max-[40rem]/main:flex-col @max-[40rem]/main:items-stretch">
          <PillTabs variant="underline" tabs={tabs.map((x) => ({ id: x, label: x }))} value={tab} onValueChange={setTab} aria-label={title} className="gap-[1.375rem] @max-[40rem]/main:overflow-x-auto" />
          <div className="-mt-1.5 flex items-center gap-2 @max-[40rem]/main:mt-1 @max-[40rem]/main:justify-end">
            <button type="button" aria-label={t.more} onClick={onMore} className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
              <MoreHorizontal className="size-4" />
            </button>
            <button type="button" onClick={onAnswers} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-raised px-3 text-[0.875rem] text-fg hover:bg-[#2e2e30]">
              {answers}
              <ArrowUpRight className="size-3.5 text-muted" />
            </button>
          </div>
        </div>
        <div className="mt-[1.1875rem] flex items-center justify-between @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-y-2">
          <PillTabs tabs={ranges.map((x) => ({ id: x, label: x }))} value={range} onValueChange={setRange} aria-label={t.range} className="[&_button]:h-[1.8125rem] [&_button]:rounded-md [&_button]:px-2.5 [&_button]:text-[0.875rem]" />
          <div className="flex items-center gap-2 @max-[40rem]/main:flex-wrap">
            {filters.map((f, i) => (
              <button key={f} type="button" onClick={() => onFilterClick?.(f, i)} className={cn(pill, "bg-surface")}>
                {i === 0 ? <Tag /> : i === 1 ? <Hash /> : <Layers />}
                {f}
                <ChevronDown className="!size-3.5" />
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 flex min-h-0 flex-1 overflow-hidden rounded-xl bg-surface @max-[56rem]/main:flex-none @max-[56rem]/main:flex-col">
          <div className="relative flex min-w-0 flex-1 @max-[56rem]/main:h-[17rem] @max-[56rem]/main:flex-none">
            <button type="button" onClick={onChartConfig} className={cn(pill, "absolute left-3 top-3 z-10 h-[1.8125rem] bg-raised")}>
              {chartConfig}
              <ChevronDown className="!size-3.5" />
            </button>
            <RegionMap tints={tints} legend={legend} label={t.map} />
          </div>
          <aside className="flex w-[22.5625rem] shrink-0 flex-col border-l border-line px-[0.9375rem] pt-[0.9375rem] @max-[56rem]/main:w-full @max-[56rem]/main:border-l-0 @max-[56rem]/main:border-t @max-[56rem]/main:pb-2">
            <div role="tablist" aria-label={t.metric} className="flex h-[1.8125rem] items-center justify-between @max-[40rem]/main:overflow-x-auto">
              {metrics.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={m.id === metric}
                  onClick={() => setMetric(m.id)}
                  className={cn(
                    "h-[1.8125rem] flex-none whitespace-nowrap rounded-md px-3.5 text-[0.875rem] transition-colors",
                    m.id === metric ? "bg-raised text-fg" : "text-muted hover:text-fg",
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
            <div className="mt-[1.3125rem] flex items-center justify-between px-2 text-[0.65625rem] uppercase tracking-[0.06em] text-[#909096] light:text-[#68686e]">
              <span>{regionHeader}</span>
              <span>{col}</span>
            </div>
            <ul className="mt-2 min-h-0 flex-1 overflow-hidden">
              {rows.map((r) => {
                const [v, d] = r.values[metric] ?? ["", ""];
                return (
                  <li key={r.id} className="flex h-[2.625rem] items-center gap-2.5 border-b border-line px-2 text-[0.875rem] last:border-0">
                    <Flag country={r.name} />
                    <span className="min-w-0 flex-1 truncate text-fg">{r.name}</span>
                    <span className="w-[3.375rem] text-right tabular-nums text-fg">{v}</span>
                    <span className="w-[3.625rem] text-right tabular-nums text-success">{d}</span>
                  </li>
                );
              })}
            </ul>
          </aside>
        </div>
      </div>
    </ProductApp>
  );
}
