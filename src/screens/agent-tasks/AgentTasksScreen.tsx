/**
 * Screen: tasks grouped by project with a task detail panel.
 * Reuses: _shared/agent-app (AgentApp, AgentHeader, AsidePanel, StatusTag), _shared/agent-bits (PillTabs, Caption, KeyValue), lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { AlertTriangle, Check, ChevronDown, ChevronRight, Clock, Folder, Layers, ListChecks, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { AgentApp, AgentHeader, AsidePanel, StatusTag, type AgentNavGroup } from "../_shared/agent-app";
import { Caption, KeyValue, PillTabs } from "../_shared/agent-bits";
import type { ScreenShell } from "../_layouts";

const ringCard = "ring-card";

export type TaskState = "working" | "needs" | "done";
export interface TaskRow {
  id: string;
  title: string;
  activity: string;
  state: TaskState;
  needsYou?: boolean;
  /** "2/4". */
  progress: string;
  /** Colour of the state icon; a colour per state when omitted. */
  color?: string;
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
  /** Accessible name of the count after the title, from the total. */
  total: (total: number) => string;
  /** Accessible name of the tab strip. */
  show: string;
  /** Accessible name of the detail panel; its resize handle is "Resize" + this, lower-cased. */
  detail: string;
  /** Accessible name of a task row. */
  row: (task: TaskRow, needsYou: string) => string;
  /** Accessible name of a group row. */
  group: (group: TaskGroup) => string;
  /** Accessible name of the "Decide" button, from the question. */
  decideIn: (question: string) => string;
  /** Screen-reader suffix of a finished step. */
  stepDone: string;
  /** Screen-reader suffix of the step waiting on the user. */
  stepWaiting: string;
}
const defaultLabels: AgentTasksLabels = {
  newTab: "New tab",
  closeTab: "Close {tab}",
  togglePanel: "Close task",
  noTasks: "No tasks",
  total: (n) => `${n} active`,
  show: "Show",
  detail: "Task",
  row: (t, needs) => [t.title, t.activity, t.needsYou ? needs : "", `${t.progress} (steps) ${t.agents} (artifacts) ${t.age} (updated)`].filter(Boolean).join(", "),
  group: (g) => `${g.name} ${g.tasks.length} tasks`,
  decideIn: (q) => `Decide in Inbox: ${q}`,
  stepDone: ", done",
  stepWaiting: ", waiting on you",
};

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
  /** Called with the artifact label when an artifact chip of the detail panel is pressed. */
  onOpenArtifact?: (label: string) => void;
  /** Called by the "Show agents" link of the detail panel. */
  onShowAgents?: () => void;
  /** Called when the detail tab's close "x" is pressed; without it the "x" stays a plain glyph. */
  onCloseDetail?: () => void;
  /** Called when the panel toggle is pressed. */
  onTogglePanel?: () => void;
}

const stateColor: Record<TaskState, string> = { needs: "#e6c24d", working: "#4fc3b4", done: "#7dcf9f" };
function StateIcon({ s, color }: { s: TaskState; color?: string }) {
  if (s === "done") return <Check aria-hidden className="size-[14.5px] shrink-0 stroke-[1.5]" style={{ color: color ?? stateColor.done }} />;
  return <Clock aria-hidden className="size-[14.5px] shrink-0 stroke-[1.5]" style={{ color: color ?? stateColor[s] }} />;
}

const artifactColor = (l: string) => (l.endsWith(".md") ? "text-[#4fb0fe]" : l.endsWith(".csv") ? "text-[#7dcf9f]" : l.endsWith(".json") ? "text-[#f2a15c]" : "text-[#e6c24d]");
const dim = "text-[12.71px] tabular-nums text-[#909096] light:text-[#68686e]";

/** Tasks board. */
export function AgentTasksScreen({
  shell, labels, workspace, nav, activeNav, title, total, tabs, newTask, groups, needsYou, selectedId, detail, onDecide,
  tab: tabProp, defaultTab, onTabChange, selected, defaultSelected, onSelectedChange, onSelectTask, collapsed, defaultCollapsed = {}, onCollapsedChange,
  onToggleGroup, onNewTask, onNewTab, onOpenArtifact, onShowAgents, onCloseDetail, onTogglePanel, ...rest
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
  const toggle = (g: TaskGroup) => {
    setClosed((c) => ({ ...c, [g.id]: !c[g.id] }));
    onToggleGroup?.(g.id, g, !!closed[g.id]);
  };
  return (
    <AgentApp
      {...rest}
      shell={shell}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      asideWidth={390}
      asideName={t.detail}
      bar={
        <AgentHeader
          title={title}
          count={total}
          countLabel={t.total(total)}
          actions={
            <button type="button" aria-label={newTask} onClick={onNewTask} className={cn("inline-flex h-[29.9px] items-center gap-[6.8px] rounded-[6px] bg-surface pl-[8.5px] pr-[10.2px] text-[13.77px] font-medium text-fg outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40", ringCard)}>
              <Plus className="size-[14.5px] stroke-[1.5] text-subtle" />
              <span>{newTask}</span>
            </button>
          }
        >
          <PillTabs tabs={tabs.map((x) => ({ id: x, label: x }))} value={tab} onValueChange={setTab} aria-label={t.show} />
        </AgentHeader>
      }
      contentClassName="pb-0"
      aside={
        <AsidePanel
          tab={d.tabTitle}
          tabIcon={<ListChecks />}
          tabWidth={163}
          name={t.detail}
          onClose={onCloseDetail}
          onTogglePanel={onTogglePanel}
          labels={{ closeTab: t.closeTab, togglePanel: t.togglePanel }}
          extra={<button type="button" aria-label={t.newTab} onClick={onNewTab} className="ml-[4.3px] inline-flex size-[29.9px] items-center justify-center rounded-md text-subtle outline-none transition-colors hover:bg-white/5 hover:text-fg focus-visible:ring-1 focus-visible:ring-white/40"><Plus className="size-[14.5px] stroke-[1.5]" /></button>}
        >
          <div className="px-[4.3px]">
            <p className="text-[13.77px] leading-[22px] text-fg-soft">{d.summary}</p>
            <div className={cn("-ml-[11.1px] -mr-[10.2px] mt-[23px] rounded-[10.2px] bg-surface px-[11.1px] pb-[7.3px] pt-[8.1px]", ringCard)}>
              <div className="flex h-[18.8px] items-center gap-[8.5px]"><StatusTag tone="warning">{d.needsTag}</StatusTag><span className="text-[12.71px] text-muted">{d.waiting}</span></div>
              <div className="mt-[2px] flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1 text-[13.77px] leading-[22px] text-fg">{d.question}</div>
                <button type="button" aria-label={t.decideIn(d.question)} onClick={onDecide} className="-mt-[3.7px] inline-flex h-[29.9px] shrink-0 items-center rounded-[6px] bg-white/90 px-[8.5px] text-[13.77px] font-medium text-[#1b1b1e] outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-offset-2 focus-visible:outline-white/60">{d.decide}</button>
              </div>
            </div>
            <dl className="mt-[19.9px]">
              {d.fields.map((f) => (
                <KeyValue key={f.label} definition label={f.label} labelWidth={80.2}>{f.value}</KeyValue>
              ))}
            </dl>
            <Caption className="mt-[20.5px]">{d.stepsTitle}</Caption>
            <ol className="-ml-[11.1px] -mr-[10.2px] mt-[8.5px] rounded-[10.2px] bg-[#18181a] px-[11.1px] py-[6px]">
              {d.steps.map((x) => (
                <li key={x.label} className="flex h-[29.9px] items-center gap-[10.2px] text-[13.77px]">
                  <span
                    aria-hidden
                    className={cn(
                      "inline-flex size-[16.2px] shrink-0 items-center justify-center rounded-full",
                      x.state === "done" && "bg-[#4fb0fe] text-[#141416]",
                      x.state === "warn" && "bg-[#403126] [box-shadow:inset_0_0_0_2.6px_#f2a15c]",
                      x.state === "todo" && "bg-[#18181a] [box-shadow:inset_0_0_0_2px_rgb(255_255_255/0.14)]",
                    )}
                  >
                    {x.state === "done" && <Check className="size-[10.2px] stroke-[3]" />}
                  </span>
                  <span className={x.state === "warn" ? "text-fg" : "text-muted"}>{x.label}</span>
                  {x.state === "done" && <span className="sr-only">{t.stepDone}</span>}
                  {x.state === "warn" && <span className="sr-only">{t.stepWaiting}</span>}
                  {x.state === "warn" && (
                    <span role="img" aria-label={d.needsTag} className="ml-auto inline-flex size-[18.8px] items-center justify-center rounded-[4.3px] bg-[#fb6a00]/14 text-[#ffb35c]">
                      <AlertTriangle className="size-[12.8px] stroke-[1.5]" />
                    </span>
                  )}
                </li>
              ))}
            </ol>
            <Caption className="mt-[21.3px]">{d.happenedTitle}</Caption>
            <ul className="mt-[8.5px] list-disc space-y-[6.4px] pl-[17px] text-[13.77px] leading-[19.2px] text-fg-soft marker:text-[#909096]">
              {d.happened.map((h, i) => <li key={h} className={i === 0 ? "text-fg" : undefined}>{h}</li>)}
            </ul>
            <Caption className="mt-[22px]" count={d.artifacts.length}>{d.artifactsTitle}</Caption>
            <div className="mt-[8.5px] flex flex-wrap gap-[6.8px]">
              {d.artifacts.map((a) => (
                <button key={a.label} type="button" onClick={() => onOpenArtifact?.(a.label)} className="inline-flex h-[27.3px] items-center gap-[6.8px] rounded-[6px] bg-white/6 pl-[6.8px] pr-[9.4px] text-[12.71px] text-fg outline-none transition-colors hover:bg-white/10 focus-visible:ring-1 focus-visible:ring-white/40 [&_svg]:size-[12.8px] [&_svg]:stroke-[1.5]">
                  <span className={artifactColor(a.label)}>{a.icon}</span><span>{a.label}</span>
                </button>
              ))}
            </div>
            <Caption className="mt-[21.3px]">{d.decidedTitle}</Caption>
            <div className={cn("-ml-[11.1px] -mr-[10.2px] mt-[8.5px] flex items-center gap-[11.1px] rounded-[10.2px] bg-surface px-[11.1px] py-[11.5px]", ringCard)}>
              <Check aria-hidden className="size-[14.5px] shrink-0 stroke-[1.5] text-[#7dcf9f]" />
              <div><div className="text-[13.77px] leading-[18.3px] text-fg">{d.decided.title}</div><div className="text-[12.71px] leading-[18.3px] text-muted">{d.decided.meta}</div></div>
            </div>
            <div className="mt-[20.5px] flex justify-end">
              <button type="button" onClick={onShowAgents} className="-mr-[4.3px] inline-flex h-[29.9px] items-center gap-[4.3px] rounded-md px-[8.5px] text-[12.71px] text-[#909096] outline-none transition-colors hover:text-fg focus-visible:ring-1 focus-visible:ring-white/40"><span>{d.showAgents}</span><ChevronDown className="size-[12.8px] stroke-[1.5]" /></button>
            </div>
          </div>
        </AsidePanel>
      }
    >
      <div role="tree" aria-label={title} className="px-[8.5px] pb-[25.6px] pt-[8.5px]">
        {groups.length === 0 && <div className="px-3 py-2 text-[0.875rem] text-muted">{t.noTasks}</div>}
        {groups.map((g, gi) => (
          <div key={g.id} role="none" className={gi > 0 ? "mt-[12.8px]" : undefined}>
            <div
              role="treeitem"
              tabIndex={0}
              aria-expanded={!closed[g.id]}
              aria-label={t.group(g)}
              onClick={() => toggle(g)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggle(g); } }}
              className="flex h-[34.1px] cursor-pointer items-center rounded-[8.5px] pl-[9.4px] outline-none transition-colors hover:bg-white/[0.03] focus-visible:ring-1 focus-visible:ring-white/40"
            >
              {closed[g.id] ? <ChevronRight aria-hidden className="size-[14.5px] shrink-0 stroke-[1.5] text-[#909096]" /> : <ChevronDown aria-hidden className="size-[14.5px] shrink-0 stroke-[1.5] text-[#909096]" />}
              <Folder aria-hidden className="ml-[7.7px] size-[14.5px] shrink-0 stroke-[1.5] text-fg-soft" />
              <span className="ml-[6.8px] text-[13.77px] font-medium text-fg">{g.name}</span>
              {" "}
              <span className={cn("ml-[6px]", dim)}>{g.tasks.length}</span>
            </div>
            {!closed[g.id] && g.tasks.map((k) => (
              <div
                key={k.id}
                role="treeitem"
                tabIndex={0}
                aria-selected={sel === k.id}
                aria-label={t.row(k, needsYou)}
                onClick={() => select(k)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); select(k); } }}
                className={cn("flex h-[42.5px] cursor-pointer items-center rounded-[8.5px] pl-[13.65px] pr-[12.8px] outline-none transition-colors hover:bg-white/[0.03] focus-visible:ring-1 focus-visible:ring-white/40 @max-[38rem]/main:h-auto @max-[38rem]/main:flex-wrap @max-[38rem]/main:gap-y-1 @max-[38rem]/main:py-2", sel === k.id && "bg-white/6 hover:bg-white/6")}
              >
                <StateIcon s={k.state} color={k.color} />
                <span className="ml-[14.55px] shrink-0 whitespace-nowrap text-[13.77px] text-fg">{k.title}</span>
                {" "}
                <span className="ml-[10.2px] min-w-0 flex-1 truncate text-[13.77px] text-muted @max-[38rem]/main:basis-full">{k.activity}</span>
                {" "}
                <span className="mr-[22.1px] flex w-[71.7px] shrink-0 justify-end">{k.needsYou && <StatusTag tone="warning">{needsYou}</StatusTag>}</span>
                {" "}
                <span className={cn("w-[43.5px] shrink-0", dim)}>{k.progress}</span>
                {" "}
                <span className={cn("flex w-[28.3px] shrink-0 items-center gap-[4.3px]", dim)}><Layers aria-hidden className="size-[13.65px] shrink-0 stroke-[1.5]" />{k.agents}</span>
                {" "}
                <span className="w-[40px] shrink-0 text-right text-[12.71px] tabular-nums text-muted">{k.age}</span>
              </div>
            ))}
          </div>
        ))}
      </div>
    </AgentApp>
  );
}
export type { ReactNode };
