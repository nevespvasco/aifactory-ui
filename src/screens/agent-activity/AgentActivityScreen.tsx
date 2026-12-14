/**
 * Screen: agent activity (Fieldwork). Filterable log of what the agent did (grouped by day) with a detail panel
 * for the selected action (what happened, why it could, how to take it back).
 * Reuses: screens/_shared/{agent-frame,agent-bits}, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { ChevronRight, ClipboardList, Search, Undo2, ArrowUpFromLine } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { AgentFrame, DetailPanel, navSection, type AgentShell } from "../_shared/agent-frame";
import { Caption, Dot, KeyValue, PillTabs, type PillTab } from "../_shared/agent-bits";

export type ActivityMode = "own" | "approved";
export type ActivityState = "undo" | "final" | "undone";

export interface ActivityRow {
  id: string;
  /** "11:35". */
  time: string;
  /** App mark (28px tile). */
  icon: ReactNode;
  /** What happened. */
  title: string;
  /** Who decided. */
  mode: ActivityMode;
  /** Context after the mode ("Weekly update"). */
  context: string;
  state: ActivityState;
  /** Day group the row belongs to. */
  group: string;
}

export interface ActivityDetail {
  /** App label ("Gmail"). */
  app: string;
  /** "alex@fieldwork.co". */
  account: string;
  when: string;
  whenAgo: string;
  task: string;
  cost: string;
  fields: { label: string; value: string }[];
  quote: string;
  approvedLabel: string;
  approvedText: string;
  permission: { label: string; link: string };
  undo: { title: string; hint: string; action: string };
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentActivityLabels {
  /** Header title. */
  title: string;
  /** Placeholder and accessible name of the search field. */
  search: string;
  /** Mode text of a row the user approved. */
  approved: string;
  /** Mode text of a row the agent did on its own. */
  own: string;
  /** Undo button text in a row. */
  undo: string;
  /** Badge of an action that cannot be taken back. */
  final: string;
  /** Badge of an action that was undone. */
  undone: string;
  /** Detail section heading. */
  whatHappened: string;
  /** Detail section heading. */
  whyCould: string;
  /** Detail section heading. */
  takingBack: string;
  /** Trailing text of the Inbox sidebar item; empty hides it. */
  inboxBadge: string;
  /** Detail key: when. */
  when: string;
  /** Detail key: task. */
  task: string;
  /** Detail key: cost. */
  cost: string;
  /** Shown instead of the log when there are no rows. */
  empty: string;
  /** Accessible name of the detail tab's close button; `{tab}` is replaced by the tab label. */
  closeTab: string;
  /** Accessible name of the filter tabs. */
  show: string;
  /** Accessible name of the detail panel and its tab strip. */
  detail: string;
  /** Accessible name prefix of the detail's task link ("Open task: Weekly update"). */
  openTask: string;
  /** Accessible name of the detail panel toggle. */
  togglePanel: string;
}

const defaultLabels: AgentActivityLabels = {
  title: "Activity",
  search: "Search activity",
  approved: "You approved",
  own: "On its own",
  undo: "Undo",
  final: "Final",
  undone: "Undone",
  whatHappened: "What happened",
  whyCould: "Why it could",
  takingBack: "Taking it back",
  inboxBadge: "",
  when: "When",
  task: "Task",
  cost: "Cost",
  empty: "No activity yet",
  closeTab: "Close {tab}",
  show: "Show",
  detail: "Step",
  openTask: "Open task",
  togglePanel: "Close step",
};

export interface AgentActivityScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "onSelect"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  tabs: PillTab[];
  rows: ActivityRow[];
  /** Counts per group heading. */
  groups: { id: string; count: number }[];
  /** Id of the row selected at load (resyncs like before; use `selected` to control it). Defaults to the first row. */
  selectedId?: string;
  /** Controlled selected row id; `onSelect` reports every change. */
  selected?: string;
  /** Detail of the selected row (shown in the right panel). */
  detail: ActivityDetail;
  /** Translated texts; English by default. */
  labels?: Partial<AgentActivityLabels>;
  /** Active filter tab id (controlled). */
  filter?: string;
  /** Filter tab id at load when uncontrolled. Default "all". */
  defaultFilter?: string;
  /** Called with the tab id when the filter changes. */
  onFilterChange?: (id: string) => void;
  /** Search text (controlled). The screen does not filter by it: the app owns `rows`. */
  search?: string;
  /** Search text at load when uncontrolled. */
  defaultSearch?: string;
  /** Called with the text when the search field changes. */
  onSearchChange?: (value: string) => void;
  /** Called with the row id and the row when its Undo button (or the detail Undo) is pressed. */
  onUndo?: (id: string, row: ActivityRow) => void;
  /** Called with the row id and the row when a row is chosen. */
  onSelect?: (id: string, row: ActivityRow) => void;
  /** Called with the selected row id and row when the detail "Permissions" link is pressed. */
  onOpenPermissions?: (id: string, row: ActivityRow) => void;
  /** Called with the selected row id and row when the detail tab's close button is pressed. */
  onCloseDetail?: (id: string, row: ActivityRow) => void;
  /** Called when the detail panel toggle is pressed. */
  onTogglePanel?: () => void;
  /** Called with the selected row id and row when the detail's task link is pressed. */
  onOpenTask?: (id: string, row: ActivityRow) => void;
}

const modeText: Record<ActivityMode, string> = { own: "own", approved: "approved" };

/** Agent activity screen. */
export function AgentActivityScreen({
  shell,
  tabs,
  rows,
  groups,
  selectedId,
  selected,
  detail,
  labels: labelsProp,
  filter: filterProp,
  defaultFilter = "all",
  onFilterChange,
  search: searchProp,
  defaultSearch = "",
  onSearchChange,
  onUndo,
  onSelect,
  onOpenPermissions,
  onCloseDetail,
  onTogglePanel,
  onOpenTask,
  ...rest
}: AgentActivityScreenProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const [sel, setSel] = useControllableState<string | undefined>({ value: selected, defaultValue: selectedId ?? rows[0]?.id });
  const choose = (r: ActivityRow) => {
    setSel(r.id);
    onSelect?.(r.id, r);
  };
  const [filter, setFilter] = useControllableState<string>({ value: filterProp, defaultValue: defaultFilter, onChange: onFilterChange });
  const [query, setQuery] = useControllableState<string>({ value: searchProp, defaultValue: defaultSearch, onChange: onSearchChange });
  const current = rows.find((r) => r.id === sel) ?? rows[0];
  const shown = rows.filter((r) => filter === "all" || (filter === "own" && r.mode === "own") || (filter === "approved" && r.mode === "approved") || (filter === "undone" && r.state === "undone"));

  return (
    <AgentFrame
      {...rest}
      shell={shell}
      brand="Fieldwork"
      activeId="Activity"
      asideName={labels.detail}
      nav={[
        navSection("a", ["Thread", "Inbox", "Tasks", "Memory"], { Inbox: labels.inboxBadge }),
        navSection("w", ["Schedules", "Activity", "Usage", "Permissions", "Settings"], {}, "Workspace"),
      ]}
      aside={
        current && (
        <DetailPanel
          tab={current.title}
          tabIcon={<ClipboardList />}
          name={labels.detail}
          onClose={onCloseDetail && (() => onCloseDetail(current.id, current))}
          onTogglePanel={onTogglePanel}
          labels={{ closeTab: labels.closeTab, togglePanel: labels.togglePanel }}
        >
          <div className="px-[4.3px]">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-[38.4px] shrink-0 items-center justify-center rounded-[7.7px] bg-white [box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_0_rgb(0_0_0/0.05)] [&_svg]:size-[21.3px]">{current.icon}</span>
              <div className="min-w-0">
                <h2 className="truncate text-[15.89px] font-medium leading-6 text-fg">{current.title}</h2>
                <div className="text-[12.71px] leading-5 text-muted">
                  {detail.app} · {detail.account}
                </div>
              </div>
            </div>
            <div className="mt-[26px]">
              <KeyValue label={labels.when}>
                {detail.when} <span className="text-[#909096] light:text-[#68686e]">· {detail.whenAgo}</span>
              </KeyValue>
              <KeyValue label={labels.task}>
                <span className="inline-flex items-center gap-[6.8px]">
                  {detail.task}
                  <button type="button" aria-label={`${labels.openTask}: ${detail.task}`} onClick={() => onOpenTask?.(current.id, current)} className="inline-flex size-[25.6px] items-center justify-center rounded-md text-[#909096] light:text-[#68686e] outline-none hover:text-fg focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40">
                    <ChevronRight className="size-[12.8px]" />
                  </button>
                </span>
              </KeyValue>
              <KeyValue label={labels.cost}><span className="tabular-nums">{detail.cost}</span></KeyValue>
            </div>
          </div>
          <Caption className="mt-[22px] px-[4.3px]">{labels.whatHappened}</Caption>
          <div className="-mx-[4.3px] mt-[8.5px] rounded-[10.2px] bg-surface px-[12.8px] pb-[12.8px] pt-[8.5px] ring-card-soft">
            {detail.fields.map((f) => (
              <div key={f.label} className="flex h-[25.6px] items-center">
                <span className="w-[93px] shrink-0 text-[13.77px] text-muted">{f.label}</span>
                <span className="text-[13.77px] text-fg">{f.value}</span>
              </div>
            ))}
            <blockquote className="mt-[9.7px] pl-[10.2px] text-[13.77px] leading-[19.2px] text-fg-soft [box-shadow:inset_2px_0_0_0_rgb(255_255_255/0.07)]">{detail.quote}</blockquote>
          </div>
          <Caption className="mt-[22px] px-[4.3px]">{labels.whyCould}</Caption>
          <div className="-mx-[4.3px] mt-[8.5px] rounded-[10.2px] bg-surface pb-[11px] pt-[8.5px] ring-card-soft">
            <div className="px-[12.8px]">
              <div className="flex h-5 items-center gap-[6.8px] text-[12.71px] font-medium text-fg">
                <Dot className="bg-[#e6c24d]" />
                {detail.approvedLabel}
              </div>
              <p className="mt-[8.5px] text-[13.77px] leading-5 text-fg-soft">{detail.approvedText}</p>
            </div>
            <div className="mx-[12.8px] mt-[8.8px] flex h-[34px] items-center justify-between pr-[4.3px] pt-[7.7px] [box-shadow:inset_0_0.5px_0_0_rgb(255_255_255/0.07)]">
              <span className="inline-flex items-center gap-[6px] text-[13.24px] text-fg">
                <ArrowUpFromLine className="size-[13.65px] stroke-[1.5] text-subtle" />
                {detail.permission.label}
              </span>
              <button type="button" onClick={() => onOpenPermissions?.(current.id, current)} className="inline-flex items-center gap-0.5 rounded-md text-[12.71px] text-muted outline-none hover:text-fg focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40">
                {detail.permission.link}
                <ChevronRight className="size-[12.8px]" />
              </button>
            </div>
          </div>
          <Caption className="mt-[22px] px-[4.3px]">{labels.takingBack}</Caption>
          <div className="-mx-[4.3px] mt-[8.5px] flex items-center justify-between gap-3 rounded-[10.2px] bg-surface pb-[11px] pl-[12.8px] pr-[10.2px] pt-3 ring-card-soft">
            <div>
              <div className="text-[13.77px] leading-[18.3px] text-fg">{detail.undo.title}</div>
              <div className="text-[12.71px] leading-[18.3px] text-[#909096] light:text-[#68686e]">{detail.undo.hint}</div>
            </div>
            <button type="button" onClick={() => onUndo?.(current.id, current)} className="inline-flex h-[29.9px] shrink-0 items-center gap-[6.8px] rounded-[6px] bg-white/90 px-[8.5px] text-[13.77px] font-medium text-[#1b1b1e] outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/60 focus-visible:outline-offset-2">
              <Undo2 className="size-[14.5px] stroke-[1.5]" />
              <span>{detail.undo.action}</span>
            </button>
          </div>
        </DetailPanel>
        )
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[51.2px] shrink-0 items-center gap-3 pl-[21.3px] pr-[12.8px] [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.08)] @max-[44rem]/main:h-auto @max-[44rem]/main:flex-wrap @max-[44rem]/main:py-1.5">
          <h1 className="text-[13.77px] font-medium text-fg">{labels.title}</h1>
          <PillTabs tabs={tabs} value={filter} onValueChange={setFilter} aria-label={labels.show} className="@max-[44rem]/main:max-w-full @max-[44rem]/main:flex-wrap" />
          <label className="ml-auto flex h-[30px] w-[233px] items-center gap-[6.8px] rounded-[6px] bg-white/6 px-[8.5px] text-[#909096] light:text-[#68686e] focus-within:ring-1 focus-within:ring-line-strong @max-[44rem]/main:ml-0 @max-[44rem]/main:w-full">
            <Search className="size-[14.5px] shrink-0 stroke-[1.5]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.search} aria-label={labels.search} className="h-full min-w-0 flex-1 bg-transparent text-[13.77px] text-fg outline-none placeholder:text-[#909096]" />
          </label>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-[8.5px] pb-[8.5px] pt-[10.2px]">
          {rows.length === 0 && <div className="px-3 py-6 text-center text-[0.875rem] text-muted">{labels.empty}</div>}
          {groups.map((g) => (
            <section key={g.id} className="mb-4">
              <h2 className="mb-[4.3px] flex h-[34.1px] items-center gap-[9.4px] rounded-[10.2px] bg-[#1e1e1e] px-[12.8px] text-[13.24px] font-medium text-fg">
                <span>{g.id}</span>
                <span className="inline-flex h-[18.8px] min-w-[22px] items-center justify-center rounded-[6px] bg-surface px-[6.8px] text-[12.18px] font-normal text-muted [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.07)]">{g.count}</span>
              </h2>
              <ul className="space-y-[1.7px]">
                {shown
                  .filter((r) => r.group === g.id)
                  .map((r) => (
                    <li key={r.id} className={cn("relative flex h-[59.7px] items-center rounded-[8.5px] transition-colors hover:bg-white/[0.03]", r.id === current.id && "bg-white/6 hover:bg-white/6")}>
                      {/* The icon sits outside the row button (positioned over its spacer) so text inside an icon is not read as part of the button's visible label. */}
                      <span aria-hidden className="pointer-events-none absolute left-[65.7px] top-[16.2px] inline-flex size-[27.3px] items-center justify-center overflow-hidden rounded-[7.7px] bg-white text-[#18181a] [box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_0_rgb(0_0_0/0.05)] [&_svg]:size-[16.2px]">{r.icon}</span>
                      <button
                        type="button"
                        aria-pressed={r.id === current.id}
                        aria-label={`${r.time}, ${r.title}, ${r.mode === "own" ? labels.own : labels.approved}, ${r.context}`}
                        onClick={() => choose(r)}
                        className="flex h-full min-w-0 flex-1 items-center gap-[12.8px] rounded-[8.5px] pl-[12.8px] text-left outline-none focus-visible:ring-1 focus-visible:ring-white/40"
                      >
                        <span className="w-[40.1px] shrink-0 text-[12.71px] tabular-nums text-[#909096] light:text-[#68686e]">{r.time}</span>{" "}
                        <span aria-hidden className="size-[27.3px] shrink-0" />
                        <span className={cn("min-w-0 flex-1", r.state === "undone" && "opacity-60")}>
                          <span className={cn("block truncate text-[13.77px] leading-[18px] text-fg", r.state === "undone" && "line-through")}>{r.title}</span>{" "}
                          <span className={cn("flex items-center gap-[6px] text-[12.71px] leading-[18px]", r.state === "undone" ? "text-[#cdcdd0]" : "text-muted")}>
                            <Dot className={cn("mr-[0.8px]", r.state === "undone" ? "bg-white/28" : r.mode === "own" ? "bg-[#4fb0fe]" : "bg-[#e6c24d]")} />
                            {r.mode === "own" ? labels.own : labels.approved}
                            <span className={r.state === "undone" ? undefined : "text-[#909096] light:text-[#68686e]"}>· {r.context}</span>
                          </span>
                        </span>
                      </button>
                      <div className="flex min-w-[107.5px] shrink-0 items-center justify-end pr-[10.2px]">
                        {r.state === "undo" && (
                          <button
                            type="button"
                            aria-label={`${labels.undo}: ${r.title}`}
                            onClick={() => onUndo?.(r.id, r)}
                            className="inline-flex h-[27.3px] items-center gap-[6.8px] rounded-[6px] bg-surface pl-[8.5px] pr-[10.2px] text-[13.24px] font-medium text-fg outline-none ring-card-soft focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40"
                          >
                            <Undo2 className="size-[13.65px] stroke-[1.5] text-subtle" />
                            <span>{labels.undo}</span>
                          </button>
                        )}
                        {r.state === "final" && (
                          <span className="inline-flex items-center gap-[5px] text-[12.71px] text-[#909096] light:text-[#68686e]">
                            <ArrowUpFromLine className="size-[12.8px] stroke-[1.5]" />
                            {labels.final}
                          </span>
                        )}
                        {r.state === "undone" && <span className="mr-[6.8px] rounded-[4.3px] bg-white/6 px-[1.7px] text-[11.66px] font-medium leading-[14.5px] text-muted">{labels.undone}</span>}
                      </div>
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </AgentFrame>
  );
}
void modeText;
