/**
 * Screen: agent inbox board (Fieldwork). Kanban of agent tasks (Needs you / Running / Done) with live timers
 * and a detail panel for the selected task (approve / reject, status, sources, what it did).
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/{button,icon-button,spinner}, agent-inbox types.
 */
import { useState, type HTMLAttributes, type ReactNode } from "react";
import { AlertTriangle, Check, CircleAlert, Columns3, Filter, Inbox, List, Plus, Search, Wrench } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import type { AgentInboxItem, AgentInboxLogEntry } from "@/components/agent-inbox";
import { AgentFrame, DetailPanel, navSection, type AgentShell } from "../_shared/agent-frame";
import { Caption, KeyValue, PillTabs, PixelGlyph } from "../_shared/agent-bits";
import { useSimClock } from "../_shared/use-sim-clock";

export interface BoardTask extends AgentInboxItem {
  /** Pixel glyph rows + colour of the task's agent. */
  glyph?: string[];
  color?: string;
  /** Agent that runs it (detail panel). */
  agent?: string;
  /** Status line text in the detail panel, e.g. "Waiting for you". */
  statusText?: string;
  /** Detail-panel timestamp next to the status ("6m 12s"). */
  waited?: string;
  log?: AgentInboxLogEntry[];
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentInboxBoardLabels {
  /** "Agents" filter button. */
  agents: string;
  /** New-task button. */
  newTask: string;
  /** Board view button (accessible name). */
  board: string;
  /** List view button (accessible name). */
  list: string;
  /** Approve button. */
  approve: string;
  /** Open button of the detail panel (shown when `onOpen` is set). */
  open: string;
  /** Reject button. */
  reject: string;
  /** Detail key: status. */
  status: string;
  /** Detail key: agent. */
  agent: string;
  /** Detail key: sources. */
  sources: string;
  /** Detail key: tools. */
  tools: string;
  /** Activity log heading. */
  whatItDid: string;
  /** Sources count text. */
  read: (n: number) => string;
  /** Tool calls count text. */
  calls: (n: number) => string;
  /** Timer text of a failed task. */
  failed: string;
  /** Trailing text of the Inbox sidebar item; empty hides it. */
  inboxBadge: string;
  /** Accessible name of the filter tabs. */
  tasks: string;
  /** Accessible name of the board / list switch. */
  view: string;
  /** Shown instead of the board when there are no tasks. */
  empty: string;
  /** Accessible name of the detail tab's close button. */
  closeTab: string;
  /** Accessible name of the detail panel toggle. */
  togglePanel: string;
}

const defaultLabels: AgentInboxBoardLabels = {
  agents: "Agents",
  newTask: "New task",
  board: "Board",
  list: "List",
  approve: "Approve",
  open: "Open",
  reject: "Reject",
  status: "Status",
  agent: "Agent",
  sources: "Sources",
  tools: "Tools",
  whatItDid: "What it did",
  read: (n) => `${n} read`,
  calls: (n) => `${n} calls`,
  failed: "Failed",
  inboxBadge: "",
  tasks: "Tasks",
  view: "View",
  empty: "No tasks yet",
  closeTab: "Close tab",
  togglePanel: "Toggle panel",
};

/** Board (columns) or list (stacked) layout. */
export type InboxBoardView = "board" | "list";

export interface AgentInboxBoardScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  tasks: BoardTask[];
  columns: { id: string; label: string; statuses: BoardTask["status"][] }[];
  tabs: { id: string; label: string; count: number }[];
  /** Translated texts; English by default. */
  labels?: Partial<AgentInboxBoardLabels>;
  /** Task selected at load (use `selected` to control it). Defaults to the first task. */
  selectedId: string;
  /** Controlled selected task id; `onSelectTask` reports every choice. */
  selected?: string;
  /** Tick the timers. */
  live?: boolean;
  /** Board or list layout (controlled). */
  view?: InboxBoardView;
  /** Layout at load when uncontrolled. Default "board". */
  defaultView?: InboxBoardView;
  /** Called with the layout when the board / list switch changes. */
  onViewChange?: (view: InboxBoardView) => void;
  /** Active filter tab id (controlled). */
  filter?: string;
  /** Filter tab id at load when uncontrolled. Default "all". */
  defaultFilter?: string;
  /** Called with the tab id when the filter changes. */
  onFilterChange?: (id: string) => void;
  /** Called with the task id and the task when a card is chosen. */
  onSelectTask?: (id: string, task: BoardTask) => void;
  /** Called with the task id and the task when its approval is approved. */
  onApprove?: (id: string, task: BoardTask) => void;
  /** Called with the task id and the task when its approval is rejected. */
  onReject?: (id: string, task: BoardTask) => void;
  /** Called when the "New task" button is pressed. */
  onNewTask?: () => void;
  /** Called when the "Agents" filter button is pressed. */
  onAgentsFilter?: () => void;
  /** Called with the selected task id and task when the detail tab's close button is pressed. */
  onCloseDetail?: (id: string, task: BoardTask) => void;
  /** Called when the detail panel toggle is pressed. */
  onTogglePanel?: () => void;
  /** Shows an "Open" button in the detail panel and calls this with the task id and the task when it is pressed. */
  onOpen?: (id: string, task: BoardTask) => void;
}

/** Props of the board without the sidebar frame: the app owns the shell, the clock and the decisions. */
export type AgentInboxBoardProps = Omit<AgentInboxBoardScreenProps, "shell">;

const mmss = (s: number) => (s >= 60 ? `${Math.floor(s / 60)}m ${String(Math.floor(s % 60)).padStart(2, "0")}s` : `${Math.floor(s)}s`);

function Glyph({ task }: { task: BoardTask }) {
  if (task.glyph && task.color) return <PixelGlyph pattern={task.glyph} color={task.color} size={14} />;
  return <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-subtle" />;
}

function StatusIcon({ s }: { s: BoardTask["status"] }) {
  if (s === "waiting") return <AlertTriangle className="size-3.5 text-warning" fill="currentColor" strokeWidth={1} />;
  if (s === "failed") return <CircleAlert className="size-3.5 text-danger" fill="currentColor" strokeWidth={1} />;
  if (s === "running") return <span className="size-3.5 animate-spin rounded-full border-2 border-info border-r-transparent" />;
  return <span className="inline-flex size-3.5 items-center justify-center rounded-full border border-success"><span className="size-1.5 rounded-full bg-success" /></span>;
}

/** Agent inbox board screen. */
function useBoardParts({
  tasks,
  columns,
  tabs,
  labels: labelsProp,
  selectedId,
  selected,
  live = true,
  view: viewProp,
  defaultView = "board",
  onViewChange,
  filter: filterProp,
  defaultFilter = "all",
  onFilterChange,
  onSelectTask,
  onApprove,
  onReject,
  onNewTask,
  onAgentsFilter,
  onCloseDetail,
  onTogglePanel,
  onOpen,
}: Omit<AgentInboxBoardScreenProps, "shell">) {
  const labels = { ...defaultLabels, ...labelsProp };
  const t = useSimClock(live, 0, 1, 1e6, 250);
  const [sel, setSel] = useControllableState<string>({ value: selected, defaultValue: selectedId });
  const [view, setView] = useControllableState<InboxBoardView>({ value: viewProp, defaultValue: defaultView, onChange: onViewChange });
  const [filter, setFilter] = useControllableState<string>({ value: filterProp, defaultValue: defaultFilter, onChange: onFilterChange });
  const [overrides, setOverrides] = useState<Record<string, BoardTask["status"]>>({});
  const items = tasks.map((x) => ({ ...x, status: overrides[x.id] ?? x.status }));
  const cur = items.find((x) => x.id === sel) ?? items[0];
  const choose = (x: BoardTask) => {
    setSel(x.id);
    onSelectTask?.(x.id, x);
  };
  const time = (x: BoardTask) => {
    if (x.status === "waiting") return mmss((x.waitingSeconds ?? 0) + t);
    if (x.status === "running") return mmss((x.elapsedSeconds ?? 0) + t);
    if (x.status === "failed") return labels.failed;
    return mmss(x.elapsedSeconds ?? 0);
  };
  const cols = columns.filter((c) => filter === "all" || c.id === filter);
  const decide = (to: BoardTask["status"], cb?: (id: string, task: BoardTask) => void) => {
    if (!cur) return;
    setOverrides((o) => ({ ...o, [cur.id]: to }));
    cb?.(cur.id, cur);
  };

  const panel = cur ? (
        <DetailPanel
          tab={cur.title}
          tabIcon={<Inbox />}
          onClose={onCloseDetail && (() => onCloseDetail(cur.id, cur))}
          onTogglePanel={onTogglePanel}
          labels={{ closeTab: labels.closeTab, togglePanel: labels.togglePanel }}
        >
          <h2 className="text-[1.0625rem] font-medium leading-6 text-fg">{cur.title}</h2>
          <p className="mt-1 text-[0.875rem] leading-6 text-muted">{cur.description}</p>
          {onOpen && (
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => onOpen(cur.id, cur)}>{labels.open}</Button>
            </div>
          )}
          {cur.status === "waiting" && cur.approval && (
            <div className="mt-3 flex gap-2">
              <Button variant="secondary" size="sm" onClick={() => decide("running", onApprove)}>{labels.approve}</Button>
              <Button variant="ghost" size="sm" onClick={() => decide("failed", onReject)}>{labels.reject}</Button>
            </div>
          )}
          <div className="mt-4">
            <KeyValue label={labels.status}>
              <span className="inline-flex items-center gap-2"><StatusIcon s={cur.status} />{cur.statusText}<span className="text-[#909096]">{time(cur)}</span></span>
            </KeyValue>
            <KeyValue label={labels.agent}>
              <span className="inline-flex items-center gap-2"><Glyph task={cur} />{cur.agent}</span>
            </KeyValue>
            <KeyValue label={labels.sources}>
              <span className="inline-flex items-center gap-2"><Search className="size-3.5 text-muted" />{labels.read(cur.searches ?? 0)}</span>
            </KeyValue>
            <KeyValue label={labels.tools}>
              <span className="inline-flex items-center gap-2"><Wrench className="size-3.5 text-muted" />{labels.calls(cur.toolCalls ?? 0)}</span>
            </KeyValue>
          </div>
          {cur.log && (
            <>
              <Caption className="mt-5" count={cur.log.length}>{labels.whatItDid}</Caption>
              <ul className="mt-2 rounded-lg border border-line bg-sunken px-3 py-2">
                {cur.log.map((l, i) => (
                  <li key={l.id} className="flex items-start gap-2.5 py-1 text-[0.875rem] leading-5 text-fg">
                    <span className={cn("mt-2 size-1 shrink-0 rounded-full", i === cur.log!.length - 1 ? "bg-fg" : "bg-subtle")} />
                    <span className="flex-1">{l.text}</span>
                    <span className="shrink-0 text-[0.8125rem] text-[#909096]">{l.time}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DetailPanel>
  ) : null;

  const main = (
      <div className="flex h-full flex-col">
        <header className="flex h-[2.875rem] shrink-0 items-center gap-2 px-3 @max-[52rem]/main:h-auto @max-[52rem]/main:flex-wrap @max-[52rem]/main:py-1.5">
          <PillTabs
            value={filter}
            onValueChange={setFilter}
            aria-label={labels.tasks}
            className="@max-[52rem]/main:flex-wrap"
            tabs={tabs.map((x) => ({ id: x.id, label: x.label, count: x.count }))}
          />
          <div className="ml-auto flex items-center gap-1.5 @max-[52rem]/main:flex-wrap">
            {onAgentsFilter && <button type="button" onClick={onAgentsFilter} className="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.875rem] text-muted hover:bg-white/[0.05] hover:text-fg"><Filter className="size-4 stroke-[1.5]" />{labels.agents}</button>}
            <div role="group" aria-label={labels.view} className="flex gap-0.5">
              {([["board", Columns3, labels.board], ["list", List, labels.list]] as const).map(([id, Icon, label]) => (
                <button key={id} type="button" aria-label={label} aria-pressed={view === id} onClick={() => setView(id)} className={cn("inline-flex size-7 items-center justify-center rounded-md text-muted hover:text-fg", view === id && "bg-raised text-fg")}>
                  <Icon className="size-4 stroke-[1.5]" />
                </button>
              ))}
            </div>
            {onNewTask && <Button variant="primary" size="sm" leadingIcon={<Plus />} onClick={onNewTask}>{labels.newTask}</Button>}
          </div>
        </header>
        <div className={cn("flex min-h-0 flex-1 gap-3 overflow-y-auto px-3 pb-3 pt-1", view === "list" ? "flex-col" : "@max-[52rem]/main:flex-wrap @max-[52rem]/main:content-start")}>
          {tasks.length === 0 && <div className="w-full px-3 py-6 text-center text-[0.875rem] text-muted">{labels.empty}</div>}
          {cols.map((c) => {
            const list = items.filter((x) => c.statuses.includes(x.status));
            return (
              <section key={c.id} aria-label={c.label} className={cn("self-start rounded-xl border border-line bg-[#141416]", view === "board" ? "w-[16.5625rem] shrink-0 @max-[52rem]/main:max-w-full @max-[52rem]/main:grow" : "w-full")}>
                <header className="flex h-9 items-center justify-between px-3 text-[0.75rem] tracking-wide text-muted">
                  <span className="inline-flex w-4 justify-center">{(c.id === "needs" || c.id === "needs-you") ? <AlertTriangle className="size-3.5 text-warning" fill="currentColor" strokeWidth={1} /> : c.id === "running" ? <StatusIcon s="running" /> : <StatusIcon s="done" />}</span>
                  <span className="uppercase">{c.label}</span>
                  <span className="rounded-md bg-raised px-1.5 text-[0.75rem] leading-[1.125rem] text-muted">{list.length}</span>
                </header>
                <ul className="flex flex-col gap-1.5 p-1.5 pt-0">
                  {list.map((x) => (
                    <li key={x.id}>
                      <button
                        type="button"
                        aria-pressed={x.id === sel}
                        onClick={() => choose(x)}
                        className={cn("w-full rounded-lg border bg-[#18181a] px-3 py-2.5 text-left transition-colors hover:bg-[#1d1d1f]", x.id === sel ? "border-line-strong" : "border-line")}
                      >
                        <div className="flex items-center gap-2 text-[0.875rem] font-medium text-fg"><Glyph task={x} />{x.title}</div>
                        <p className="mt-1.5 line-clamp-2 text-[0.8125rem] leading-[1.1875rem] text-muted">{x.description}</p>
                        <div className="mt-2 flex items-center gap-1.5 text-[0.8125rem] text-fg">
                          <StatusIcon s={x.status} />
                          {time(x)}
                          <span className="ml-auto flex items-center gap-2 text-[#909096]">{x.searches !== undefined && <span className="inline-flex items-center gap-1"><Search className="size-3" />{x.searches}</span>}{x.searches !== undefined && x.toolCalls !== undefined && <span className="h-4 w-px bg-line" />}{x.toolCalls !== undefined && <span className="inline-flex items-center gap-1"><Wrench className="size-3" />{x.toolCalls}</span>}</span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
  );
  return { main, panel };
}

/** Agent inbox board screen: Fieldwork sidebar, board and detail panel (a recording; `live` ticks the timers). */
export function AgentInboxBoardScreen({ shell, live = true, ...props }: AgentInboxBoardScreenProps) {
  const { main, panel } = useBoardParts({ ...props, live, onNewTask: props.onNewTask ?? (() => {}), onAgentsFilter: props.onAgentsFilter ?? (() => {}) });
  const { tasks: _t, columns: _c, tabs: _tb, labels: labelsProp, selectedId: _s, selected: _sel, view: _v, defaultView: _dv, onViewChange: _ov, filter: _f, defaultFilter: _df, onFilterChange: _of, onSelectTask: _ost, onApprove: _oa, onReject: _or, onNewTask: _on, onAgentsFilter: _oaf, onCloseDetail: _ocd, onTogglePanel: _otp, onOpen: _oo, ...rest } = props;
  const labels = { ...defaultLabels, ...labelsProp };
  return (
    <AgentFrame
      {...rest}
      shell={shell}
      brand="Fieldwork"
      activeId="Inbox"
      nav={[
        navSection("a", ["Thread", "Inbox", "Tasks", "Memory", "Skills"], { Inbox: labels.inboxBadge }),
        navSection("w", ["Schedules", "Activity", "Usage", "Permissions", "Settings"], {}, "Workspace"),
      ]}
      asideWidth={366}
      aside={panel}
    >
      {main}
    </AgentFrame>
  );
}

/**
 * Agent inbox board without the sidebar: a toolbar, the columns (or the list) and the detail panel beside them.
 * The app owns the clock (`live` is off), the selection and what happens to a task (`onOpen`).
 */
export function AgentInboxBoard({ live = false, className, ...props }: AgentInboxBoardProps & HTMLAttributes<HTMLDivElement>) {
  const { tasks: _t, columns: _c, tabs: _tb, labels: _l, selectedId: _s, selected: _sel, view: _v, defaultView: _dv, onViewChange: _ov, filter: _f, defaultFilter: _df, onFilterChange: _of, onSelectTask: _ost, onApprove: _oa, onReject: _or, onNewTask: _on, onAgentsFilter: _oaf, onCloseDetail: _ocd, onTogglePanel: _otp, onOpen: _oo, ...rest } = props;
  const { main, panel } = useBoardParts({ ...props, live });
  return (
    <div {...rest} className={cn("@container/main flex h-full min-h-0 w-full", className)}>
      <div className="min-w-0 flex-1">{main}</div>
      {panel && <aside className="flex w-[22.875rem] shrink-0 flex-col border-l border-line @max-[52rem]/main:hidden">{panel}</aside>}
    </div>
  );
}
void Check;
export type { ReactNode };
