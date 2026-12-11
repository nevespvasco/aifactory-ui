/**
 * Screen: agent memory (Fieldwork). What the agent remembers, grouped (About you, Northwind, ...), with use counts
 * that tick live, and a detail panel for the selected memory (where it came from, where it was used, forget).
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Brain, ChevronDown, ChevronRight, FileText, FolderOpen, Globe, Inbox, MessageCircle, Plus, Search, Trash2, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import { AgentFrame, DetailPanel, navSection, type AgentShell } from "../_shared/agent-frame";
import { Caption, KeyValue, PillTabs } from "../_shared/agent-bits";
import { useSimClock } from "../_shared/use-sim-clock";

export interface MemoryRow {
  id: string;
  text: string;
  /** Where it was learned from: "Thread", "You", "Decision", a file name. */
  source: string;
  uses: number;
  /** "26m". */
  last: string;
  /** Live bump: at `at` seconds the row shows the new count and last-used text. */
  bump?: { at: number; uses: number; last: string };
}

export interface MemoryGroup {
  id: string;
  label: string;
  rows: MemoryRow[];
}

export interface MemoryDetail {
  appliesTo: string;
  learned: string;
  used: string;
  cameFrom: { question: string; answer: string; meta: string; open: string };
  usedIn: { id: string; icon: ReactNode; title: string; note: string }[];
}

/** Every fixed text of the screen, so it can be translated. */
export interface AgentMemoryLabels {
  /** Placeholder and accessible name of the search field. */
  search: string;
  /** "Remember" button. */
  remember: string;
  /** Detail key: where the memory applies. */
  appliesTo: string;
  /** Detail key: when it was learned. */
  learned: string;
  /** Detail key: how often it was used. */
  used: string;
  /** Caption of the "where it came from" block. */
  cameFrom: string;
  /** Caption of the "where it was used" list. */
  usedWhere: string;
  /** Forget button. */
  forget: string;
  /** Badge on the Inbox sidebar item. */
  inboxBadge: string;
  /** Accessible name of the tab strip. */
  memory: string;
  /** Accessible name of the detail tab's close button. */
  closeTab: string;
  /** Accessible name of the detail panel toggle. */
  togglePanel: string;
  /** Detail tab title when there is no memory to show. */
  noMemory: string;
  /** Detail body when there is no memory to show. */
  noMemoryHint: string;
}

const defaultLabels: AgentMemoryLabels = {
  search: "Search memory",
  remember: "Remember",
  appliesTo: "Applies to",
  learned: "Learned",
  used: "Used",
  cameFrom: "Where it came from",
  usedWhere: "Where it was used",
  forget: "Forget",
  inboxBadge: "5",
  memory: "Memory",
  closeTab: "Close tab",
  togglePanel: "Toggle panel",
  noMemory: "No memory",
  noMemoryHint: "Nothing remembered yet",
};

export interface AgentMemoryScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  groups: MemoryGroup[];
  tabs: { id: string; label: string; count?: number; hot?: boolean }[];
  /** Memory shown in the detail panel at load (use `selected` to control it). */
  selectedId: string;
  /** Controlled selected memory id; `onSelectedChange` reports every change. */
  selected?: string;
  /** Called with the memory id when the selected memory changes. */
  onSelectedChange?: (id: string) => void;
  /** Controlled tab id. */
  tab?: string;
  /** Tab id at load when uncontrolled. Default "saved". */
  defaultTab?: string;
  /** Called with the tab id when the tab changes. */
  onTabChange?: (id: string) => void;
  /** Controlled search text. */
  query?: string;
  /** Search text at load when uncontrolled. */
  defaultQuery?: string;
  /** Called with the text when the search field changes. */
  onQueryChange?: (query: string) => void;
  /** Controlled open state of the groups by group id (missing ids are open). */
  openGroups?: Record<string, boolean>;
  /** Open state of the groups at load when uncontrolled. */
  defaultOpenGroups?: Record<string, boolean>;
  /** Called with the whole map when a group is opened or closed. */
  onOpenGroupsChange?: (open: Record<string, boolean>) => void;
  /** Controlled ids of the memories that were forgotten (hidden from the list). */
  forgotten?: string[];
  /** Forgotten ids at load when uncontrolled. */
  defaultForgotten?: string[];
  /** Called with the ids when a memory is forgotten. */
  onForgottenChange?: (ids: string[]) => void;
  detail: MemoryDetail;
  /** Translated texts; English by default. */
  labels?: Partial<AgentMemoryLabels>;
  autoPlay?: boolean;
  /** Called with the memory id and the memory when Forget is pressed (the row is also hidden). */
  onForget?: (id: string, row: MemoryRow) => void;
  /** Called when the Remember button is pressed. */
  onRemember?: () => void;
  /** Called with the memory id and the memory each time a row is pressed. */
  onSelectMemory?: (id: string, row: MemoryRow) => void;
  /** Called with the group id, the group and the new open state when a group heading is pressed. */
  onToggleGroup?: (id: string, group: MemoryGroup, open: boolean) => void;
  /** Called with the memory id and the memory when the "Open" link of "where it came from" is pressed. */
  onOpenSource?: (id: string, row: MemoryRow) => void;
  /** Called with the memory id and the memory when the detail tab's close button is pressed. */
  onCloseDetail?: (id: string, row: MemoryRow) => void;
  /** Called when the detail panel toggle is pressed. */
  onToggleDetail?: () => void;
}

/** Agent memory screen. */
export function AgentMemoryScreen({
  shell, groups, tabs, selectedId, selected, onSelectedChange, tab, defaultTab, onTabChange, query: queryProp, defaultQuery, onQueryChange, openGroups, defaultOpenGroups, onOpenGroupsChange, forgotten, defaultForgotten, onForgottenChange, detail, labels: labelsProp, autoPlay = true, onForget, onRemember, onSelectMemory, onToggleGroup, onOpenSource, onCloseDetail, onToggleDetail, ...rest
}: AgentMemoryScreenProps) {
  const labels = { ...defaultLabels, ...labelsProp };
  const t = useSimClock(autoPlay, 0, 1, 99, 200);
  const [sel, setSel] = useControllableState<string>({ value: selected, defaultValue: selectedId, onChange: onSelectedChange });
  const [open, setOpen] = useControllableState<Record<string, boolean>>({ value: openGroups, defaultValue: defaultOpenGroups ?? {}, onChange: onOpenGroupsChange });
  const [gone, setGone] = useControllableState<string[]>({ value: forgotten, defaultValue: defaultForgotten ?? [], onChange: onForgottenChange });
  const [filter, setFilter] = useControllableState<string>({ value: tab, defaultValue: defaultTab ?? "saved", onChange: onTabChange });
  const [query, setQuery] = useControllableState<string>({ value: queryProp, defaultValue: defaultQuery ?? "", onChange: onQueryChange });
  const all = groups.flatMap((g) => g.rows);
  const cur = all.find((r) => r.id === sel) ?? all[0];

  return (
    <AgentFrame
      {...rest}
      brand="Fieldwork"
      activeId="Memory"
      shell={shell}
      nav={[navSection("a", ["Thread", "Inbox", "Tasks", "Memory"], { Inbox: labels.inboxBadge }), navSection("w", ["Settings"], {}, "Workspace")]}
      asideWidth={389}
      aside={
        !cur ? (
          <DetailPanel tab={labels.noMemory} tabIcon={<Brain />} labels={labels} onTogglePanel={onToggleDetail}>
            <p className="text-[0.875rem] text-muted">{labels.noMemoryHint}</p>
          </DetailPanel>
        ) : (
        <DetailPanel tab={cur.text} tabIcon={<Brain />} labels={labels} onClose={() => onCloseDetail?.(cur.id, cur)} onTogglePanel={onToggleDetail}>
          <h2 className="text-[1.0625rem] font-medium leading-6 text-fg">{cur.text}</h2>
          <div className="mt-3">
            <KeyValue label={labels.appliesTo} labelWidth={78}>
              <span className="inline-flex items-center gap-1.5"><Globe className="size-4 stroke-[1.5] text-muted" />{detail.appliesTo}<ChevronDown className="size-3.5 text-[#909096]" /></span>
            </KeyValue>
            <KeyValue label={labels.learned} labelWidth={78}>{detail.learned}</KeyValue>
            <KeyValue label={labels.used} labelWidth={78}>{detail.used}</KeyValue>
          </div>
          <Caption className="mt-4">{labels.cameFrom}</Caption>
          <div className="mt-2 rounded-lg border border-line bg-sunken p-3">
            <p className="text-[0.875rem] leading-5 text-muted">{detail.cameFrom.question}</p>
            <p className="mt-1.5 border-l-2 border-line-strong pl-2.5 text-[0.875rem] leading-5 text-fg">{detail.cameFrom.answer}</p>
            <div className="mt-2 flex items-center justify-between text-[0.8125rem] text-[#909096]">
              {detail.cameFrom.meta}
              <button type="button" onClick={() => onOpenSource?.(cur.id, cur)} className="inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-muted hover:bg-white/[0.04] hover:text-fg">{detail.cameFrom.open}<ChevronRight className="size-3.5" /></button>
            </div>
          </div>
          <Caption className="mt-4" count={detail.usedIn.length}>{labels.usedWhere}</Caption>
          <ul className="mt-2 flex flex-col gap-1">
            {detail.usedIn.map((u) => (
              <li key={u.id} className="flex items-start gap-2.5 rounded-lg px-1 py-1.5 hover:bg-white/[0.03]">
                <span className="mt-0.5 text-muted [&_svg]:size-4 [&_svg]:stroke-[1.5]">{u.icon}</span>
                <div className="min-w-0 text-[0.875rem] leading-5">
                  <div className="text-fg">{u.title}</div>
                  <div className="text-[0.8125rem] text-muted">{u.note}</div>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => { setGone((g) => [...g, cur.id]); onForget?.(cur.id, cur); }} className="mt-3 inline-flex h-8 items-center gap-2 rounded-md px-1 text-[0.875rem] text-muted hover:bg-white/[0.04] hover:text-danger">
            <Trash2 className="size-4 stroke-[1.5]" />{labels.forget}
          </button>
        </DetailPanel>
        )
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[2.875rem] shrink-0 items-center gap-3 px-3 @max-[45rem]/main:h-auto @max-[45rem]/main:flex-wrap @max-[45rem]/main:py-1.5">
          <PillTabs tabs={tabs} value={filter} onValueChange={setFilter} aria-label={labels.memory} />
          <label className="ml-auto flex h-8 w-[14.5rem] items-center gap-2 rounded-lg bg-surface px-2.5 text-[#909096] focus-within:ring-1 focus-within:ring-line-strong @max-[45rem]/main:w-auto @max-[45rem]/main:min-w-[8rem] @max-[45rem]/main:flex-1">
            <Search className="size-4 stroke-[1.5]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.search} aria-label={labels.search} className="min-w-0 flex-1 bg-transparent text-[0.875rem] text-fg outline-none placeholder:text-[#909096]" />
          </label>
          <Button variant="secondary" size="sm" leadingIcon={<Plus />} onClick={onRemember}>{labels.remember}</Button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-[0.625rem] pb-3 pt-3">
          {groups.map((g) => {
            const rows = g.rows.filter((r) => !gone.includes(r.id));
            const isOpen = open[g.id] ?? true;
            return (
              <section key={g.id} className="mb-3">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => { setOpen((o) => ({ ...o, [g.id]: !isOpen })); onToggleGroup?.(g.id, g, !isOpen); }}
                  className="flex h-9 w-full items-center gap-2 rounded-lg bg-[#1e1e1e] px-3 text-[0.875rem] font-medium text-fg hover:bg-[#222]"
                >
                  <FolderOpen className="size-4 stroke-[1.5] text-muted" />
                  {g.label}
                  <span className="rounded-md bg-raised px-1.5 text-[0.75rem] font-normal leading-[1.125rem] text-muted">{rows.length}</span>
                  <ChevronDown className={cn("ml-auto size-3.5 text-[#909096] transition-transform", !isOpen && "-rotate-90")} />
                </button>
                {isOpen && (
                  <ul className="mt-1">
                    {rows.map((r) => {
                      const b = r.bump && t >= r.bump.at ? r.bump : undefined;
                      return (
                        <li key={r.id}>
                          <button
                            type="button"
                            aria-pressed={r.id === sel}
                            onClick={() => { setSel(r.id); onSelectMemory?.(r.id, r); }}
                            className={cn("flex h-[2.875rem] w-full items-center gap-3 rounded-lg px-3 text-left text-[0.875rem] transition-colors hover:bg-white/[0.03] @max-[40rem]/main:gap-2", r.id === sel && "bg-[#202022]")}
                          >
                            <SourceIcon source={r.source} />
                            <span className="min-w-0 flex-1 truncate text-fg">{r.text}</span>
                            <span className="w-[6.875rem] truncate text-right @max-[40rem]/main:w-[4.5rem] text-[0.8125rem] text-[#909096]">{r.source}</span>
                            <span className="w-[2.75rem] text-right text-[0.8125rem] text-muted @max-[40rem]/main:w-8">{b ? b.uses : r.uses}×</span>
                            <span className="w-[2.75rem] text-right text-[0.8125rem] text-muted @max-[40rem]/main:w-8">{b ? b.last : r.last}</span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      </div>
    </AgentFrame>
  );
}

function SourceIcon({ source }: { source: string }) {
  const Icon = source === "Thread" ? MessageCircle : source === "You" ? User : source === "Decision" ? Inbox : source.includes(".") ? FileText : Brain;
  return <Icon className="size-4 shrink-0 stroke-[1.5] text-[#909096]" />;
}
