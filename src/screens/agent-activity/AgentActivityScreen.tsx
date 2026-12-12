/**
 * Screen: agent activity (Fieldwork). Filterable log of what the agent did (grouped by day) with a detail panel
 * for the selected action (what happened, why it could, how to take it back).
 * Reuses: screens/_shared/{agent-frame,agent-bits}, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { ChevronRight, ClipboardList, Search, Undo2, ArrowUpFromLine } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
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
  /** Header title and accessible name of the filter tabs. */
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
  /** Accessible name of the detail tab's close button. */
  closeTab: string;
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
  closeTab: "Close tab",
  togglePanel: "Toggle panel",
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
      nav={[
        navSection("a", ["Thread", "Inbox", "Tasks", "Memory"], { Inbox: labels.inboxBadge }),
        navSection("w", ["Schedules", "Activity", "Usage", "Permissions", "Settings"], {}, "Workspace"),
      ]}
      aside={
        current && (
        <DetailPanel
          tab={current.title}
          tabIcon={<ClipboardList />}
          onClose={onCloseDetail && (() => onCloseDetail(current.id, current))}
          onTogglePanel={onTogglePanel}
          labels={{ closeTab: labels.closeTab, togglePanel: labels.togglePanel }}
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex size-[2.375rem] shrink-0 items-center justify-center rounded-lg bg-white [&_svg]:size-6">{current.icon}</span>
            <div className="min-w-0">
              <div className="truncate text-[1.0625rem] font-medium leading-6 text-fg">{current.title}</div>
              <div className="text-[0.8125rem] text-muted">
                {detail.app} · {detail.account}
              </div>
            </div>
          </div>
          <div className="mt-4">
            <KeyValue label={labels.when}>
              {detail.when} <span className="text-[#909096]">· {detail.whenAgo}</span>
            </KeyValue>
            <KeyValue label={labels.task}>
              <span className="inline-flex items-center gap-1.5">
                {detail.task}
                <ChevronRight className="size-3.5 text-[#909096]" />
              </span>
            </KeyValue>
            <KeyValue label={labels.cost}>{detail.cost}</KeyValue>
          </div>
          <Caption className="mt-5">{labels.whatHappened}</Caption>
          <div className="mt-2 rounded-lg border border-line bg-sunken p-2.5">
            {detail.fields.map((f) => (
              <div key={f.label} className="flex min-h-7 items-center text-[0.875rem]">
                <span className="w-[4.5rem] shrink-0 pl-1 text-muted">{f.label}</span>
                <span className="text-fg">{f.value}</span>
              </div>
            ))}
            <p className="mt-2 border-l-2 border-line-strong pl-3 text-[0.8125rem] leading-5 text-muted">{detail.quote}</p>
          </div>
          <Caption className="mt-5">{labels.whyCould}</Caption>
          <div className="mt-2 p-1">
            <div className="flex items-center gap-2 text-[0.875rem] text-fg">
              <Dot className="bg-warning" />
              {detail.approvedLabel}
            </div>
            <div className="mt-1 pl-0.5 text-[0.875rem] text-muted">{detail.approvedText}</div>
            <div className="mt-2 flex items-center justify-between text-[0.875rem]">
              <span className="inline-flex items-center gap-2 text-fg">
                <ArrowUpFromLine className="size-4 stroke-[1.5] text-muted" />
                {detail.permission.label}
              </span>
              <button type="button" onClick={() => onOpenPermissions?.(current.id, current)} className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-[0.8125rem] text-muted hover:bg-white/[0.04] hover:text-fg">
                {detail.permission.link}
                <ChevronRight className="size-3.5" />
              </button>
            </div>
          </div>
          <Caption className="mt-5">{labels.takingBack}</Caption>
          <div className="mt-2 flex items-center justify-between gap-3 p-1">
            <div>
              <div className="text-[0.875rem] text-fg">{detail.undo.title}</div>
              <div className="text-[0.8125rem] text-[#909096]">{detail.undo.hint}</div>
            </div>
            <Button variant="secondary" size="sm" leadingIcon={<Undo2 />} onClick={() => onUndo?.(current.id, current)}>
              {detail.undo.action}
            </Button>
          </div>
        </DetailPanel>
        )
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[2.875rem] shrink-0 items-center gap-3 border-b border-line px-3 @max-[44rem]/main:h-auto @max-[44rem]/main:flex-wrap @max-[44rem]/main:py-1.5">
          <span className="px-2 text-[0.875rem] font-medium text-fg">{labels.title}</span>
          <PillTabs tabs={tabs} value={filter} onValueChange={setFilter} aria-label={labels.title} className="@max-[44rem]/main:max-w-full @max-[44rem]/main:flex-wrap" />
          <label className="ml-auto flex h-8 w-[14.5rem] items-center @max-[44rem]/main:ml-0 @max-[44rem]/main:w-full gap-2 rounded-lg bg-surface px-2.5 text-[#909096] focus-within:ring-1 focus-within:ring-line-strong">
            <Search className="size-4 stroke-[1.5]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.search} aria-label={labels.search} className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-[#909096]" />
          </label>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-2.5 pb-2.5 pt-[0.8125rem]">
          {rows.length === 0 && <div className="px-3 py-6 text-center text-[0.875rem] text-muted">{labels.empty}</div>}
          {groups.map((g) => (
            <section key={g.id} className="mb-4">
              <div className="mb-1.5 flex h-8 items-center gap-2 rounded-lg bg-[#1e1e1e] px-3 text-[0.875rem] font-medium text-fg">
                {g.id}
                <span className="rounded-md bg-raised px-1.5 text-[0.75rem] leading-[1.125rem] text-muted">{g.count}</span>
              </div>
              {shown
                .filter((r) => r.group === g.id)
                .map((r) => (
                  <div
                    key={r.id}
                    onClick={() => choose(r)}
                    className={cn(
                      "flex h-[3.8125rem] cursor-pointer items-center gap-3 rounded-lg px-3 transition-colors duration-150 hover:bg-white/[0.03]",
                      r.id === current.id && "bg-[#202022] hover:bg-[#202022]",
                    )}
                  >
                    <div
                      role="button"
                      tabIndex={0}
                      aria-pressed={r.id === current.id}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          choose(r);
                        }
                      }}
                      className="flex h-full min-w-0 flex-1 items-center gap-3 rounded-md"
                    >
                      <span className="w-[2.625rem] shrink-0 text-[0.875rem] text-[#909096]">{r.time}</span>
                      <span className="inline-flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white text-[#18181a] [&_svg]:size-[1.375rem]">{r.icon}</span>
                      <div className={cn("min-w-0 flex-1", r.state === "undone" && "opacity-60")}>
                        <div className={cn("truncate text-[0.875rem] text-fg", r.state === "undone" && "line-through")}>{r.title}</div>
                        <div className={cn("flex items-center gap-1.5 text-[0.8125rem]", r.state === "undone" ? "text-[#cdcdd0]" : "text-muted")}>
                          <Dot className={r.mode === "own" ? "bg-info" : "bg-warning"} />
                          {r.mode === "own" ? labels.own : labels.approved}
                          <span className={r.state === "undone" ? undefined : "text-[#909096]"}>· {r.context}</span>
                        </div>
                      </div>
                    </div>
                    {r.state === "undo" && (
                      <Button
                        variant="secondary"
                        size="sm"
                        leadingIcon={<Undo2 />}
                        onClick={(e) => {
                          e.stopPropagation();
                          onUndo?.(r.id, r);
                        }}
                      >
                        {labels.undo}
                      </Button>
                    )}
                    {r.state === "final" && <span className="inline-flex items-center gap-1.5 text-[0.8125rem] text-[#909096]"><ArrowUpFromLine className="size-3.5" />{labels.final}</span>}
                    {r.state === "undone" && <span className="rounded-md bg-raised px-2 text-[0.75rem] leading-[1.375rem] text-muted">{labels.undone}</span>}
                  </div>
                ))}
            </section>
          ))}
        </div>
      </div>
    </AgentFrame>
  );
}
void modeText;
