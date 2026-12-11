/**
 * Screen: agents list (card grid) + selected-agent panel.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, StatusTag, SectionLabel), @/components/{button,icon-button}, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { LayoutGrid, List, Plus, MessageSquare, PanelRight, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { AgentApp, AsideBar, SectionLabel, StatusTag, type AgentNavGroup, type TagTone } from "../_shared/agent-app";

export interface AgentCardData {
  id: string;
  name: string;
  role: string;
  icon: ReactNode;
  /** "Working" | "Idle" | "Paused". */
  status: string;
  statusTone: TagTone;
  /** "Access to 3 apps". */
  access: string;
  /** App marks. */
  apps: ReactNode[];
  model: string;
  modelIcon: ReactNode;
  runs: string;
  cost: string;
}
export interface AgentFilter {
  id: string;
  label: string;
  count?: number;
}
export interface AgentDetailData {
  name: string;
  role: string;
  icon: ReactNode;
  messageLabel: string;
  fields: { label: string; value: ReactNode }[];
  runsTitle: string;
  runsSummary: string;
  /** Bars 0-1. */
  bars: number[];
  /** Number of leading bars drawn dimmed. */
  dimBars?: number;
  chartAxis: { y: string[]; x: [string, string] };
  instructionsTitle: string;
  instructions: string;
  showAll: string;
  skillsTitle: string;
  skillsLink: string;
  skills: string[];
  canUseTitle: string;
  canUseLink: string;
  canUse: { label: string; icon: ReactNode }[];
  recentTitle: string;
  recent: { label: string; when: string; icon: ReactNode }[];
}
export interface AgentsScreenProps {
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  filters: AgentFilter[];
  newAgent: string;
  agents: AgentCardData[];
  /** Id of the card shown in the panel. */
  selectedId?: string;
  detail: AgentDetailData;
  onSelect?: (id: string) => void;
}

/** Agent directory with detail panel. */
export function AgentsScreen(p: AgentsScreenProps) {
  const [filter, setFilter] = useState(p.filters[0]!.id);
  const [grid, setGrid] = useState(true);
  const [sel, setSel] = useState(p.selectedId ?? p.agents[0]!.id);
  const d = p.detail;
  return (
    <AgentApp
      workspace={p.workspace}
      nav={p.nav}
      activeId={p.activeNav}
      asideWidth={369}
      header={
        <div role="tablist" className="flex items-center gap-1.5">
          {p.filters.map((f) => (
            <button
              key={f.id}
              role="tab"
              type="button"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "inline-flex h-[26px] items-center gap-1.5 rounded-md border px-2 text-[14px]",
                filter === f.id ? "border-line-strong bg-raised text-fg" : "border-transparent text-muted hover:bg-white/[0.04] hover:text-fg",
              )}
            >
              {f.label}
              {f.count !== undefined && <span className="text-[12px] text-[#909096]">{f.count}</span>}
            </button>
          ))}
        </div>
      }
      headerActions={
        <>
          <div className="mr-1 flex items-center gap-0.5 rounded-md bg-surface p-0.5">
            {[true, false].map((g) => (
              <button
                key={String(g)}
                type="button"
                aria-label={g ? "Grid view" : "List view"}
                aria-pressed={grid === g}
                onClick={() => setGrid(g)}
                className={cn("inline-flex size-6 items-center justify-center rounded-[5px] text-muted hover:text-fg", grid === g && "bg-raised text-fg")}
              >
                {g ? <LayoutGrid className="size-3.5" /> : <List className="size-3.5" />}
              </button>
            ))}
          </div>
          <Button size="sm" variant="secondary" leadingIcon={<Plus />}>
            {p.newAgent}
          </Button>
        </>
      }
      contentClassName="px-[46px] pb-4 pt-1"
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.name} icon={d.icon} />
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 pt-[36px] text-[14px]">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex size-6 items-center justify-center">{d.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium leading-5 text-fg">{d.name}</div>
                <div className="truncate text-[13px] leading-5 text-muted">{d.role}</div>
              </div>
              <Button size="sm" variant="primary" className="shrink-0 px-2.5 text-[13px]" leadingIcon={<MessageSquare />}>{d.messageLabel}</Button>
              <button type="button" aria-label="Open panel" className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><PanelRight className="size-4" /></button>
            </div>
            <dl className="mt-[35px] flex flex-col gap-2.5 text-[14px]">
              {d.fields.map((f) => (
                <div key={f.label} className="flex items-center">
                  <dt className="w-[88px] shrink-0 text-muted">{f.label}</dt>
                  <dd className="flex items-center gap-1.5 text-fg">{f.value}</dd>
                </div>
              ))}
            </dl>
            <SectionLabel className="mt-[34px]" action={<span className="text-[12px] text-[#909096]">{d.runsSummary}</span>}>{d.runsTitle}</SectionLabel>
            <div className="mt-3 flex h-[91px] gap-3">
              <div className="flex w-4 flex-col justify-between text-[12px] leading-none text-[#909096]">{d.chartAxis.y.map((y) => <span key={y}>{y}</span>)}</div>
              <div className="relative flex flex-1 items-end justify-between gap-[14px] px-1">
                <span aria-hidden className="absolute inset-x-0 top-[5px] border-t border-dashed border-line" />
                <span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
                {d.bars.map((b, i) => (
                  <span key={i} className={cn("relative flex-1 rounded-[2px] bg-[#0a72d1]", i < (d.dimBars ?? 0) && "opacity-30")} style={{ height: `${Math.max(b, 0.06) * 100}%` }} />
                ))}
              </div>
            </div>
            <div className="mt-1 flex justify-between pl-5 text-[11.5px] text-[#909096]"><span>{d.chartAxis.x[0]}</span><span>{d.chartAxis.x[1]}</span></div>
            <SectionLabel className="mt-[31px]">{d.instructionsTitle}</SectionLabel>
            <div className="mt-2 rounded-lg bg-surface px-4 pb-3 pt-2.5 text-[13.3px] leading-[22px] text-fg">
              <p className="line-clamp-4">{d.instructions}</p>
              <button type="button" className="mt-2 text-[13px] text-muted hover:text-fg">{d.showAll}</button>
            </div>
            <SectionLabel className="mt-[33px]" action={<button type="button" className="text-[13px] text-muted hover:text-fg">{d.skillsLink} ›</button>}>{d.skillsTitle}</SectionLabel>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {d.skills.map((s) => (
                <span key={s} className="inline-flex h-6 items-center gap-1.5 rounded-md border border-line px-2 text-[13px] text-fg"><Sparkles className="size-3 text-muted" />{s}</span>
              ))}
            </div>
            <SectionLabel className="mt-5" action={<button type="button" className="text-[13px] text-muted hover:text-fg">{d.canUseLink} ›</button>}>{d.canUseTitle}</SectionLabel>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {d.canUse.map((s) => (
                <span key={s.label} className="inline-flex h-6 items-center gap-1.5 rounded-md border border-line px-2 text-[13px] text-fg [&_svg]:size-3.5">{s.icon}{s.label}</span>
              ))}
            </div>
            <SectionLabel className="mt-5">{d.recentTitle}</SectionLabel>
            <ul className="mt-2 flex flex-col gap-2.5">
              {d.recent.map((r) => (
                <li key={r.label} className="flex items-center gap-2 text-[14px] text-fg [&_svg]:size-3.5">{r.icon}<span className="flex-1 truncate">{r.label}</span><span className="text-[12px] text-[#909096]">{r.when}</span></li>
              ))}
            </ul>
          </div>
        </div>
      }
    >
      <div className={cn("grid gap-3", grid ? "grid-cols-2" : "grid-cols-1")}>
        {p.agents.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={sel === a.id}
            onClick={() => { setSel(a.id); p.onSelect?.(a.id); }}
            className={cn(
              "flex h-[132px] flex-col rounded-xl border bg-surface px-4 pb-[13px] pt-[14px] text-left transition-colors hover:bg-raised",
              sel === a.id ? "border-line-strong" : "border-line",
            )}
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center">{a.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-medium leading-5 text-fg">{a.name}</div>
                <div className="truncate text-[13px] leading-5 text-muted">{a.role}</div>
              </div>
              <StatusTag tone={a.statusTone}>{a.status}</StatusTag>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[13px] text-muted [&_svg]:size-3.5">
              <span className="flex items-center gap-1">{a.apps}</span>
              {a.access}
            </div>
            <div className="mt-auto flex items-center gap-3 text-[13px] text-muted [&_svg]:size-3.5">
              <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-raised px-2 text-[12px] text-fg">{a.modelIcon}{a.model}</span>
              <span className="ml-auto">{a.runs}</span>
              <span className="text-[#909096]">·</span>
              <span>{a.cost}</span>
            </div>
          </button>
        ))}
      </div>
    </AgentApp>
  );
}
