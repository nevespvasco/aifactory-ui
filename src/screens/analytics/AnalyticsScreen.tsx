/**
 * Screen: revenue analytics dashboard (Acme). KPI tiles with bar decoration, a four-line revenue chart, a breakdown
 * list with sparklines, top-products bars and two comparison charts.
 * Reuses: screens/_shared/{product-app,product-charts}, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Calendar, ChevronDown, Download } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { ScreenBreadcrumb, type ScreenCrumb, type ScreenShell } from "../_layouts";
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
/** A header button of the screen: optional text override, click handler and disabled state. */
export interface AnalyticsAction {
  /** Replaces the text from `labels`. */
  label?: string;
  /** Called when the button is pressed. */
  onClick?: () => void;
  /** Disables the button. */
  disabled?: boolean;
}
/** Fixed words of the screen. `range`, `export` and `save` are the three header buttons. */
export interface AnalyticsLabels {
  range: string;
  export: string;
  save: string;
  /** Accessible name of the breadcrumb. */
  breadcrumb: string;
}
const defaultLabels: AnalyticsLabels = { range: "", export: "", save: "", breadcrumb: "Breadcrumb" };

export interface AnalyticsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translated labels, `fluid`. */
  shell?: ScreenShell;
  /** Extra classes for the scrolling content area (added to `overflow-hidden`). */
  contentClassName?: string;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  footer?: ProductFooter;
  /** Breadcrumb trail, last item is the current page; plain strings are used as id and label. */
  crumbs: readonly (string | ScreenCrumb)[];
  /** Called with the crumb id and the crumb when a crumb before the last is pressed. Without it they stay plain text. */
  onCrumbSelect?: (id: string, crumb: ScreenCrumb) => void;
  /** Header button texts (`range`, `export`, `save` are required) and the breadcrumb name. */
  labels: Pick<AnalyticsLabels, "range" | "export" | "save"> & Partial<AnalyticsLabels>;
  /** Header buttons: text override, click handler, disabled. */
  actions?: { range?: AnalyticsAction; export?: AnalyticsAction; save?: AnalyticsAction };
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

export function ChartCard({ c, height, className, children }: { c: AnalyticsChartData; height: number; className?: string; children?: ReactNode }) {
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

export function AnalyticsKpiTile({ k }: { k: RevenueKpi }) {
  return (
    <div className={cn(card, "flex h-[7.1875rem] flex-col px-[1.125rem] pt-4")}>
      <div className="text-[0.875rem] leading-5 text-fg-soft">{k.label}</div>
      <div className="text-[1.6875rem] font-medium leading-8 tracking-[-0.01em] text-fg">{k.value}</div>
      <div className="flex items-end justify-between pb-4">
        <DeltaBadge down={k.down}>{k.delta}</DeltaBadge>
        <Sparkbars values={k.bars} className="h-[1.625rem]" />
      </div>
    </div>
  );
}

export function BreakdownCard({ breakdown, className }: { breakdown: AnalyticsScreenProps["breakdown"]; className?: string }) {
  return (
    <section className={cn(card, "px-[0.625rem] pt-[0.875rem]", className)}>
      <div className="px-2 text-[0.875rem] leading-5 text-fg-soft">{breakdown.title}</div>
      <ul className="mt-3">
        {breakdown.rows.map((r) => (
          <li key={r.id} className={cn("flex h-10 items-center justify-between rounded-lg px-2 text-[0.875rem]", r.shaded && "bg-white/[0.03]")}>
            <span className="min-w-0 truncate text-fg-soft">{r.label}</span>
            <span className="flex shrink-0 items-center gap-3">
              <span className="tabular-nums text-fg">{r.value}</span>
              {r.spark ? <Sparkline values={r.spark.values} color={r.spark.color} width={42} height={18} /> : <span className="h-px w-[2.625rem] bg-line-strong" />}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ProductBarsCard({ products, className }: { products: AnalyticsScreenProps["products"]; className?: string }) {
  return (
    <section className={cn(card, "px-[1.125rem] pt-[1.125rem]", className)}>
      <div className="text-[0.875rem] leading-5 text-muted">{products.title}</div>
      <ul className="mt-3 flex flex-col">
        {products.rows.map((r) => (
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
  );
}

export interface AnalyticsBodyProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** Replaces the header row (breadcrumb, filters, buttons of the app). */
  header?: ReactNode;
  kpis?: RevenueKpi[];
  /** Main chart, beside the breakdown. */
  main?: AnalyticsChartData;
  breakdown?: AnalyticsScreenProps["breakdown"];
  products?: AnalyticsScreenProps["products"];
  /** Small charts, drawn in a row (two or three). */
  charts?: AnalyticsChartData[];
  /** Height of the main chart in native px. Default 190. */
  mainHeight?: number;
}

/**
 * Analytics dashboard without the product sidebar: every section is optional and sizes follow the width of the parent,
 * so the app can show its own numbers (KPI tiles, one main chart with a breakdown, bars, small charts).
 */
export function AnalyticsBody({ header, kpis, main, breakdown, products, charts, mainHeight = 190, className, ...rest }: AnalyticsBodyProps) {
  return (
    <div {...rest} className={cn("@container/main flex min-w-0 flex-col gap-3", className)}>
      {header}
      {kpis && kpis.length > 0 && (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr))]">{kpis.map((k) => <AnalyticsKpiTile key={k.id} k={k} />)}</div>
      )}
      {(main || breakdown) && (
        <div className={cn("grid gap-3", main && breakdown ? "[grid-template-columns:repeat(auto-fit,minmax(min(100%,22rem),1fr))] @min-[64rem]/main:grid-cols-[minmax(0,2.2fr)_minmax(0,1fr)]" : "grid-cols-1")}>
          {main && <ChartCard c={main} height={mainHeight} />}
          {breakdown && <BreakdownCard breakdown={breakdown} />}
        </div>
      )}
      {((products && products.rows.length > 0) || (charts && charts.length > 0)) && (
        <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
          {products && products.rows.length > 0 && <ProductBarsCard products={products} />}
          {charts?.map((c) => <ChartCard key={c.title} c={c} height={160} />)}
        </div>
      )}
    </div>
  );
}

/** Revenue analytics dashboard. */
export function AnalyticsScreen({
  shell,
  workspace,
  nav,
  active,
  footer,
  crumbs,
  onCrumbSelect,
  labels,
  actions,
  kpis,
  channels,
  breakdown,
  products,
  sessions,
  aov,
  contentClassName,
  ...rest
}: AnalyticsScreenProps) {
  const t = { ...defaultLabels, ...labels };
  return (
    <ProductApp shell={shell} workspace={workspace} nav={nav} active={active} footer={footer} contentClassName={cn("overflow-hidden", contentClassName)} {...rest}>
      <div className="flex h-full flex-col @max-[70rem]/main:overflow-y-auto">
        <header className="flex h-[3.25rem] shrink-0 items-center justify-between pl-[1.4375rem] pr-3 @max-[44rem]/main:h-auto @max-[44rem]/main:flex-wrap @max-[44rem]/main:gap-y-1 @max-[44rem]/main:py-2">
          <ScreenBreadcrumb items={crumbs} onSelect={onCrumbSelect} label={t.breadcrumb} className="text-muted" />
          <div className="flex items-center gap-1.5 @max-[44rem]/main:flex-wrap">
            <Button variant="ghost" size="sm" className="h-[1.625rem] gap-1.5 text-[0.8125rem]" leadingIcon={<Calendar />} trailingIcon={<ChevronDown className="!size-4" />} onClick={actions?.range?.onClick} disabled={actions?.range?.disabled}>
              {actions?.range?.label ?? t.range}
            </Button>
            <Button variant="secondary" size="sm" className="h-[1.625rem] text-[0.8125rem]" leadingIcon={<Download className="!size-3.5" />} onClick={actions?.export?.onClick} disabled={actions?.export?.disabled}>
              {actions?.export?.label ?? t.export}
            </Button>
            <Button variant="primary" size="sm" className="h-[1.625rem] text-[0.8125rem]" onClick={actions?.save?.onClick} disabled={actions?.save?.disabled}>
              {actions?.save?.label ?? t.save}
            </Button>
          </div>
        </header>
        <div className="flex min-h-0 flex-1 flex-col gap-3 px-[1.0625rem] pb-[0.5625rem] @max-[70rem]/main:flex-none">
          <div className="grid grid-cols-4 gap-3 @max-[56rem]/main:grid-cols-[repeat(auto-fit,minmax(min(100%,13rem),1fr))]">
            {kpis.map((k) => <AnalyticsKpiTile key={k.id} k={k} />)}
          </div>
          <div className="grid h-[23.9375rem] grid-cols-[821px_1fr] gap-3 @max-[70rem]/main:h-auto @max-[70rem]/main:grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))]">
            <ChartCard c={channels} height={190} className="h-full" />
            <BreakdownCard breakdown={breakdown} />
          </div>
          <div className="grid min-h-0 flex-1 grid-cols-[391px_390px_1fr] gap-3 @max-[70rem]/main:flex-none @max-[70rem]/main:grid-cols-[repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
            <ProductBarsCard products={products} />
            <ChartCard c={sessions} height={160} />
            <ChartCard c={aov} height={160} />
          </div>
        </div>
      </div>
    </ProductApp>
  );
}
