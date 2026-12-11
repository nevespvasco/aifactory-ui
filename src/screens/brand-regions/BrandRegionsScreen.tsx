/**
 * Screen: Brand > Regions (Northwind). Tabs, range pills, filter buttons, a world map heat view with legend and a ranked
 * region list with visibility / delta. The map re-uses the land silhouette of illustrations/world-map and tints regions.
 * Reuses: screens/_shared/{product-app,product-flags,agent-bits (PillTabs)}, illustrations/world-map (LAND_PATH), lucide-react.
 */
import { useId, useState } from "react";
import { ArrowUpRight, ChevronDown, Layers, MoreHorizontal, Hash, Tag } from "lucide-react";
import { cn } from "@/lib/cn";
import { LAND_PATH } from "@/illustrations/world-map/geometry";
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
export interface BrandRegionsScreenProps {
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  title: string;
  tabs: string[];
  activeTab: string;
  /** Right-hand button of the tab row. */
  answers: string;
  ranges: string[];
  range: string;
  filters: string[];
  chartConfig: string;
  /** Metric tabs of the side panel. */
  metrics: { id: string; label: string; column: string }[];
  metric: string;
  regionHeader: string;
  rows: RegionRow[];
  tints: MapTint[];
  legend: { low: string; high: string };
}

const pill = "inline-flex h-8 items-center gap-2 rounded-lg bg-raised px-3 text-[0.875rem] text-fg hover:bg-[#2e2e30] [&_svg]:size-4 [&_svg]:stroke-[1.5] [&_svg]:text-muted";

function RegionMap({ tints, legend }: { tints: MapTint[]; legend: BrandRegionsScreenProps["legend"] }) {
  const id = useId();
  return (
    <div className="relative min-w-0 flex-1">
      <svg viewBox="179 139 545 244" className="absolute left-[0.125rem] top-[11.75rem] w-[52.25rem]" role="img" aria-label="World map coloured by visibility">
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
      <div className="absolute bottom-[1.125rem] left-[1.1875rem] flex items-center gap-2 text-[0.6875rem] text-[#909096]">
        {legend.low}
        <span className="h-[0.25rem] w-[5.75rem] rounded-full" style={{ background: "linear-gradient(90deg,#233752,#3763b8)" }} />
        {legend.high}
      </div>
    </div>
  );
}

/** Brand > Regions screen. */
export function BrandRegionsScreen(p: BrandRegionsScreenProps) {
  const [metric, setMetric] = useState(p.metric);
  const col = p.metrics.find((m) => m.id === metric)?.column ?? "";
  return (
    <ProductApp workspace={p.workspace} nav={p.nav} active={p.active} footer={p.footer} contentClassName="overflow-hidden">
      <div className="flex h-full flex-col px-[2.125rem] pb-[1.625rem] pt-[1.8125rem]">
        <h1 className="h-9 text-[1.5625rem] font-medium leading-9 tracking-[-0.01em] text-fg">{p.title}</h1>
        <div className="mt-[0.8125rem] flex items-start justify-between border-b border-line">
          <PillTabs variant="underline" tabs={p.tabs.map((t) => ({ id: t, label: t }))} defaultValue={p.activeTab} aria-label={p.title} className="gap-[1.375rem]" />
          <div className="-mt-1.5 flex items-center gap-2">
            <button type="button" aria-label="More" className="inline-flex size-8 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg">
              <MoreHorizontal className="size-4" />
            </button>
            <button type="button" className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-raised px-3 text-[0.875rem] text-fg hover:bg-[#2e2e30]">
              {p.answers}
              <ArrowUpRight className="size-3.5 text-muted" />
            </button>
          </div>
        </div>
        <div className="mt-[1.1875rem] flex items-center justify-between">
          <PillTabs tabs={p.ranges.map((t) => ({ id: t, label: t }))} defaultValue={p.range} aria-label="Range" className="[&_button]:h-[1.8125rem] [&_button]:rounded-md [&_button]:px-2.5 [&_button]:text-[0.875rem]" />
          <div className="flex items-center gap-2">
            {p.filters.map((f, i) => (
              <button key={f} type="button" className={cn(pill, "bg-surface")}>
                {i === 0 ? <Tag /> : i === 1 ? <Hash /> : <Layers />}
                {f}
                <ChevronDown className="!size-3.5" />
              </button>
            ))}
          </div>
        </div>
        <div className="mt-4 flex min-h-0 flex-1 overflow-hidden rounded-xl bg-surface">
          <div className="relative flex min-w-0 flex-1">
            <button type="button" className={cn(pill, "absolute left-3 top-3 z-10 h-[1.8125rem] bg-raised")}>
              {p.chartConfig}
              <ChevronDown className="!size-3.5" />
            </button>
            <RegionMap tints={p.tints} legend={p.legend} />
          </div>
          <aside className="flex w-[22.5625rem] shrink-0 flex-col border-l border-line px-[0.9375rem] pt-[0.9375rem]">
            <div role="tablist" aria-label="Metric" className="flex h-[1.8125rem] items-center justify-between">
              {p.metrics.map((m) => (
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
            <div className="mt-[1.3125rem] flex items-center justify-between px-2 text-[0.65625rem] uppercase tracking-[0.06em] text-[#909096]">
              <span>{p.regionHeader}</span>
              <span>{col}</span>
            </div>
            <ul className="mt-2 min-h-0 flex-1 overflow-hidden">
              {p.rows.map((r) => {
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
