/**
 * Screen: tasks grouped by project with a task detail panel.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, StatusTag, SectionLabel), @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, Clock, FileText, Folder, LoaderCircle, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { useControllableState } from "@/lib/use-controllable-state";
import { AgentApp, AsideBar, SectionLabel, StatusTag, type AgentNavGroup } from "../_shared/agent-app";
import type { ScreenShell } from "../_layouts";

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
/** Fixed text of the screen (accessible names, empty state); English by default. */
export interface AgentTasksLabels {
  /** Accessible name of the "+" next to the detail tab. */
  newTab: string;
  /** Accessible name of the detail tab's close "x". */
  closeTab: string;
  /** Accessible name of the panel toggle. */
  togglePanel: string;
  /** Shown when there are no groups. */
  noTasks: string;
}
const defaultLabels: AgentTasksLabels = { newTab: "New tab", closeTab: "Close tab", togglePanel: "Toggle panel", noTasks: "No tasks" };

export interface AgentTasksScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. Nav item ids are the English labels. */
  shell?: ScreenShell;
  /** Translated fixed text. */
  labels?: Partial<AgentTasksLabels>;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  total: number;
  tabs: string[];
  newTask: string;
  groups: TaskGroup[];
  needsYou: string;
  /** Initially selected task (see `selected` / `defaultSelected`); the first task by default. */
  selectedId?: string;
  detail: TaskDetail;
  /** Called by the "Decide" button of the detail panel. */
  onDecide?: () => void;
  /** Selected tab (controlled). */
  tab?: string;
  /** Initial tab when uncontrolled; the first tab by default. */
  defaultTab?: string;
  /** Called with the tab when it changes. */
  onTabChange?: (tab: string) => void;
  /** Selected task id (controlled). */
  selected?: string;
  /** Initial task when uncontrolled; defaults to `selectedId`, then the first task. */
  defaultSelected?: string;
  /** Called with the task id when the selection changes. */
  onSelectedChange?: (id: string) => void;
  /** Called every time a task row is pressed. */
  onSelectTask?: (id: string, task: TaskRow) => void;
  /** Collapsed groups by group id (controlled). */
  collapsed?: Record<string, boolean>;
  /** Initial collapsed groups when uncontrolled. */
  defaultCollapsed?: Record<string, boolean>;
  /** Called with the next map when a group is opened or closed. */
  onCollapsedChange?: (collapsed: Record<string, boolean>) => void;
  /** Called when a group header is pressed, with the group and whether it is now open. */
  onToggleGroup?: (id: string, group: TaskGroup, open: boolean) => void;
  /** Called by the "New task" button. */
  onNewTask?: () => void;
  /** Called by the "+" next to the detail tab. */
  onNewTab?: () => void;
  /** Called by the "Show agents" link of the detail panel. */
  onShowAgents?: () => void;
  /** Called when the detail tab's close "x" is pressed; without it the "x" stays a plain glyph. */
  onCloseDetail?: () => void;
  /** Called when the panel toggle is pressed. */
  onTogglePanel?: () => void;
}

function StateIcon({ s }: { s: TaskState }) {
  if (s === "needs") return <Clock aria-hidden className="size-4 stroke-[1.75] text-[#e8b04a]" />;
  if (s === "working") return <LoaderCircle aria-hidden className="size-4 stroke-[1.75] text-[#2fb8a6]" />;
  return <Check aria-hidden className="size-4 stroke-[1.75] text-success" />;
}

const artifactColor = (l: string) => (l.endsWith(".md") ? "text-[#4c8ee0]" : l.endsWith(".csv") ? "text-[#3fa56b]" : l.endsWith(".json") ? "text-[#e08a45]" : "text-[#e8b04a]");

/** Tasks board. */
export function AgentTasksScreen({
  shell, labels, workspace, nav, activeNav, title, total, tabs, newTask, groups, needsYou, selectedId, detail, onDecide,
  tab: tabProp, defaultTab, onTabChange, selected, defaultSelected, onSelectedChange, onSelectTask, collapsed, defaultCollapsed = {}, onCollapsedChange,
  onToggleGroup, onNewTask, onNewTab, onShowAgents, onCloseDetail, onTogglePanel, ...rest
}: AgentTasksScreenProps) {
  const t = { ...defaultLabels, ...labels };
  const [tab, setTab] = useControllableState({ value: tabProp, defaultValue: defaultTab ?? tabs[0] ?? "", onChange: onTabChange });
  const [sel, setSel] = useControllableState({ value: selected, defaultValue: defaultSelected ?? selectedId ?? groups[0]?.tasks[0]?.id ?? "", onChange: onSelectedChange });
  const [closed, setClosed] = useControllableState<Record<string, boolean>>({ value: collapsed, defaultValue: defaultCollapsed, onChange: onCollapsedChange });
  const d = detail;
  const select = (task: TaskRow) => {
    setSel(task.id);
    onSelectTask?.(task.id, task);
  };
  return (
    <AgentApp
      {...rest}
      shell={shell}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      asideWidth={389}
      header={
        <div role="tablist" className="flex items-center gap-1">
          <span className="mr-1 px-1 text-[0.875rem] font-medium text-fg">{title} <span className="ml-1 text-[0.78125rem] font-normal text-[#909096]">{total}</span></span>
          {tabs.map((x) => (
            <button key={x} role="tab" type="button" aria-selected={tab === x} onClick={() => setTab(x)}
              className={cn("h-[1.625rem] rounded-md px-2 text-[0.875rem]", tab === x ? "bg-raised text-fg" : "text-muted hover:bg-white/[0.04] hover:text-fg")}>{x}</button>
          ))}
        </div>
      }
      headerActions={<Button size="sm" variant="secondary" leadingIcon={<Plus />} onClick={onNewTask}>{newTask}</Button>}
      contentClassName="px-2 pb-4 pt-1"
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.tabTitle} icon={<StateIcon s="needs" />} onClose={onCloseDetail} onTogglePanel={onTogglePanel} labels={{ closeTab: t.closeTab, togglePanel: t.togglePanel }} extra={<button type="button" aria-label={t.newTab} onClick={onNewTab} className="inline-flex size-6 items-center justify-center rounded text-muted hover:text-fg"><Plus className="size-3.5" /></button>} />
          <div className="min-h-0 flex-1 overflow-y-auto px-[1.1875rem] pb-4 pt-[1.8125rem]">
            <p className="text-[0.875rem] leading-5 text-fg">{d.summary}</p>
            <div className="mt-5 rounded-xl bg-surface/50 px-1 py-1">
              <div className="flex items-center gap-2 text-[0.8125rem]"><StatusTag tone="warning">{d.needsTag}</StatusTag><span className="text-muted">{d.waiting}</span></div>
              <div className="mt-1.5 flex items-center justify-between gap-3">
                <div className="max-w-[15.625rem] text-[0.875rem] leading-5 text-fg">{d.question}</div>
                <Button size="sm" variant="secondary" onClick={onDecide}>{d.decide}</Button>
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
            <div className="mt-7 text-right"><button type="button" onClick={onShowAgents} className="text-[0.78125rem] text-[#909096] hover:text-fg">{d.showAgents}</button></div>
          </div>
        </div>
      }
    >
      {groups.length === 0 && <div className="px-3 py-2 text-[0.875rem] text-muted">{t.noTasks}</div>}
      {groups.map((g) => (
        <section key={g.id} className="mb-2">
          <button
            type="button"
            aria-expanded={!closed[g.id]}
            onClick={() => {
              setClosed((c) => ({ ...c, [g.id]: !c[g.id] }));
              onToggleGroup?.(g.id, g, !!closed[g.id]);
            }}
            className="flex h-8 w-full items-center gap-1.5 rounded-md px-2 text-[0.875rem] text-fg hover:bg-white/[0.03]">
            {closed[g.id] ? <ChevronRight className="size-3.5 text-[#909096]" /> : <ChevronDown className="size-3.5 text-[#909096]" />}
            <Folder className="size-3.5 text-muted" />
            <span className="font-medium">{g.name}</span><span className="text-[0.78125rem] text-[#909096]">{g.tasks.length}</span>
          </button>
          {!closed[g.id] && g.tasks.map((k) => (
            <div key={k.id} role="button" tabIndex={0} onClick={() => select(k)} onKeyDown={(e) => e.key === "Enter" && select(k)}
              className={cn("flex h-[2.625rem] cursor-pointer items-center gap-3 rounded-lg px-3 text-[0.875rem] hover:bg-white/[0.03] @max-[38rem]/main:h-auto @max-[38rem]/main:flex-wrap @max-[38rem]/main:gap-y-1 @max-[38rem]/main:py-2", sel === k.id && "bg-surface")}>
              <StateIcon s={k.state} />
              <span className="font-medium text-fg">{k.title}</span>
              <span className="min-w-0 flex-1 truncate text-muted @max-[38rem]/main:basis-full">{k.activity}</span>
              {k.needsYou && <StatusTag tone="warning">{needsYou}</StatusTag>}
              <span className="w-8 text-[0.78125rem] tabular-nums text-muted">{k.progress}</span>
              <span className="flex w-8 items-center gap-1 text-[0.78125rem] text-muted"><FileText className="size-3" />{k.agents}</span>
              <span className="w-8 text-right text-[0.78125rem] text-muted">{k.age}</span>
            </div>
          ))}
        </section>
      ))}
    </AgentApp>
  );
}
export type { ReactNode };
