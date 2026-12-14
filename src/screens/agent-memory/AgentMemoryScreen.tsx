/**
 * Screen: agent memory (Fieldwork). What the agent remembers, grouped (About you, Northwind, ...), with use counts
 * that tick live, and a detail panel for the selected memory (where it came from, where it was used, forget).
 * Reuses: screens/_shared/{agent-frame,agent-bits,use-sim-clock}, @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Brain, ChevronDown, ChevronRight, FileText, Folder, Globe, Inbox, Lightbulb, MessageCircle, Plus, Search, Trash2, User } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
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
  /** Colour of the group icon ("#4fb0fe"). */
  accent?: string;
  /** Group icon; a folder by default. */
  icon?: ReactNode;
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
  /** Title of the screen, accessible name of the detail panel and its tab strip. */
  memory: string;
  /** Accessible name of the tab strip. */
  show: string;
  /** Accessible name of the memory count next to the title; `{count}` is the number. */
  savedCount: string;
  /** Accessible name suffix of a group with several memories; `{count}` is the number. */
  groupCount: string;
  /** Accessible name suffix of a group with one memory. */
  groupCountOne: string;
  /** Accessible name of the detail tab's close button; `{tab}` is replaced by the tab label. */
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
  show: "Show",
  savedCount: "{count} saved",
  groupCount: "{count} memories",
  groupCountOne: "{count} memory",
  closeTab: "Close {tab}",
  togglePanel: "Close memory",
  noMemory: "No memory",
  noMemoryHint: "Nothing remembered yet",
};

export interface AgentMemoryScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. */
  shell?: AgentShell;
  groups: MemoryGroup[];
  tabs: { id: string; label: string; count?: number; hot?: boolean; countLabel?: string }[];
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
  /** Called with the memory id and the memory when the "Applies to" control is pressed. */
  onAppliesToPress?: (id: string, row: MemoryRow) => void;
}

/** Agent memory screen. */
export function AgentMemoryScreen({
  shell, groups, tabs, selectedId, selected, onSelectedChange, tab, defaultTab, onTabChange, query: queryProp, defaultQuery, onQueryChange, openGroups, defaultOpenGroups, onOpenGroupsChange, forgotten, defaultForgotten, onForgottenChange, detail, labels: labelsProp, autoPlay = true, onForget, onRemember, onSelectMemory, onToggleGroup, onOpenSource, onCloseDetail, onToggleDetail, onAppliesToPress, ...rest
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

  const memoryCount = all.length - all.filter((r) => gone.includes(r.id)).length;
  const [learnedText, learnedAgo] = splitMeta(detail.learned);
  const [usedText, usedAgo] = splitMeta(detail.used);
  const [metaText, metaAgo] = splitMeta(detail.cameFrom.meta);
  const fill = (tpl: string, vars: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));

  return (
    <AgentFrame
      {...rest}
      brand="Fieldwork"
      activeId="Memory"
      shell={shell}
      asideName={labels.memory}
      nav={[navSection("a", ["Thread", "Inbox", "Tasks", "Memory"], { Inbox: labels.inboxBadge }), navSection("w", ["Settings"], {}, "Workspace")]}
      asideWidth={389}
      aside={
        !cur ? (
          <DetailPanel tab={labels.noMemory} tabIcon={<Brain />} name={labels.memory} labels={labels} onTogglePanel={onToggleDetail}>
            <p className="px-[4.3px] text-[13.77px] text-muted">{labels.noMemoryHint}</p>
          </DetailPanel>
        ) : (
        <DetailPanel tab={cur.text} tabIcon={<Brain />} name={labels.memory} labels={labels} onClose={() => onCloseDetail?.(cur.id, cur)} onTogglePanel={onToggleDetail}>
          <h2 className="-mx-[6.8px] -mt-[6.8px] px-[6.8px] text-[15.89px] font-medium leading-8 text-fg">{cur.text}</h2>
          <div className="mt-3 px-[4.3px]">
            <KeyValue label={labels.appliesTo} labelWidth={80}>
              <button type="button" aria-label={`${labels.appliesTo}: ${detail.appliesTo}`} onClick={() => onAppliesToPress?.(cur.id, cur)} className="inline-flex h-[29.9px] items-center gap-[6px] rounded-[6px] pl-[11px] pr-[10.2px] text-[13.77px] font-medium text-fg outline-none transition-colors hover:bg-white/5 focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40">
                <Globe className="size-[14.5px] stroke-[1.5] text-subtle" />
                <span>{detail.appliesTo}</span>
                <ChevronDown className="size-[12.8px] text-subtle" />
              </button>
            </KeyValue>
            <KeyValue label={labels.learned} labelWidth={80}>
              <span className="inline-flex items-center gap-[6.8px] pl-[8.5px]">
                <Lightbulb className="size-[14.5px] stroke-[1.5] text-subtle" />
                <span>{learnedText}</span>
                {learnedAgo && <span className="text-[#909096] light:text-[#68686e]">· {learnedAgo}</span>}
              </span>
            </KeyValue>
            <KeyValue label={labels.used} labelWidth={80}>
              <span className="inline-flex items-center gap-[6.8px] pl-[8.5px]">
                <span>{usedText}</span>
                {usedAgo && <span className="text-[#909096] light:text-[#68686e]">· {usedAgo}</span>}
              </span>
            </KeyValue>
          </div>
          <Caption className="mt-[22px] px-[4.3px]">{labels.cameFrom}</Caption>
          <figure className="-mx-[6.8px] mt-[8.5px] rounded-[10.2px] bg-black/10 pb-[7.7px] pl-[11px] pr-[6px] pt-[10px]">
            <p className="text-[12.71px] leading-[18px] text-subtle">{detail.cameFrom.question}</p>
            <blockquote className="mt-2 pl-[10.2px] text-[13.77px] leading-[18px] text-fg [box-shadow:inset_2px_0_0_0_rgb(255_255_255/0.14)]">{detail.cameFrom.answer}</blockquote>
            <div className="mt-[9.7px] flex h-[25.6px] items-center justify-between text-[12.71px] text-[#909096] light:text-[#68686e]">
              <span className="inline-flex items-center gap-[6px]">
                <User className="size-[13.65px] stroke-[1.5] text-subtle" />
                <span>{metaText}</span>
                {metaAgo && <span className="text-[#909096] light:text-[#68686e]">· {metaAgo}</span>}
              </span>
              <button type="button" onClick={() => onOpenSource?.(cur.id, cur)} className="inline-flex h-full items-center gap-[6.8px] rounded-md px-[6px] text-subtle outline-none transition-colors hover:text-fg focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40">
                <span>{detail.cameFrom.open}</span>
                <ChevronRight className="size-[12.8px]" />
              </button>
            </div>
          </figure>
          <Caption className="mt-[22px] px-[4.3px]" count={detail.usedIn.length}>{labels.usedWhere}</Caption>
          <ul className="-mx-[6.8px] mt-[8.5px] rounded-[10.2px] bg-surface px-[11px] ring-card">
            {detail.usedIn.map((u, i) => (
              <li key={u.id} className={cn("flex items-center gap-3 px-[1.7px] py-[8.8px]", i > 0 && "[box-shadow:inset_0_0.5px_0_0_rgb(255_255_255/0.08)]")}>
                <span className="text-subtle [&_svg]:size-[13.65px] [&_svg]:stroke-[1.5]">{u.icon}</span>
                <div className="min-w-0">
                  <div className="text-[13.77px] leading-[19.2px] text-fg">{u.title}</div>
                  <div className="text-[12.71px] leading-[19.2px] text-subtle">{u.note}</div>
                </div>
              </li>
            ))}
          </ul>
          <button type="button" onClick={() => { setGone((g) => [...g, cur.id]); onForget?.(cur.id, cur); }} className="-ml-[4.3px] mt-[21px] inline-flex h-[29.9px] items-center gap-[7.7px] rounded-md px-[8.5px] text-[13.77px] font-medium text-fg-soft outline-none transition-colors hover:bg-white/[0.04] hover:text-danger focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40">
            <Trash2 className="size-[14.5px] stroke-[1.5]" />
            <span>{labels.forget}</span>
          </button>
        </DetailPanel>
        )
      }
    >
      <div className="flex h-full flex-col">
        <header className="flex h-[51.2px] shrink-0 items-center gap-3 pl-[21.3px] pr-[12.8px] [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.08)] @max-[45rem]/main:h-auto @max-[45rem]/main:flex-wrap @max-[45rem]/main:py-1.5">
          <div className="flex items-center gap-[8.5px] text-[13.77px]">
            <h1 className="font-medium text-fg">{labels.memory}</h1>
            <span aria-label={fill(labels.savedCount, { count: memoryCount })} className="tabular-nums text-[#909096] light:text-[#68686e]">{memoryCount}</span>
          </div>
          <PillTabs tabs={tabs} value={filter} onValueChange={setFilter} aria-label={labels.show} />
          <label className="ml-auto flex h-[30px] w-[233px] items-center gap-[6.8px] rounded-[6px] bg-white/6 px-[8.5px] text-[#909096] light:text-[#68686e] focus-within:ring-1 focus-within:ring-line-strong @max-[45rem]/main:w-auto @max-[45rem]/main:min-w-[8rem] @max-[45rem]/main:flex-1">
            <Search className="size-[14.5px] shrink-0 stroke-[1.5]" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={labels.search} aria-label={labels.search} className="h-full min-w-0 flex-1 bg-transparent text-[13.77px] text-fg outline-none placeholder:text-[#909096]" />
          </label>
          <button type="button" aria-label={labels.remember} onClick={onRemember} className="inline-flex h-[29.9px] shrink-0 items-center gap-[6.8px] rounded-[6px] bg-surface pl-[8.5px] pr-[10.2px] text-[13.77px] font-medium text-fg outline-none ring-card focus-visible:outline focus-visible:outline-1 focus-visible:outline-white/40">
            <Plus className="size-[14.5px] stroke-[1.5] text-subtle" />
            <span>{labels.remember}</span>
          </button>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto px-[8.5px] pb-3 pt-[8.5px]">
          {groups.map((g) => {
            const rows = g.rows.filter((r) => !gone.includes(r.id));
            const isOpen = open[g.id] ?? true;
            return (
              <section key={g.id} className="mb-[14.5px]">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => { setOpen((o) => ({ ...o, [g.id]: !isOpen })); onToggleGroup?.(g.id, g, !isOpen); }}
                  className="flex h-[35.8px] w-full items-center gap-[8.5px] rounded-[10.2px] bg-[#1e1e1e] px-[12.8px] text-[13.24px] font-medium text-fg outline-none transition-colors hover:bg-[#222] focus-visible:ring-1 focus-visible:ring-white/40"
                >
                  <span className="inline-flex shrink-0 text-muted [&_svg]:size-[14.5px] [&_svg]:stroke-[1.5]" style={g.accent ? { color: g.accent } : undefined}>{g.icon ?? <Folder />}</span>
                  <span>{g.label}</span>
                  <span className="ml-[0.9px] inline-flex h-[18.8px] min-w-[22px] items-center justify-center rounded-[6px] bg-surface px-[6.8px] text-[12.18px] font-normal tabular-nums text-muted [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.07)]"><span aria-hidden>{rows.length}</span><span className="sr-only">{fill(rows.length === 1 ? labels.groupCountOne : labels.groupCount, { count: rows.length })}</span></span>
                  <ChevronDown className={cn("ml-auto size-[14.5px] text-[#909096] transition-transform", !isOpen && "-rotate-90")} />
                </button>
                {isOpen && (
                  <ul className="mt-[6px] space-y-[2.6px]">
                    {rows.map((r) => {
                      const b = r.bump && t >= r.bump.at ? r.bump : undefined;
                      return (
                        <li key={r.id}>
                          <button
                            type="button"
                            aria-pressed={r.id === sel}
                            onClick={() => { setSel(r.id); onSelectMemory?.(r.id, r); }}
                            className={cn("flex h-[42.7px] w-full items-center rounded-[8.5px] pl-[13.65px] pr-[12.8px] text-left text-[13.77px] outline-none transition-colors hover:bg-white/[0.03] focus-visible:ring-1 focus-visible:ring-white/40", r.id === sel && "bg-white/6 hover:bg-white/6")}
                          >
                            <SourceIcon source={r.source} />
                            <span className="ml-[14.5px] min-w-0 flex-1 truncate text-fg">{r.text}</span>
                            <span className="ml-3 w-[102px] truncate text-right text-[12.71px] text-[#909096] light:text-[#68686e] @max-[40rem]/main:w-[4.5rem]">{r.source}</span>
                            <span className="ml-3 w-[49.5px] text-right text-[12.71px] tabular-nums text-muted @max-[40rem]/main:w-8">{b ? b.uses : r.uses}×</span>
                            <span className="ml-3 w-[30.7px] text-right text-[12.71px] tabular-nums text-subtle @max-[40rem]/main:w-8">{b ? b.last : r.last}</span>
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

/** Splits "From a decision · 16 days ago" into its text and its muted tail. */
function splitMeta(v: string): [string, string] {
  const i = v.indexOf(" · ");
  return i < 0 ? [v, ""] : [v.slice(0, i), v.slice(i + 3)];
}

function SourceIcon({ source }: { source: string }) {
  const Icon = source === "Thread" ? MessageCircle : source === "You" ? User : source === "Decision" ? Inbox : source.includes(".") ? FileText : Brain;
  return <Icon className="size-[14.5px] shrink-0 stroke-[1.5] text-subtle" />;
}
