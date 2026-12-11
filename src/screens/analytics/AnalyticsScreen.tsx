/**
 * Screen: revenue analytics dashboard (Acme). KPI tiles with bar decoration, a four-line revenue chart, a breakdown
 * list with sparklines, top-products bars and two comparison charts.
 * Reuses: screens/_shared/{product-app,product-charts}, @/components/button, lucide-react.
 */
import type { ReactNode } from "react";
import { Calendar, ChevronDown, Download } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { ProductApp, type ProductFooter, type ProductNavGroup } from "../_shared/product-app";
import { DeltaBadge, LineChart, Sparkbars, Sparkline, type LineSeries } from "../_shared/product-charts";

export interface RevenueKpi {
  id: string;
  label: string;
  value: string;
  delta: string;
  /** Arrow points down. */
  down?: boolean;
  /** Bar decoration, 0-1 each. */
  bars: number[];
}
export interface AnalyticsChartData {
  title: string;
  value: string;
  delta: string;
  series: LineSeries[];
  yMax: number;
  yTicks: { value: number; label: string }[];
  xLabels: string[];
  footer: string;
}
export interface RevenueBreakdownRow {
  id: string;
  label: string;
  value: string;
  spark?: { values: number[]; color: string };
  /** Tinted row. */
  shaded?: boolean;
}
export interface ProductBar {
  id: string;
  label: string;
  value: string;
  /** 0-1 */
  share: number;
}
export interface AnalyticsScreenProps {
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  crumbs: [string, string];
  labels: { range: string; export: string; save: string };
  kpis: RevenueKpi[];
  channels: AnalyticsChartData;
  breakdown: { title: string; rows: RevenueBreakdownRow[] };
  products: { title: string; rows: ProductBar[] };
  sessions: AnalyticsChartData;
  aov: AnalyticsChartData;
}

const card = "rounded-xl bg-surface";

function Heading({ title, value, delta }: Pick<AnalyticsChartData, "title" | "value" | "delta">) {
  return (
    <>
      <div className="text-[0.875rem] leading-5 text-fg-soft">{title}</div>
      <div className="text-[1.6875rem] font-medium leading-9 tracking-[-0.01em] text-fg">{value}</div>
      <DeltaBadge className="mt-0.5">{delta}</DeltaBadge>
    </>
  );
}

function ChartCard({ c, height, className, children }: { c: AnalyticsChartData; height: number; className?: string; children?: ReactNode }) {
  return (
    <section className={cn(card, "flex min-w-0 flex-col", className)}>
      <div className="flex-1 px-[1.125rem] pt-[1.125rem]">
        <Heading title={c.title} value={c.value} delta={c.delta} />
        <LineChart className="mt-[0.875rem]" series={c.series} yMax={c.yMax} yTicks={c.yTicks} xLabels={c.xLabels} height={height} aria-label={c.title} />
        {children}
      </div>
      <div className="px-[1.125rem] py-3 text-[0.875rem] text-muted">{c.footer}</div>
    </section>
  );
}

/** Revenue analytics dashboard. */
export function AnalyticsScreen(p: AnalyticsScreenProps) {
  return (
    <ProductApp workspace={p.workspace} nav={p.nav} active={p.active} footer={p.footer} contentClassName="overflow-hidden">
      <div className="flex h-full flex-col">
        <header className="flex h-[3.25rem] shrink-0 items-center justify-between pl-[1.4375rem] pr-3">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-[0.875rem] text-muted">
            <span>{p.crumbs[0]}</span>
            <span className="text-faint">/</span>
            <span className="text-fg">{p.crumbs[1]}</span>
          </nav>
          <div className="flex items-center gap-1.5">
            <Button variant="ghost" size="sm" className="h-[1.625rem] gap-1.5 text-[0.8125rem]" leadingIcon={<Calendar />} trailingIcon={<ChevronDown className="!size-4" />}>
              {p.labels.range}
            </Button>
            <Button variant="secondary" size="sm" className="h-[1.625rem] text-[0.8125rem]" leadingIcon={<Download className="!size-3.5" />}>
              {p.labels.export}
            </Button>
            <Button variant="primary" size="sm" className="h-[1.625rem] text-[0.8125rem]">
              {p.labels.save}
            </Button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-[1.0625rem] pb-[0.5625rem]">
          <div className="grid grid-cols-4 gap-3">
            {p.kpis.map((k) => (
              <div key={k.id} className={cn(card, "flex h-[7.1875rem] flex-col px-[1.125rem] pt-4")}>
                <div className="text-[0.875rem] leading-5 text-fg-soft">{k.label}</div>
                <div className="text-[1.6875rem] font-medium leading-8 tracking-[-0.01em] text-fg">{k.value}</div>
                <div className="flex items-end justify-between pb-4">
                  <DeltaBadge down={k.down}>{k.delta}</DeltaBadge>
                  <Sparkbars values={k.bars} className="h-[1.625rem]" />
                </div>
              </div>
            ))}
          </div>
          <div className="grid h-[23.9375rem] grid-cols-[821px_1fr] gap-3">
            <ChartCard c={p.channels} height={190} className="h-full" />
            <section className={cn(card, "px-[0.625rem] pt-[0.875rem]")}>
              <div className="px-2 text-[0.875rem] leading-5 text-fg-soft">{p.breakdown.title}</div>
              <ul className="mt-3">
                {p.breakdown.rows.map((r) => (
                  <li key={r.id} className={cn("flex h-10 items-center justify-between rounded-lg px-2 text-[0.875rem]", r.shaded && "bg-white/[0.03]")}>
                    <span className="text-fg-soft">{r.label}</span>
                    <span className="flex items-center gap-3">
                      <span className="tabular-nums text-fg">{r.value}</span>
                      {r.spark ? <Sparkline values={r.spark.values} color={r.spark.color} width={42} height={18} /> : <span className="h-px w-[2.625rem] bg-line-strong" />}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-[391px_390px_1fr] gap-3">
            <section className={cn(card, "px-[1.125rem] pt-[1.125rem]")}>
              <div className="text-[0.875rem] leading-5 text-muted">{p.products.title}</div>
              <ul className="mt-3 flex flex-col">
                {p.products.rows.map((r) => (
                  <li key={r.id} className="h-12">
                    <div className="flex items-center justify-between text-[0.875rem]">
                      <span className="text-fg-soft">{r.label}</span>
                      <span className="tabular-nums text-fg">{r.value}</span>
                    </div>
                    <div className="mt-2.5 h-[0.3125rem] rounded-full bg-transparent">
                      <div className="h-full rounded-full bg-[#46a6ff]" style={{ width: `${r.share * 100}%` }} />
                    </div>
                  </li>
                ))}
              </ul>
            </section>
            <ChartCard c={p.sessions} height={160} />
            <ChartCard c={p.aov} height={160} />
          </div>
        </div>
      </div>
    </ProductApp>
  );
}
