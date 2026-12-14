/**
 * Screen: monthly spend (chart, breakdown by project/model, things worth a look) with a project panel.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, SectionLabel, ColorDot), @/components/{segmented-control,button}, lucide-react.
 */
import { useId, type HTMLAttributes, type ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { SegmentedControl } from "@/components/segmented-control";
import { useControllableState } from "@/lib/use-controllable-state";
import { AgentApp, AsideBar, ColorDot, SectionLabel, type AgentNavGroup } from "../_shared/agent-app";
import type { ScreenShell } from "../_layouts";

export interface UsageBreakdownRow {
  id: string;
  name: string;
  color: string;
  /** 0-1 share of the longest bar. */
  bar: number;
  cost: string;
  share: string;
  /** "↑24%" */
  change: string;
  up: boolean;
}
export interface UsageNote {
  id: string;
  icon: ReactNode;
  title: string;
  text: string;
  badge: string;
  open: string;
}
/** Fixed text of the screen (accessible names); English by default. */
export interface AgentUsageLabels {
  /** Accessible name of the spend chart. */
  spendChart: string;
  /** Accessible name of the detail tab's close "x". */
  closeTab: string;
  /** Accessible name of the panel toggle. */
  togglePanel: string;
}
const defaultLabels: AgentUsageLabels = { spendChart: "Spend over the month", closeTab: "Close tab", togglePanel: "Toggle panel" };

export interface AgentUsageScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. Nav item ids are the English labels. */
  shell?: ScreenShell;
  /** Translated fixed text. */
  labels?: Partial<AgentUsageLabels>;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  period: string;
  spentTitle: string;
  spent: string;
  budgetText: string;
  budgetPct: string;
  delta: string;
  onTrack: string;
  budgetLabel: string;
  /** y 0-100 (top = high). Points up to `today`, then dashed projection. */
  spendLine: [number, number][];
  projection: [number, number][];
  xLabels: string[];
  stats: { label: string; value: string }[];
  whereTitle: string;
  views: { value: string; label: string }[];
  rows: UsageBreakdownRow[];
  lookTitle: string;
  notes: UsageNote[];
  detail: {
    tab: string;
    color: string;
    spent: string;
    of: string;
    change: string;
    dayTitle: string;
    days: number[];
    range: string;
    costTitle: string;
    costs: { name: string; runs: string; cost: string }[];
  };
  /** Selected breakdown view (controlled), a `views[].value`. */
  view?: string;
  /** Initial view when uncontrolled; the first view by default. */
  defaultView?: string;
  /** Called with the view value when it changes. */
  onViewChange?: (view: string) => void;
  /** Called with the row id when a breakdown row is pressed. */
  onSelectRow?: (id: string, row: UsageBreakdownRow) => void;
  /** Called with the note id when a "things worth a look" note's open button is pressed. */
  onOpenNote?: (id: string, note: UsageNote) => void;
  /** Called when the detail tab's close "x" is pressed; without it the "x" stays a plain glyph. */
  onCloseDetail?: () => void;
  /** Called when the panel toggle is pressed. */
  onTogglePanel?: () => void;
}

function SpendChart(p: Pick<AgentUsageScreenProps, "spendLine" | "projection" | "xLabels" | "budgetLabel"> & { label: string }) {
  const fillId = `fill-${useId().replace(/:/g, "")}`;
  const X = (x: number) => 8 + x * 6.4;
  const Y = (y: number) => 10 + (100 - y) * 1.1;
  const pts = p.spendLine.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");
  const last = p.spendLine[p.spendLine.length - 1] ?? ([0, 0] as [number, number]);
  const proj = [last, ...p.projection].map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");
  return (
    <div className="relative">
      <svg viewBox="0 0 660 130" className="h-[11.875rem] w-full @max-[40rem]/main:h-auto" role="img" aria-label={p.label}>
        <defs>
          <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#4c9eeb" stopOpacity=".22" /><stop offset="1" stopColor="#4c9eeb" stopOpacity="0" /></linearGradient>
        </defs>
        <polygon points={`${X(0)},120 ${pts} ${X(last[0])},120`} fill={`url(#${fillId})`} />
        <line x1="8" x2="652" y1="22" y2="22" stroke="rgb(255 255 255 / .14)" strokeDasharray="2 4" />
        <polyline points={pts} fill="none" stroke="#4c9eeb" strokeWidth="1.5" />
        <polyline points={proj} fill="none" stroke="#4c9eeb" strokeWidth="1.2" strokeDasharray="3 3" opacity=".7" />
        <line x1={X(last[0])} x2={X(last[0])} y1={Y(last[1])} y2="120" stroke="rgb(255 255 255 / .2)" strokeDasharray="2 3" />
        <circle cx={X(last[0])} cy={Y(last[1])} r="3.2" fill="#18181a" stroke="#4c9eeb" strokeWidth="1.5" />
      </svg>
      <span className="absolute right-0 top-0 text-[0.75rem] text-muted">{p.budgetLabel}</span>
      <div className="flex justify-between text-[0.75rem] text-[#909096] light:text-[#68686e]">{p.xLabels.map((l) => <span key={l}>{l}</span>)}</div>
    </div>
  );
}

/** Usage screen. */
export function AgentUsageScreen({
  shell, labels, workspace, nav, activeNav, title, period, spentTitle, spent, budgetText, budgetPct, delta, onTrack, budgetLabel, spendLine, projection, xLabels,
  stats, whereTitle, views, rows, lookTitle, notes, detail, view: viewProp, defaultView, onViewChange, onSelectRow, onOpenNote, onCloseDetail, onTogglePanel, ...rest
}: AgentUsageScreenProps) {
  const t = { ...defaultLabels, ...labels };
  const [view, setView] = useControllableState({ value: viewProp, defaultValue: defaultView ?? views[0]?.value ?? "", onChange: onViewChange });
  const d = detail;
  const max = (d.days.length ? Math.max(...d.days) : 0) || 1;
  return (
    <AgentApp
      {...rest}
      shell={shell}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      asideWidth={389}
      header={<span className="px-1 text-[0.875rem] font-medium text-fg">{title} <span className="ml-1.5 font-normal text-muted">{period}</span></span>}
      contentClassName="px-[3.75rem] pb-6 pt-4 @max-[48rem]/main:px-4"
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.tab} icon={<ColorDot color={d.color} />} onClose={onCloseDetail} onTogglePanel={onTogglePanel} labels={{ closeTab: t.closeTab, togglePanel: t.togglePanel }} />
          <div className="min-h-0 flex-1 overflow-y-auto px-[1.1875rem] pb-4 pt-3">
            <div className="flex items-center gap-2 text-[1.0625rem] font-medium text-fg"><ColorDot color={d.color} />{d.tab}</div>
            <div className="mt-1 flex items-baseline gap-2"><span className="text-[1.625rem] font-medium leading-8 text-fg">{d.spent}</span><span className="text-[0.875rem] text-muted">{d.of}</span></div>
            <div className="text-[0.8125rem] text-warning">{d.change}</div>
            <SectionLabel className="mt-6">{d.dayTitle}</SectionLabel>
            <div className="mt-2 flex h-[4.75rem] items-end gap-[0.1875rem]">
              {d.days.map((v, i) => <span key={i} className="flex-1 rounded-[1.5px] bg-[#e08a45]" style={{ height: `${(v / max) * 100}%` }} />)}
              {Array.from({ length: Math.max(0, 30 - d.days.length) }, (_, i) => <span key={`f${i}`} className="h-px flex-1 bg-white/10" />)}
            </div>
            <div className="mt-1 text-[0.75rem] text-[#909096] light:text-[#68686e]">{d.range}</div>
            <SectionLabel className="mt-5">{d.costTitle}</SectionLabel>
            <ul className="mt-1">
              {d.costs.map((c) => (
                <li key={c.name} className="flex items-center justify-between rounded-lg px-2 py-2 hover:bg-white/[0.03]">
                  <div><div className="text-[0.875rem] leading-5 text-fg">{c.name}</div><div className="text-[0.78125rem] text-muted">{c.runs}</div></div>
                  <span className="text-[0.875rem] text-fg">{c.cost}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      }
    >
      <div className="rounded-xl border border-line bg-surface">
        <div className="px-4 pt-3.5">
          <div className="text-[0.8125rem] text-muted">{spentTitle}</div>
          <div className="mt-1 flex items-baseline gap-2 @max-[40rem]/main:flex-wrap">
            <span className="text-[1.75rem] font-medium leading-9 text-fg">{spent}</span>
            <span className="text-[0.8125rem] text-muted">{budgetText} · {budgetPct}</span>
            <span className="ml-1 inline-flex h-5 items-center rounded-[0.3125rem] bg-info-bg px-1.5 text-[0.75rem] text-info">{delta}</span>
          </div>
          <div className="text-[0.8125rem] text-muted">{onTrack}</div>
          <div className="mt-2"><SpendChart spendLine={spendLine} projection={projection} xLabels={xLabels} budgetLabel={budgetLabel} label={t.spendChart} /></div>
        </div>
        <div className="grid grid-cols-4 border-t border-line @max-[40rem]/main:grid-cols-2">
          {stats.map((s) => (
            <div key={s.label} className="border-l border-line px-4 py-3 first:border-l-0 @max-[40rem]/main:odd:border-l-0 @max-[40rem]/main:nth-[n+3]:border-t"><div className="text-[0.78125rem] text-muted">{s.label}</div><div className="text-[0.9375rem] font-medium text-fg">{s.value}</div></div>
          ))}
        </div>
      </div>

      <div className="mb-2 mt-8 flex items-center justify-between px-1 @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-2">
        <span className="text-[0.875rem] text-muted">{whereTitle}</span>
        <SegmentedControl variant="track" options={views} value={view} onValueChange={setView} />
      </div>
      <div className="rounded-xl bg-surface p-1">
        {rows.map((r) => (
          <button key={r.id} type="button" onClick={() => onSelectRow?.(r.id, r)} className={cn("flex h-[2.875rem] w-full items-center gap-3 px-3.5 text-left text-[0.875rem] text-fg hover:bg-white/[0.03] rounded-lg @max-[40rem]/main:h-auto @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-x-2 @max-[40rem]/main:gap-y-1.5 @max-[40rem]/main:py-2")}>
            <ColorDot color={r.color} />
            <span className="w-[10rem] @max-[40rem]/main:w-auto @max-[40rem]/main:min-w-0 @max-[40rem]/main:flex-1">{r.name}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-raised @max-[40rem]/main:order-last @max-[40rem]/main:basis-full @max-[40rem]/main:flex-none"><span className="block h-full rounded-full" style={{ width: `${r.bar * 100}%`, background: r.color }} /></span>
            <span className="w-[4rem] text-right @max-[40rem]/main:w-auto">{r.cost}</span>
            <span className="w-9 text-right text-[0.78125rem] text-muted @max-[40rem]/main:w-auto">{r.share}</span>
            <span className={cn("w-12 text-right text-[0.78125rem]", r.up ? "text-warning" : "text-muted", "@max-[40rem]/main:w-auto")}>{r.change}</span>
            <ChevronRight className="size-3.5 text-[#909096]" />
          </button>
        ))}
      </div>

      <div className="mb-2 mt-7 px-1 text-[0.875rem] text-muted">{lookTitle}</div>
      <div>
        {notes.map((n, i) => (
          <div key={n.id} className={cn("flex items-center gap-3 px-3 py-2.5", i > 0 && "mt-0.5")}>
            <span className="inline-flex size-7 items-center justify-center rounded-md bg-raised text-muted [&_svg]:size-4">{n.icon}</span>
            <div className="min-w-0 flex-1"><div className="text-[0.875rem] leading-5 text-fg">{n.title}</div><div className="truncate text-[0.8125rem] leading-5 text-muted">{n.text}</div></div>
            <span className="inline-flex h-5 items-center rounded-[0.3125rem] bg-warning-bg px-1.5 text-[0.75rem] text-warning">{n.badge}</span>
            <button type="button" onClick={() => onOpenNote?.(n.id, n)} className="h-7 rounded-md border border-line px-2.5 text-[0.8125rem] text-fg hover:bg-raised">{n.open}</button>
          </div>
        ))}
      </div>
    </AgentApp>
  );
}
