/**
 * Screen: agent analytics, "Models" tab (Northwind). Underlined tabs, range pills, four KPI tiles, a multi-series
 * tokens-by-model area chart (hand-written SVG) and a per-model table with delta + share bars.
 * Reuses: screens/_shared/{agent-frame,agent-bits}, @/components/button, lucide-react.
 */
import { useId, type HTMLAttributes, type ReactNode } from "react";
import { ArrowUpRight, ChevronDown, Download, Settings } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { AgentFrame, navSection, type AgentShell } from "../_shared/agent-frame";
import { PillTabs } from "../_shared/agent-bits";
import type { ShellProgress, ShellPromo } from "../app-shell/AppShellScreen";

export interface AnalyticsKpi {
  id: string;
  label: string;
  /** Right-hand icon. */
  icon: ReactNode;
  value: ReactNode;
  /** Green change text. */
  delta?: string;
}

export interface AnalyticsSeries {
  id: string;
  name: string;
  color: string;
  /** Values in the unit of the y axis, oldest first. */
  values: number[];
  /** Fill the area under the line. */
  area?: boolean;
}

export interface AnalyticsModelRow {
  id: string;
  name: string;
  vendor: string;
  icon: ReactNode;
  color: string;
  runs: string;
  runsDelta: string;
  /** 0-1 bar fill. */
  runsShare: number;
  tokens: string;
  tokensDelta: string;
  tokensShare: number;
  cost: string;
  success: string;
  lastUsed: string;
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentAnalyticsLabels {
  /** Export button. */
  export: string;
  /** "Runs" button. */
  runs: string;
  /** Settings button. */
  settings: string;
  /** Accessible name of the range group. */
  range: string;
}

const defaultLabels: AgentAnalyticsLabels = { export: "Export", runs: "Runs", settings: "Settings", range: "Range" };

export interface AgentAnalyticsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  agentName: string;
  tabs: string[];
  /** Tab shown at load (use `tab` to control it). */
  activeTab: string;
  /** Controlled active tab; `onTabChange` reports every change. */
  tab?: string;
  /** Called with the tab when the tab strip changes. */
  onTabChange?: (tab: string) => void;
  ranges: string[];
  /** Range shown at load (use `activeRange` to control it). */
  range: string;
  /** Controlled range; `onRangeChange` reports every change. */
  activeRange?: string;
  kpis: AnalyticsKpi[];
  chart: {
    title: string;
    total: string;
    delta: string;
    viewAll: string;
    series: AnalyticsSeries[];
    yMax: number;
    yTicks: { value: number; label: string }[];
    xLabels: string[];
  };
  table: { headers: { model: string; runs: string; tokens: string; cost: string; success: string; lastUsed: string }; rows: AnalyticsModelRow[] };
  /** Translated texts; English by default. */
  labels?: Partial<AgentAnalyticsLabels>;
  footer: { promo: ShellPromo; progress: ShellProgress };
  onRangeChange?: (r: string) => void;
  /** Called with the agent name when the agent switcher (top left) is pressed. */
  onAgentClick?: (agentName: string) => void;
  /** Called when the Settings button is pressed. */
  onSettings?: () => void;
  /** Called when the Export button is pressed. */
  onExport?: () => void;
  /** Called when the Runs button is pressed. */
  onOpenRuns?: () => void;
  /** Called when the chart's "view all" button is pressed. */
  onViewAll?: () => void;
}

const COLS =
  "grid-cols-[326px_240px_255px_65px_101px_1fr] @max-[70rem]/main:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_3.5rem_4.5rem_minmax(0,0.7fr)] @max-[56rem]/main:grid-cols-1";

function Chart({ c }: { c: AgentAnalyticsScreenProps["chart"] }) {
  const uid = useId();
  const W = 1000;
  const H = 296;
  const n = c.series[0]?.values.length ?? 0;
  const x = (i: number) => (n > 1 ? (i / (n - 1)) * W : 0);
  const y = (v: number) => H - (v / c.yMax) * H;
  return (
    <div className="relative mt-3 flex">
      <div className="relative w-[2.75rem] shrink-0 text-[0.75rem] text-[#909096] light:text-[#68686e]" style={{ height: H }}>
        {c.yTicks.map((t) => (
          <span key={t.label} className="absolute right-3 -translate-y-1/2" style={{ top: y(t.value) }}>
            {t.label}
          </span>
        ))}
      </div>
      <div className="min-w-0 flex-1">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="block w-full overflow-visible" style={{ height: H }} role="img" aria-label={c.title}>
          <defs>
            {c.series.map((s) => (
              <linearGradient key={s.id} id={`${uid}-${s.id}`} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0" stopColor={s.color} stopOpacity="0.16" />
                <stop offset="1" stopColor={s.color} stopOpacity="0.02" />
              </linearGradient>
            ))}
          </defs>
          {c.yTicks.map((t) => (
            <line key={t.label} x1="0" x2={W} y1={y(t.value)} y2={y(t.value)} stroke="#ffffff" strokeOpacity="0.05" vectorEffect="non-scaling-stroke" />
          ))}
          {c.series.map((s) => {
            const pts = s.values.map((v, i) => `${x(i)},${y(v)}`);
            return (
              <g key={s.id}>
                {s.area && <path d={`M0,${H} L${pts.join(" L")} L${W},${H} Z`} fill={`url(#${uid}-${s.id})`} />}
                <polyline points={pts.join(" ")} fill="none" stroke={s.color} strokeWidth="1.5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
              </g>
            );
          })}
        </svg>
        <div className="mt-2 flex justify-between text-[0.75rem] text-[#909096] light:text-[#68686e]">
          {c.xLabels.map((l) => (
            <span key={l}>{l}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Agent analytics, Models tab. */
export function AgentAnalyticsScreen({
  shell, agentName, tabs, activeTab, tab, onTabChange, ranges, range: rangeProp, activeRange, kpis, chart, table: tableProp, labels: labelsProp, footer, onRangeChange, onAgentClick, onSettings, onExport, onOpenRuns, onViewAll, ...rest
}: AgentAnalyticsScreenProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const [range, setRange] = useControllableState<string>({ value: activeRange, defaultValue: rangeProp });
  return (
    <AgentFrame
      {...rest}
      shell={shell}
      brand="Northwind"
      activeId="Model usage"
      nav={[navSection("a", ["Overview", "Agents", "Model usage", "Runs", "Tools"])]}
      footer={footer}
      contentClassName="overflow-y-auto"
    >
      <div className="px-[1.875rem] pb-6 pt-6 @max-[34rem]/main:px-4">
        <button type="button" onClick={() => onAgentClick?.(agentName)} className="inline-flex items-center gap-1.5 text-[1rem] font-medium text-fg hover:text-muted">
          {agentName}
          <ChevronDown className="size-4 text-muted" />
        </button>
        <div className="mt-4 flex items-end justify-between border-b border-line @max-[40rem]/main:flex-wrap">
          <PillTabs variant="underline" tabs={tabs.map((t) => ({ id: t, label: t }))} value={tab} defaultValue={activeTab} onValueChange={onTabChange} aria-label={agentName} className="@max-[40rem]/main:flex-wrap" />
          <button type="button" onClick={onSettings} className="mb-1.5 inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.875rem] text-muted hover:bg-white/[0.04] hover:text-fg">
            <Settings className="size-4 stroke-[1.5]" />
            {labels.settings}
          </button>
        </div>
        <div className="mt-4 flex items-center justify-between @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-2">
          <div role="group" aria-label={labels.range} className="flex gap-1 @max-[40rem]/main:flex-wrap">
            {ranges.map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={r === range}
                onClick={() => {
                  setRange(r);
                  onRangeChange?.(r);
                }}
                className={cn("h-7 rounded-md px-2.5 text-[0.875rem] transition-colors hover:text-fg", r === range ? "bg-raised text-fg" : "text-muted")}
              >
                {r}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <Button variant="secondary" size="sm" leadingIcon={<Download />} onClick={onExport}>
              {labels.export}
            </Button>
            <Button variant="secondary" size="sm" trailingIcon={<ArrowUpRight />} onClick={onOpenRuns}>
              {labels.runs}
            </Button>
          </div>
        </div>
        <div className="mt-[1.375rem] grid grid-cols-4 gap-2.5 @max-[48rem]/main:grid-cols-2 @max-[26rem]/main:grid-cols-1">
          {kpis.map((k) => (
            <div key={k.id} className="h-[4.375rem] rounded-xl border border-line bg-surface px-3.5 py-2.5">
              <div className="flex items-center justify-between text-[0.8125rem] text-muted">
                {k.label}
                <span className="[&_svg]:size-4 [&_svg]:stroke-[1.5]">{k.icon}</span>
              </div>
              <div className="mt-1 flex items-center gap-2 text-[1.0625rem] font-medium text-fg">
                {k.value}
                {k.delta && <span className="text-[0.8125rem] font-normal text-success">{k.delta}</span>}
              </div>
            </div>
          ))}
        </div>
        <section className="mt-5 rounded-xl border border-line bg-surface px-4 pb-3 pt-[0.875rem]">
          <div className="flex items-start justify-between @max-[26rem]/main:flex-wrap">
            <div>
              <div className="text-[0.875rem] text-fg">{chart.title}</div>
              <div className="mt-0.5 flex items-baseline gap-2 text-[1.0625rem] font-medium text-fg">
                {chart.total}
                <span className="text-[0.8125rem] font-normal text-success">{chart.delta}</span>
              </div>
            </div>
            <button type="button" onClick={onViewAll} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[0.875rem] text-fg hover:bg-white/[0.05]">
              {chart.viewAll}
              <ArrowUpRight className="size-3.5 text-muted" />
            </button>
          </div>
          <ul className="mt-[1.0625rem] flex flex-wrap gap-x-4 text-[0.8125rem] text-muted">
            {chart.series.map((s) => (
              <li key={s.id} className="flex items-center gap-1.5">
                <span className="size-2 rounded-[0.1875rem]" style={{ background: s.color }} />
                {s.name}
              </li>
            ))}
          </ul>
          <Chart c={chart} />
          <div role="table" className="mt-3">
            <div role="row" className={cn("grid h-9 items-center text-[0.8125rem] text-[#909096] light:text-[#68686e] @max-[56rem]/main:hidden", COLS)}>
              <span role="columnheader">{tableProp.headers.model}</span>
              <span role="columnheader">{tableProp.headers.runs}</span>
              <span role="columnheader">{tableProp.headers.tokens}</span>
              <span role="columnheader" className="text-right">{tableProp.headers.cost}</span>
              <span role="columnheader" className="text-right">{tableProp.headers.success}</span>
              <span role="columnheader" className="pl-5">{tableProp.headers.lastUsed}</span>
            </div>
            {tableProp.rows.map((r) => (
              <div key={r.id} role="row" className={cn("grid h-[2.875rem] items-center border-t border-line text-[0.875rem] text-fg hover:bg-white/[0.02] @max-[56rem]/main:h-auto @max-[56rem]/main:gap-y-1 @max-[56rem]/main:py-3", COLS)}>
                <span role="cell" className="flex items-center gap-2 [&_svg]:size-[1.125rem] @max-[56rem]/main:flex-wrap">
                  {r.icon}
                  {r.name}
                  <span className="text-[0.8125rem] text-[#909096] light:text-[#68686e]">{r.vendor}</span>
                </span>
                <span role="cell" data-label={tableProp.headers.runs} className="flex items-center gap-2 pr-[1.5625rem] @max-[56rem]/main:flex-wrap @max-[56rem]/main:pr-0 @max-[56rem]/main:before:w-20 @max-[56rem]/main:before:shrink-0 @max-[56rem]/main:before:text-[0.8125rem] @max-[56rem]/main:before:text-[#909096] @max-[56rem]/main:before:content-[attr(data-label)]">
                  {r.runs}
                  <Delta v={r.runsDelta} />
                  <Bar color={r.color} share={r.runsShare} />
                </span>
                <span role="cell" data-label={tableProp.headers.tokens} className="flex items-center gap-2 pr-[1.5625rem] @max-[56rem]/main:flex-wrap @max-[56rem]/main:pr-0 @max-[56rem]/main:before:w-20 @max-[56rem]/main:before:shrink-0 @max-[56rem]/main:before:text-[0.8125rem] @max-[56rem]/main:before:text-[#909096] @max-[56rem]/main:before:content-[attr(data-label)]">
                  {r.tokens}
                  <Delta v={r.tokensDelta} />
                  <Bar color={r.color} share={r.tokensShare} />
                </span>
                <span role="cell" data-label={tableProp.headers.cost} className="text-right @max-[56rem]/main:text-left @max-[56rem]/main:before:inline-block @max-[56rem]/main:before:w-20 @max-[56rem]/main:before:text-[0.8125rem] @max-[56rem]/main:before:text-[#909096] @max-[56rem]/main:before:content-[attr(data-label)]">{r.cost}</span>
                <span role="cell" data-label={tableProp.headers.success} className="text-right @max-[56rem]/main:text-left @max-[56rem]/main:before:inline-block @max-[56rem]/main:before:w-20 @max-[56rem]/main:before:text-[0.8125rem] @max-[56rem]/main:before:text-[#909096] @max-[56rem]/main:before:content-[attr(data-label)]">{r.success}</span>
                <span role="cell" data-label={tableProp.headers.lastUsed} className="pl-5 text-muted @max-[56rem]/main:pl-0 @max-[56rem]/main:before:inline-block @max-[56rem]/main:before:w-20 @max-[56rem]/main:before:text-[0.8125rem] @max-[56rem]/main:before:text-[#909096] @max-[56rem]/main:before:content-[attr(data-label)]">{r.lastUsed}</span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AgentFrame>
  );
}

function Delta({ v }: { v: string }) {
  return <span className={cn("text-[0.875rem]", v.startsWith("−") || v.startsWith("-") ? "text-danger" : "text-success")}>{v}</span>;
}

function Bar({ color, share }: { color: string; share: number }) {
  return (
    <span className="ml-auto h-[0.1875rem] w-[7.5rem] shrink-0 overflow-hidden @max-[70rem]/main:w-14 rounded-full bg-raised">
      <span className="block h-full rounded-full" style={{ width: `${share * 100}%`, background: color }} />
    </span>
  );
}
