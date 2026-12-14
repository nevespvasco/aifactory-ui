/**
 * Screen: agent inbox board (Fieldwork). Kanban of agent tasks (Needs you / Running / Done) with live timers
 * and a detail panel for the selected task (approve / reject, status, sources, what it did).
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/{button,icon-button,spinner}, agent-inbox types.
 */
import { useState, type HTMLAttributes, type ReactNode } from "react";
import { Columns3, Filter, Inbox, List, Search, SquareTerminal } from "lucide-react";
import { Tabs as TabsPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import type { AgentInboxItem, AgentInboxLogEntry } from "@/components/agent-inbox";
import { AgentFrame, DetailPanel, navSection, type AgentShell } from "../_shared/agent-frame";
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
  /** Accessible name of the detail panel (task). */
  task: string;
  /** Accessible name of the detail tab's close button. */
  closeTab: string;
  /** Accessible name of the detail panel toggle. */
  togglePanel: string;
  /** Live summary read to screen readers: tasks that need the user, tasks running. */
  summary: (needs: number, running: number) => string;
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
  task: "Task",
  view: "View",
  empty: "No tasks yet",
  closeTab: "Close {tab}",
  togglePanel: "Close task",
  summary: (needs, running) => `${needs} need you, ${running} running`,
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

function Glyph({ task, animate, className }: { task: BoardTask; animate?: boolean; className?: string }) {
  if (!task.glyph || !task.color) return <span aria-hidden className="size-[6px] shrink-0 rounded-full bg-subtle" />;
  const rows = task.glyph;
  return (
    <span aria-hidden className={cn("grid size-[12.8px] shrink-0 grid-cols-[repeat(3,3.41px)] grid-rows-[repeat(3,3.41px)] gap-[1.28px]", className)}>
      {animate && <style href="ui-aib-pixel" precedence="default">{"@keyframes ui-aib-pixel{0%,100%{opacity:1}50%{opacity:.25}}"}</style>}
      {[0, 1, 2].flatMap((y) =>
        [0, 1, 2].map((x) =>
          rows[y]?.[x] === "1" ? (
            <i
              key={`${x}-${y}`}
              className={cn("block rounded-[0.85px]", animate && "animate-[ui-aib-pixel_1.2s_ease-in-out_infinite_both]")}
              style={{ background: task.color, animationDelay: animate ? `${(x + y) * 0.12}s` : undefined }}
            />
          ) : (
            <span key={`${x}-${y}`} />
          ),
        ),
      )}
    </span>
  );
}

const STATUS_COLOR = { waiting: "#e6c24d", failed: "#ff6b5f", running: "#4fb0fe", done: "#5fc88a" } as const;

function StatusIcon({ s, className }: { s: BoardTask["status"]; className?: string }) {
  const color = STATUS_COLOR[s];
  const base = cn("shrink-0", s === "running" ? "size-[15.4px]" : "size-[13.65px]", className);
  const tint = { color };
  if (s === "waiting")
    return (
      <svg aria-hidden viewBox="0 0 16 16" className={base} style={tint} fill="currentColor">
        <path fillRule="evenodd" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round" d="M8 1.8 15 14H1Zm-.7 4.4v3.8h1.4V6.2Zm0 5v1.4h1.4v-1.4Z" />
      </svg>
    );
  if (s === "failed")
    return (
      <svg aria-hidden viewBox="0 0 16 16" className={base} style={tint}>
        <circle cx="8" cy="8" r="7" fill="currentColor" />
        <path d="M8 4.5v4M8 11h.01" stroke="#1b1b1e" strokeWidth="1.6" strokeLinecap="round" fill="none" />
      </svg>
    );
  if (s === "running")
    return (
      <svg aria-hidden viewBox="0 0 16 16" className={cn(base, "animate-[spin_0.9s_linear_infinite]")} style={tint} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <circle cx="8" cy="8" r="6" opacity=".25" />
        <path d="M14 8a6 6 0 0 0-6-6" />
      </svg>
    );
  return (
    <svg aria-hidden viewBox="0 0 16 16" className={base} style={tint}>
      <circle cx="8" cy="8" r="7" fill="currentColor" />
      <path d="m5 8.2 2 2 4-4.2" stroke="#1b1b1e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  );
}

const focusRing = "outline-none focus-visible:outline-solid focus-visible:outline-[1.5px] focus-visible:-outline-offset-[1.5px] focus-visible:outline-[#4fb0fe]/60";

function DetailRow({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex h-[30.3px] items-center text-[13.77px]">
      <dt className="w-[80.2px] shrink-0 text-subtle">{label}</dt>
      <dd className="flex min-w-0 flex-1 items-center gap-[8.5px] text-fg [&_svg]:shrink-0">{children}</dd>
    </div>
  );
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
          name={labels.task}
          tab={cur.title}
          tabIcon={<Inbox />}
          onClose={onCloseDetail && (() => onCloseDetail(cur.id, cur))}
          onTogglePanel={onTogglePanel}
          labels={{ closeTab: labels.closeTab, togglePanel: labels.togglePanel }}
          className="px-[8.53px]"
        >
          <h2 className="mt-[7.9px] text-[15.89px] font-medium leading-[22.2px] text-fg">{cur.title}</h2>
          <p className="mt-[9.4px] text-[13.77px] leading-[21.3px] text-fg-soft">{cur.description}</p>
          {(onOpen || (cur.status === "waiting" && cur.approval)) && (
            <div className="mt-[14.2px] flex gap-[10.24px]">
              {onOpen && (
                <button type="button" onClick={() => onOpen(cur.id, cur)} className={cn("h-[29.9px] rounded-[8.5px] bg-surface px-[11.95px] text-[13.24px] font-medium text-fg ring-card transition-colors hover:bg-white/5", focusRing)}>{labels.open}</button>
              )}
              {cur.status === "waiting" && cur.approval && (
                <>
                  <button type="button" onClick={() => decide("running", onApprove)} className={cn("h-[29.9px] rounded-[8.5px] bg-fg px-[11.95px] text-[13.24px] font-medium text-surface transition-colors hover:bg-white", focusRing)}>{labels.approve}</button>
                  <button type="button" onClick={() => decide("failed", onReject)} className={cn("h-[29.9px] rounded-[8.5px] bg-surface px-[11.95px] text-[13.24px] font-medium text-fg ring-card transition-colors hover:bg-white/5", focusRing)}>{labels.reject}</button>
                </>
              )}
            </div>
          )}
          <dl className="mt-[20.8px]">
            <DetailRow label={labels.status}>
              <StatusIcon s={cur.status} />
              <span>{cur.statusText}</span>
              <span className="tabular-nums text-subtle">{time(cur)}</span>
            </DetailRow>
            <DetailRow label={labels.agent}>
              <Glyph task={cur} className="ml-[1.7px] mr-[2.6px]" />
              <span>{cur.agent}</span>
            </DetailRow>
            <DetailRow label={labels.sources}>
              <Search className="size-[13.65px] stroke-[1.5] text-subtle" />
              <span className="tabular-nums">{labels.read(cur.searches ?? 0)}</span>
            </DetailRow>
            <DetailRow label={labels.tools}>
              <SquareTerminal className="size-[13.65px] stroke-[1.5] text-subtle" />
              <span className="tabular-nums">{labels.calls(cur.toolCalls ?? 0)}</span>
            </DetailRow>
          </dl>
          {cur.log && (
            <>
              <h3 className="mt-[20.3px] flex items-center gap-[6px] text-[12.71px] font-medium leading-[16px] text-subtle">
                {labels.whatItDid}
                <span className="font-normal tabular-nums text-subtle">{cur.log.length}</span>
              </h3>
              <ol className="mt-[14.2px] flex flex-col gap-[10.24px] rounded-[10.24px] bg-white/3 pb-[13.4px] pl-[29px] pr-[15.4px] pt-[12.2px]">
                {cur.log.map((l) => (
                  <li key={l.id} className="flex items-start gap-[20.5px] text-[13.77px] leading-[21.3px]">
                    <span className="min-w-0 flex-1 text-fg-soft">{l.text}</span>
                    <time className="shrink-0 text-subtle">{l.time}</time>
                  </li>
                ))}
              </ol>
            </>
          )}
        </DetailPanel>
  ) : null;

  const headBtn = cn("inline-flex h-[29.9px] items-center gap-[6px] rounded-[8.5px] text-[13.77px] transition-colors [&_svg]:size-[16.2px] [&_svg]:stroke-[1.5]", focusRing);
  const main = (
      <div className="relative flex h-full flex-col">
        <span role="status" className="sr-only">{labels.summary(items.filter((x) => x.status === "waiting" || x.status === "failed").length, items.filter((x) => x.status === "running").length)}</span>
        <header className="flex h-[51.2px] shrink-0 items-center gap-[8.5px] px-[12.8px] @max-[52rem]/main:h-auto @max-[52rem]/main:flex-wrap @max-[52rem]/main:py-1.5">
          <TabsPrimitive.Root value={filter} onValueChange={setFilter}>
            <TabsPrimitive.List aria-label={labels.tasks} className="flex items-center @max-[52rem]/main:flex-wrap">
              {tabs.map((x) => (
                <TabsPrimitive.Trigger
                  key={x.id}
                  value={x.id}
                  aria-controls={undefined}
                  className={cn("inline-flex h-[34.1px] items-center gap-[6px] whitespace-nowrap rounded-[8.5px] px-[12.8px] text-[13.77px] text-subtle transition-colors hover:text-fg data-[state=active]:bg-white/6 data-[state=active]:font-medium data-[state=active]:text-fg", focusRing)}
                >
                  {x.label}
                  <span className="text-[12.71px] font-normal tabular-nums text-subtle">{x.count}</span>
                </TabsPrimitive.Trigger>
              ))}
            </TabsPrimitive.List>
          </TabsPrimitive.Root>
          <div className="ml-auto flex items-center gap-[3.4px] @max-[52rem]/main:flex-wrap">
            {onAgentsFilter && <button type="button" onClick={onAgentsFilter} className={cn(headBtn, "px-[11.1px] text-subtle hover:text-fg")}><Filter /><span>{labels.agents}</span></button>}
            <div role="radiogroup" aria-label={labels.view} className="flex gap-[1.7px]">
              {([["board", Columns3, labels.board], ["list", List, labels.list]] as const).map(([id, Icon, label]) => (
                <button key={id} type="button" role="radio" aria-label={label} aria-checked={view === id} onClick={() => setView(id)} className={cn(headBtn, "w-[29.9px] justify-center rounded-[7.7px]", view === id ? "bg-white/6 text-fg" : "text-subtle hover:text-fg")}>
                  <Icon />
                </button>
              ))}
            </div>
            {onNewTask && <button type="button" onClick={onNewTask} className={cn(headBtn, "ml-[5.1px] bg-fg px-[12.8px] font-medium text-surface hover:bg-white [&_svg]:size-[14.5px] [&_svg]:stroke-[2]")}><svg aria-hidden viewBox="0 0 16 16" fill="none" stroke="currentColor"><path d="M8 3v10M3 8h10" /></svg><span>{labels.newTask}</span></button>}
          </div>
        </header>
        <div className={cn("mt-[1.7px] flex min-h-0 flex-1 gap-[11.1px] overflow-y-auto px-[12.8px] pb-[12.8px]", view === "list" ? "flex-col" : "@max-[52rem]/main:flex-wrap @max-[52rem]/main:content-start")}>
          {tasks.length === 0 && <div className="w-full px-3 py-6 text-center text-[0.875rem] text-muted">{labels.empty}</div>}
          {cols.map((c) => {
            const list = items.filter((x) => c.statuses.includes(x.status));
            const head = c.id === "needs" || c.id === "needs-you" ? "waiting" : c.id === "running" ? "running" : "done";
            return (
              <section key={c.id} aria-label={c.label} className={cn("self-start rounded-[14.5px] bg-white/3", view === "board" ? "w-[268.8px] shrink-0 @max-[52rem]/main:max-w-full @max-[52rem]/main:grow" : "w-full")}>
                <header className="grid h-[42.7px] grid-cols-[1fr_auto_1fr] items-center px-[12.8px] pt-[5.1px]">
                  <StatusIcon s={head} className="size-[13.65px] justify-self-start" />
                  <span className="text-[11.66px] font-medium uppercase tracking-[0.93px] text-subtle">{c.label}</span>
                  <span className="inline-flex h-[21px] items-center justify-center justify-self-end rounded-[6px] bg-white/6 px-[4.27px] text-[12.19px] tabular-nums text-subtle">{list.length}</span>
                </header>
                <ul className="flex flex-col gap-[6px] px-[4.27px] pb-[6px]">
                  {list.map((x) => (
                    <li key={x.id} className="relative h-[125.4px] rounded-[10.24px] bg-surface ring-card [--in-y:8px] animate-[ui-in_0.42s_cubic-bezier(0.22,1,0.36,1)_both]">
                      <button
                        type="button"
                        aria-pressed={x.id === sel}
                        aria-label={`${x.title}${x.description ? ` ${x.description}` : ""} – ${x.statusText ?? x.status}${x.agent ? `, ${x.agent}` : ""}`}
                        onClick={() => choose(x)}
                        className={cn("absolute inset-0 flex flex-col rounded-[10.24px] pl-[17px] pr-[14.5px] pt-[14.5px] text-left transition-colors hover:bg-white/3", focusRing, x.id === sel && "ring-1 ring-inset ring-white/14")}
                      >
                        <span className="flex items-center gap-[10.24px] text-[13.77px] font-medium leading-[17px] text-fg"><Glyph task={x} animate={x.status === "running"} />{x.title}</span>{" "}
                        <span className="mt-[8.9px] line-clamp-3 block pl-[23px] text-[13.24px] leading-[20px] text-subtle">{x.description}</span>
                      </button>
                      <div className="pointer-events-none absolute left-[40.1px] right-[14.5px] top-[93px] flex h-[16.2px] items-center gap-[7.7px] text-[13.24px] text-fg-soft">
                        <StatusIcon s={x.status} />
                        <span className={cn(x.status !== "failed" && "tabular-nums")}>{time(x)}</span>
                        <span className="ml-auto flex items-center gap-[8.5px] text-[12.71px] tabular-nums text-subtle">
                          {x.searches !== undefined && <span className="inline-flex items-center gap-[4.27px]"><Search className="size-[12.8px] stroke-[1.5]" />{x.searches}</span>}
                          {x.toolCalls !== undefined && <span className="inline-flex items-center gap-[4.27px] pl-[8.5px] [box-shadow:-0.85px_0_0_0_rgb(255_255_255/0.14)]"><SquareTerminal className="size-[12.8px] stroke-[1.5]" />{x.toolCalls}</span>}
                        </span>
                      </div>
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
      asideName={labels.task}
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
export type { ReactNode };
