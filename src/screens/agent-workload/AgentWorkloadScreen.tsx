/**
 * Screen: workload overview: today's numbers, per-agent activity heatmap and the agents table.
 * Wiring: `shell` (sidebar), `onTogglePanel`, `labels`, root `className` / HTML attributes.
 * Reuses: _shared/agent-app (AgentApp, StatusTag), lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { PanelRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { AgentApp, StatusTag, type AgentNavGroup } from "../_shared/agent-app";
import type { ScreenShell } from "../_layouts";

export interface WorkloadAgent {
  id: string;
  name: string;
  icon: ReactNode;
  /** Label next to the name ("1h at limit"). */
  note?: string;
  /** Per-slot load 0-1 (-1 = no data yet). */
  heat: number[];
  now: number;
  peak: number;
  peakAt: string;
  runs: number;
}
/** UI text of the workload screen that is not data. */
export interface AgentWorkloadLabels {
  /** Accessible name of the panel toggle in the header. */
  togglePanel: string;
  /** Accessible name of an agent's heatmap row, e.g. "Support agent load". */
  agentLoad: (name: string) => string;
  /** Shown instead of the heatmap rows and the table rows when `agents` is empty. */
  noAgents: string;
}
const defaultLabels: AgentWorkloadLabels = {
  togglePanel: "Toggle panel",
  agentLoad: (name) => `${name} load`,
  noAgents: "No agents yet",
};

export interface AgentWorkloadScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** App wiring of the sidebar (navigation, search, user, translated text, `fluid`). Nav item ids are the English labels. */
  shell?: ScreenShell;
  /** Called when the panel toggle in the header is pressed. */
  onTogglePanel?: () => void;
  /** Override the screen's fixed text (aria-labels, empty state). */
  labels?: Partial<AgentWorkloadLabels>;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  todayTitle: string;
  today: { icon: ReactNode; label: string; value: string; hint: string }[];
  activityTitle: string;
  legend: { less: string; limit: string };
  hours: { label: string; at: number }[];
  /** Slot index of "now" and its label. */
  nowSlot: number;
  nowLabel: string;
  summary: string;
  expected: string;
  agentsTitle: string;
  columns: { now: string; peak: string; runs: string };
  agents: WorkloadAgent[];
}

const ramp = ["#1b1b1d", "#14304f", "#15508d", "#1a73cf", "#2b8cf0"];
const cell = (v: number) => (v < 0 ? "#1b1b1d" : ramp[Math.min(4, Math.round(v * 4))]!);

/** Workload screen. */
export function AgentWorkloadScreen({
  shell, onTogglePanel, labels, workspace, nav, activeNav, title, todayTitle, today, activityTitle, legend, hours, nowSlot, nowLabel,
  summary, expected, agentsTitle, columns, agents, ...rest
}: AgentWorkloadScreenProps) {
  const L = { ...defaultLabels, ...labels };
  const slots = Math.max(1, agents[0]?.heat.length ?? 0);
  return (
    <AgentApp
      {...rest}
      shell={shell}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      header={<span className="px-1 text-[0.875rem] font-medium text-fg">{title}</span>}
      headerActions={<button type="button" aria-label={L.togglePanel} onClick={onTogglePanel} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><PanelRight className="size-[1.125rem] stroke-[1.5]" /></button>}
      contentClassName="pb-8 pt-3 @max-[60rem]/main:px-4"
    >
      <div className="mx-auto w-full max-w-[57.6875rem]">
        <div className="mb-2 text-[0.8125rem] text-muted">{todayTitle}</div>
        <div className="grid grid-cols-3 gap-3 @max-[50rem]/main:grid-cols-1">
          {today.map((t) => (
            <div key={t.label} className="h-[4.875rem] rounded-xl border border-line bg-surface px-3.5 py-3">
              <div className="flex items-center gap-1.5 text-[0.8125rem] text-muted [&_svg]:size-3.5">{t.icon}{t.label}</div>
              <div className="mt-1 flex items-baseline gap-2"><span className="text-[1.375rem] font-medium leading-7 text-fg">{t.value}</span><span className="text-[0.8125rem] text-muted">{t.hint}</span></div>
            </div>
          ))}
        </div>

        <div className="mb-2 mt-6 flex items-end justify-between @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-x-3 @max-[40rem]/main:gap-y-1"><span className="text-[0.8125rem] text-muted">{activityTitle}</span>
          <span className="flex items-center gap-1.5 text-[0.75rem] text-[#909096]">{legend.less}{ramp.slice(1).map((c) => <span key={c} className="size-2 rounded-[0.125rem]" style={{ background: c }} />)}{legend.limit}</span>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 pb-3.5 pt-4">
          <div className="flex flex-col gap-[0.3125rem]">
            {agents.length === 0 && <p className="text-[0.8125rem] text-muted">{L.noAgents}</p>}
            {agents.map((a) => (
              <div key={a.id} className="flex items-center gap-3">
                <span className="w-3 text-muted [&_svg]:size-3">{a.icon}</span>
                <div className="grid flex-1 gap-[0.1875rem]" style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }} role="img" aria-label={L.agentLoad(a.name)}>
                  {a.heat.map((v, i) => <span key={i} className="h-[0.6875rem] rounded-[0.125rem]" style={{ background: cell(v) }} />)}
                </div>
              </div>
            ))}
          </div>
          <div className="relative ml-[1.5rem] mt-2 h-[1.25rem] text-[0.75rem] text-[#909096] light:text-[#68686e]">
            {hours.map((h) => <span key={h.label} className="absolute top-0" style={{ left: `${(h.at / slots) * 100}%` }}>{h.label}</span>)}
            <span className="absolute -top-0.5 -translate-x-1/2 rounded-full bg-[#1a73cf] px-2 py-0.5 text-[0.75rem] text-white" style={{ left: `${((nowSlot + 0.5) / slots) * 100}%` }}>{nowLabel}</span>
          </div>
          <div className="mt-2 flex justify-between text-[0.8125rem] text-muted @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-x-3"><span>{summary}</span><span>{expected}</span></div>
        </div>

        <div className="mb-2 mt-6 text-[0.8125rem] text-muted">{agentsTitle}</div>
        <div className="rounded-xl border border-line bg-surface px-4 pb-2 pt-3">
          <div className="flex items-center text-[0.78125rem] text-muted @max-[40rem]/main:hidden">
            <span className="flex-1" /><span className="w-[5.5rem] text-right">{columns.now}</span><span className="w-[5.25rem] text-right">{columns.peak}</span><span className="w-[4rem] text-right">{columns.runs}</span>
          </div>
          {agents.length === 0 && <p className="py-3 text-[0.8125rem] text-muted">{L.noAgents}</p>}
          {agents.map((a) => (
            <div key={a.id} className="flex h-[2.6875rem] items-center gap-2 text-[0.875rem] text-fg @max-[40rem]/main:h-auto @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-y-1 @max-[40rem]/main:py-2">
              <span className="text-muted [&_svg]:size-3.5">{a.icon}</span>
              <span>{a.name}</span>
              {a.note && <StatusTag tone="neutral" className="text-info">{a.note}</StatusTag>}
              <span className="flex-1" />
              <span className="mr-4 h-1 w-[9.125rem] overflow-hidden rounded-full bg-raised @max-[40rem]/main:order-last @max-[40rem]/main:mr-0 @max-[40rem]/main:w-full">
                <span className={cn("block h-full rounded-full", a.now > 85 ? "bg-[#2b8cf0]" : "bg-[#2b8cf0]")} style={{ width: `${a.now}%` }} />
              </span>
              <span data-label={columns.now} className="w-[2.75rem] text-right tabular-nums @max-[40rem]/main:before:mr-1 @max-[40rem]/main:before:text-[0.6875rem] @max-[40rem]/main:before:uppercase @max-[40rem]/main:before:tracking-wider @max-[40rem]/main:before:text-[#909096] @max-[40rem]/main:before:content-[attr(data-label)] @max-[40rem]/main:w-auto">{a.now} %</span>
              <span data-label={columns.peak} className="w-[4rem] text-right tabular-nums text-muted @max-[40rem]/main:before:mr-1 @max-[40rem]/main:before:text-[0.6875rem] @max-[40rem]/main:before:uppercase @max-[40rem]/main:before:tracking-wider @max-[40rem]/main:before:text-[#909096] @max-[40rem]/main:before:content-[attr(data-label)] @max-[40rem]/main:w-auto">{a.peakAt}</span>
              <span data-label={columns.runs} className="w-[4rem] text-right tabular-nums @max-[40rem]/main:before:mr-1 @max-[40rem]/main:before:text-[0.6875rem] @max-[40rem]/main:before:uppercase @max-[40rem]/main:before:tracking-wider @max-[40rem]/main:before:text-[#909096] @max-[40rem]/main:before:content-[attr(data-label)] @max-[40rem]/main:w-auto">{a.runs}</span>
            </div>
          ))}
        </div>
      </div>
    </AgentApp>
  );
}
