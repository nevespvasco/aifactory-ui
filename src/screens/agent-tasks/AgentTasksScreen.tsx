/**
 * Screen: tasks grouped by project with a task detail panel.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, StatusTag, SectionLabel), @/components/button, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, Clock, FileText, Folder, LoaderCircle, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { AgentApp, AsideBar, SectionLabel, StatusTag, type AgentNavGroup } from "../_shared/agent-app";

export type TaskState = "working" | "needs" | "done";
export interface TaskRow {
  id: string;
  title: string;
  activity: string;
  state: TaskState;
  needsYou?: boolean;
  /** "2/4". */
  progress: string;
  agents: number;
  age: string;
}
export interface TaskGroup {
  id: string;
  name: string;
  tasks: TaskRow[];
}
export interface TaskDetail {
  tabTitle: string;
  summary: string;
  needsTag: string;
  waiting: string;
  question: string;
  decide: string;
  fields: { label: string; value: ReactNode }[];
  stepsTitle: string;
  steps: { label: string; state: "done" | "warn" | "todo" }[];
  happenedTitle: string;
  happened: string[];
  artifactsTitle: string;
  artifacts: { label: string; icon: ReactNode }[];
  decidedTitle: string;
  decided: { title: string; meta: string };
  showAgents: string;
}
export interface AgentTasksScreenProps {
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  total: number;
  tabs: string[];
  newTask: string;
  groups: TaskGroup[];
  needsYou: string;
  selectedId?: string;
  detail: TaskDetail;
  onDecide?: () => void;
}

function StateIcon({ s }: { s: TaskState }) {
  if (s === "needs") return <Clock aria-hidden className="size-4 stroke-[1.75] text-[#e8b04a]" />;
  if (s === "working") return <LoaderCircle aria-hidden className="size-4 stroke-[1.75] text-[#2fb8a6]" />;
  return <Check aria-hidden className="size-4 stroke-[1.75] text-success" />;
}

const artifactColor = (l: string) => (l.endsWith(".md") ? "text-[#4c8ee0]" : l.endsWith(".csv") ? "text-[#3fa56b]" : l.endsWith(".json") ? "text-[#e08a45]" : "text-[#e8b04a]");

/** Tasks board. */
export function AgentTasksScreen(p: AgentTasksScreenProps) {
  const [tab, setTab] = useState(p.tabs[0]!);
  const [sel, setSel] = useState(p.selectedId ?? p.groups[0]!.tasks[0]!.id);
  const [closed, setClosed] = useState<Record<string, boolean>>({});
  const d = p.detail;
  return (
    <AgentApp
      workspace={p.workspace}
      nav={p.nav}
      activeId={p.activeNav}
      asideWidth={389}
      header={
        <div role="tablist" className="flex items-center gap-1">
          <span className="mr-1 px-1 text-[0.875rem] font-medium text-fg">{p.title} <span className="ml-1 text-[0.78125rem] font-normal text-[#909096]">{p.total}</span></span>
          {p.tabs.map((t) => (
            <button key={t} role="tab" type="button" aria-selected={tab === t} onClick={() => setTab(t)}
              className={cn("h-[1.625rem] rounded-md px-2 text-[0.875rem]", tab === t ? "bg-raised text-fg" : "text-muted hover:bg-white/[0.04] hover:text-fg")}>{t}</button>
          ))}
        </div>
      }
      headerActions={<Button size="sm" variant="secondary" leadingIcon={<Plus />}>{p.newTask}</Button>}
      contentClassName="px-2 pb-4 pt-1"
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.tabTitle} icon={<StateIcon s="needs" />} extra={<button type="button" aria-label="New tab" className="inline-flex size-6 items-center justify-center rounded text-muted hover:text-fg"><Plus className="size-3.5" /></button>} />
          <div className="min-h-0 flex-1 overflow-y-auto px-[1.1875rem] pb-4 pt-[1.8125rem]">
            <p className="text-[0.875rem] leading-5 text-fg">{d.summary}</p>
            <div className="mt-5 rounded-xl bg-surface/50 px-1 py-1">
              <div className="flex items-center gap-2 text-[0.8125rem]"><StatusTag tone="warning">{d.needsTag}</StatusTag><span className="text-muted">{d.waiting}</span></div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <div className="max-w-[15.625rem] text-[0.875rem] leading-5 text-fg">{d.question}</div>
                <Button size="sm" variant="secondary" onClick={p.onDecide}>{d.decide}</Button>
              </div>
            </div>
            <dl className="mt-5 flex flex-col gap-3 text-[0.875rem]">
              {d.fields.map((f) => (
                <div key={f.label} className="flex items-center"><dt className="w-[6.25rem] shrink-0 text-muted">{f.label}</dt><dd className="flex items-center gap-1.5 text-fg">{f.value}</dd></div>
              ))}
            </dl>
            <SectionLabel className="mt-5">{d.stepsTitle}</SectionLabel>
            <ul className="mt-2 flex flex-col gap-0.5 rounded-xl bg-surface/50 p-1">
              {d.steps.map((s) => (
                <li key={s.label} className={cn("flex h-7 items-center gap-2 rounded-md px-2 text-[0.875rem]", s.state === "warn" ? "text-fg" : s.state === "done" ? "text-fg" : "text-muted")}>
                  <span className={cn("inline-flex size-4 items-center justify-center rounded-full border-[1.5px]", s.state === "done" ? "border-info bg-info text-white" : s.state === "warn" ? "border-warning" : "border-line-strong")}>
                    {s.state === "done" && <Check className="size-2.5" />}
                  </span>
                  <span className="flex-1">{s.label}</span>
                  {s.state === "warn" && <AlertTriangle className="size-3.5 text-warning" />}
                </li>
              ))}
            </ul>
            <SectionLabel className="mt-5">{d.happenedTitle}</SectionLabel>
            <ul className="mt-2 flex flex-col gap-1.5 text-[0.875rem] text-fg">{d.happened.map((h) => <li key={h} className="flex gap-2"><span className="text-[#909096]">•</span>{h}</li>)}</ul>
            <SectionLabel className="mt-5">{d.artifactsTitle} <span className="ml-1 text-[#909096]">{d.artifacts.length}</span></SectionLabel>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {d.artifacts.map((a) => <span key={a.label} className="inline-flex h-7 items-center gap-1.5 rounded-md bg-surface px-2 text-[0.8125rem] text-fg [&_svg]:size-3.5"><span className={artifactColor(a.label)}>{a.icon}</span>{a.label}</span>)}
            </div>
            <SectionLabel className="mt-5">{d.decidedTitle}</SectionLabel>
            <div className="mt-2 flex gap-2 rounded-xl bg-surface/50 p-2.5"><Check className="mt-0.5 size-3.5 text-success" /><div><div className="text-[0.875rem] text-fg">{d.decided.title}</div><div className="text-[0.8125rem] text-muted">{d.decided.meta}</div></div></div>
            <div className="mt-7 text-right"><button type="button" className="text-[0.78125rem] text-[#909096] hover:text-fg">{d.showAgents}</button></div>
          </div>
        </div>
      }
    >
      {p.groups.map((g) => (
        <section key={g.id} className="mb-2">
          <button type="button" aria-expanded={!closed[g.id]} onClick={() => setClosed((c) => ({ ...c, [g.id]: !c[g.id] }))}
            className="flex h-8 w-full items-center gap-1.5 rounded-md px-2 text-[0.875rem] text-fg hover:bg-white/[0.03]">
            {closed[g.id] ? <ChevronRight className="size-3.5 text-[#909096]" /> : <ChevronDown className="size-3.5 text-[#909096]" />}
            <Folder className="size-3.5 text-muted" />
            <span className="font-medium">{g.name}</span><span className="text-[0.78125rem] text-[#909096]">{g.tasks.length}</span>
          </button>
          {!closed[g.id] && g.tasks.map((t) => (
            <div key={t.id} role="button" tabIndex={0} onClick={() => setSel(t.id)} onKeyDown={(e) => e.key === "Enter" && setSel(t.id)}
              className={cn("flex h-[2.625rem] cursor-pointer items-center gap-3 rounded-lg px-3 text-[0.875rem] hover:bg-white/[0.03]", sel === t.id && "bg-surface")}>
              <StateIcon s={t.state} />
              <span className="font-medium text-fg">{t.title}</span>
              <span className="min-w-0 flex-1 truncate text-muted">{t.activity}</span>
              {t.needsYou && <StatusTag tone="warning">{p.needsYou}</StatusTag>}
              <span className="w-8 text-[0.78125rem] tabular-nums text-muted">{t.progress}</span>
              <span className="flex w-8 items-center gap-1 text-[0.78125rem] text-muted"><FileText className="size-3" />{t.agents}</span>
              <span className="w-8 text-right text-[0.78125rem] text-muted">{t.age}</span>
            </div>
          ))}
        </section>
      ))}
    </AgentApp>
  );
}
export type { ReactNode };
