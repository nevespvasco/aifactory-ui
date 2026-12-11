/**
 * Screen: workload overview: today's numbers, per-agent activity heatmap and the agents table.
 * Reuses: _shared/agent-app (AgentApp, StatusTag), lucide-react.
 */
import type { ReactNode } from "react";
import { PanelRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { AgentApp, StatusTag, type AgentNavGroup } from "../_shared/agent-app";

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
export interface AgentWorkloadScreenProps {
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
export function AgentWorkloadScreen(p: AgentWorkloadScreenProps) {
  const slots = p.agents[0]!.heat.length;
  return (
    <AgentApp
      workspace={p.workspace}
      nav={p.nav}
      activeId={p.activeNav}
      header={<span className="px-1 text-[0.875rem] font-medium text-fg">{p.title}</span>}
      headerActions={<button type="button" aria-label="Toggle panel" className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><PanelRight className="size-[1.125rem] stroke-[1.5]" /></button>}
      contentClassName="pb-8 pt-3"
    >
      <div className="mx-auto w-[57.6875rem]">
        <div className="mb-2 text-[0.8125rem] text-muted">{p.todayTitle}</div>
        <div className="grid grid-cols-3 gap-3">
          {p.today.map((t) => (
            <div key={t.label} className="h-[4.875rem] rounded-xl border border-line bg-surface px-3.5 py-3">
              <div className="flex items-center gap-1.5 text-[0.8125rem] text-muted [&_svg]:size-3.5">{t.icon}{t.label}</div>
              <div className="mt-1 flex items-baseline gap-2"><span className="text-[1.375rem] font-medium leading-7 text-fg">{t.value}</span><span className="text-[0.8125rem] text-muted">{t.hint}</span></div>
            </div>
          ))}
        </div>

        <div className="mb-2 mt-6 flex items-end justify-between"><span className="text-[0.8125rem] text-muted">{p.activityTitle}</span>
          <span className="flex items-center gap-1.5 text-[0.75rem] text-[#909096]">{p.legend.less}{ramp.slice(1).map((c) => <span key={c} className="size-2 rounded-[0.125rem]" style={{ background: c }} />)}{p.legend.limit}</span>
        </div>
        <div className="rounded-xl border border-line bg-surface px-4 pb-3.5 pt-4">
          <div className="flex flex-col gap-[0.3125rem]">
            {p.agents.map((a) => (
              <div key={a.id} className="flex items-center gap-3">
                <span className="w-3 text-muted [&_svg]:size-3">{a.icon}</span>
                <div className="grid flex-1 gap-[0.1875rem]" style={{ gridTemplateColumns: `repeat(${slots}, minmax(0, 1fr))` }} role="img" aria-label={`${a.name} load`}>
                  {a.heat.map((v, i) => <span key={i} className="h-[0.6875rem] rounded-[0.125rem]" style={{ background: cell(v) }} />)}
                </div>
              </div>
            ))}
          </div>
          <div className="relative ml-[1.5rem] mt-2 h-[1.25rem] text-[0.75rem] text-[#909096]">
            {p.hours.map((h) => <span key={h.label} className="absolute top-0" style={{ left: `${(h.at / slots) * 100}%` }}>{h.label}</span>)}
            <span className="absolute -top-0.5 -translate-x-1/2 rounded-full bg-[#1a73cf] px-2 py-0.5 text-[0.75rem] text-white" style={{ left: `${((p.nowSlot + 0.5) / slots) * 100}%` }}>{p.nowLabel}</span>
          </div>
          <div className="mt-2 flex justify-between text-[0.8125rem] text-muted"><span>{p.summary}</span><span>{p.expected}</span></div>
        </div>

        <div className="mb-2 mt-6 text-[0.8125rem] text-muted">{p.agentsTitle}</div>
        <div className="rounded-xl border border-line bg-surface px-4 pb-2 pt-3">
          <div className="flex items-center text-[0.78125rem] text-muted">
            <span className="flex-1" /><span className="w-[5.5rem] text-right">{p.columns.now}</span><span className="w-[5.25rem] text-right">{p.columns.peak}</span><span className="w-[4rem] text-right">{p.columns.runs}</span>
          </div>
          {p.agents.map((a) => (
            <div key={a.id} className="flex h-[2.6875rem] items-center gap-2 text-[0.875rem] text-fg">
              <span className="text-muted [&_svg]:size-3.5">{a.icon}</span>
              <span>{a.name}</span>
              {a.note && <StatusTag tone="neutral" className="text-info">{a.note}</StatusTag>}
              <span className="flex-1" />
              <span className="mr-4 h-1 w-[9.125rem] overflow-hidden rounded-full bg-raised">
                <span className={cn("block h-full rounded-full", a.now > 85 ? "bg-[#2b8cf0]" : "bg-[#2b8cf0]")} style={{ width: `${a.now}%` }} />
              </span>
              <span className="w-[2.75rem] text-right tabular-nums">{a.now} %</span>
              <span className="w-[4rem] text-right tabular-nums text-muted">{a.peakAt}</span>
              <span className="w-[4rem] text-right tabular-nums">{a.runs}</span>
            </div>
          ))}
        </div>
      </div>
    </AgentApp>
  );
}
