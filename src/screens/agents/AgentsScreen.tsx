/**
 * Screen: agents list (card grid) + selected-agent panel.
 * Wiring: `shell`, filter / view / selection state (`x` / `defaultX` / `onXChange`), action callbacks, `labels`, root attributes.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, StatusTag, SectionLabel), @/components/{button,icon-button}, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { LayoutGrid, List, Plus, MessageSquare, PanelRight, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { useControllableState } from "@/lib/use-controllable-state";
import type { ScreenShell } from "../_layouts";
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
/** UI text of the agents screen that is not data. */
export interface AgentsLabels {
  gridView: string;
  listView: string;
  /** Accessible name of the "open panel" button in the detail header. */
  openPanel: string;
  /** Accessible name of the detail panel's close "x" (a button only when `onClosePanel` is given). */
  closeTab: string;
  /** Accessible name of the panel toggle at the top right of the detail panel. */
  togglePanel: string;
  /** Shown in the card grid when `agents` is empty. */
  noAgents: string;
}
const defaultLabels: AgentsLabels = {
  gridView: "Grid view",
  listView: "List view",
  openPanel: "Open panel",
  closeTab: "Close tab",
  togglePanel: "Toggle panel",
  noAgents: "No agents yet",
};

export type AgentsView = "grid" | "list";

export interface AgentsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children" | "onSelect"> {
  /** App wiring of the sidebar (navigation, search, user, translated text, `fluid`). Nav item ids are the English labels. */
  shell?: ScreenShell;
  /** Override the screen's fixed text (aria-labels, empty state). */
  labels?: Partial<AgentsLabels>;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  filters: AgentFilter[];
  newAgent: string;
  agents: AgentCardData[];
  /** Id of the card shown in the panel: the initial value, or the controlled one when `onSelectedIdChange` is passed. */
  selectedId?: string;
  detail: AgentDetailData;
  /** Called with the card id and the card each time a card is pressed. */
  onSelect?: (id: string, agent: AgentCardData) => void;
  /** Called with the next selected id when the selection changes. Makes `selectedId` controlled. */
  onSelectedIdChange?: (id: string) => void;
  /** Active filter tab id (controlled). */
  filter?: string;
  /** Initial filter tab id; the first filter by default. */
  defaultFilter?: string;
  /** Called with the filter id when a tab is chosen. */
  onFilterChange?: (id: string) => void;
  /** Card layout (controlled). */
  view?: AgentsView;
  /** Initial card layout; "grid" by default. */
  defaultView?: AgentsView;
  /** Called when the grid / list switch is used. */
  onViewChange?: (view: AgentsView) => void;
  /** Called by the "new agent" button in the header. */
  onNewAgent?: () => void;
  /** Called with the shown agent's id and the detail data when the detail "message" button is pressed. */
  onMessage?: (id: string, detail: AgentDetailData) => void;
  /** Called when the "open panel" button in the detail header is pressed. */
  onOpenPanel?: (id: string, detail: AgentDetailData) => void;
  /** Called when the "show all" button under the instructions is pressed. */
  onShowAllInstructions?: (id: string, detail: AgentDetailData) => void;
  /** Called by the link next to the skills title. */
  onOpenSkills?: (id: string, detail: AgentDetailData) => void;
  /** Called by the link next to the "can use" title. */
  onOpenPermissions?: (id: string, detail: AgentDetailData) => void;
  /** Called by the detail panel's close "x". When given, the "x" becomes a button. */
  onClosePanel?: () => void;
  /** Called by the detail panel's toggle (top right). */
  onTogglePanel?: () => void;
}

/** Agent directory with detail panel. */
export function AgentsScreen({
  shell, labels, workspace, nav, activeNav, filters, newAgent, agents, selectedId, detail, onSelect, onSelectedIdChange,
  filter: filterProp, defaultFilter, onFilterChange, view: viewProp, defaultView = "grid", onViewChange, onNewAgent, onMessage,
  onOpenPanel, onShowAllInstructions, onOpenSkills, onOpenPermissions, onClosePanel, onTogglePanel, ...rest
}: AgentsScreenProps) {
  const L = { ...defaultLabels, ...labels };
  const [filter, setFilter] = useControllableState<string>({ value: filterProp, defaultValue: defaultFilter ?? filters[0]?.id ?? "", onChange: onFilterChange });
  const [view, setView] = useControllableState<AgentsView>({ value: viewProp, defaultValue: defaultView, onChange: onViewChange });
  const [sel, setSel] = useControllableState<string>({
    value: onSelectedIdChange ? selectedId : undefined,
    defaultValue: selectedId ?? agents[0]?.id ?? "",
    onChange: onSelectedIdChange,
  });
  const grid = view === "grid";
  const d = detail;
  return (
    <AgentApp
      {...rest}
      shell={shell}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      asideWidth={369}
      header={
        <div role="tablist" className="flex items-center gap-1.5 @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-x-1 @max-[40rem]/main:gap-y-0.5">
          {filters.map((f) => (
            <button
              key={f.id}
              role="tab"
              type="button"
              aria-selected={filter === f.id}
              onClick={() => setFilter(f.id)}
              className={cn(
                "inline-flex h-[1.625rem] items-center gap-1.5 rounded-md border px-2 text-[0.875rem] @max-[40rem]/main:px-1.5 @max-[32rem]/main:gap-1 @max-[32rem]/main:px-1 @max-[32rem]/main:text-[0.8125rem]",
                filter === f.id ? "border-line-strong bg-raised text-fg" : "border-transparent text-muted hover:bg-white/[0.04] hover:text-fg",
              )}
            >
              {f.label}
              {f.count !== undefined && <span className="text-[0.75rem] text-[#909096] light:text-[#68686e]">{f.count}</span>}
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
                aria-label={g ? L.gridView : L.listView}
                aria-pressed={grid === g}
                onClick={() => setView(g ? "grid" : "list")}
                className={cn("inline-flex size-6 items-center justify-center rounded-[0.3125rem] text-muted hover:text-fg", grid === g && "bg-raised text-fg")}
              >
                {g ? <LayoutGrid className="size-3.5" /> : <List className="size-3.5" />}
              </button>
            ))}
          </div>
          <Button size="sm" variant="secondary" className="@max-[32rem]/main:w-7 @max-[32rem]/main:gap-0 @max-[32rem]/main:px-0 @max-[32rem]/main:text-[0px]" leadingIcon={<Plus />} onClick={onNewAgent}>
            {newAgent}
          </Button>
        </>
      }
      contentClassName="px-[2.875rem] pb-4 pt-1 @max-[48rem]/main:px-4"
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.name} icon={d.icon} onClose={onClosePanel} onTogglePanel={onTogglePanel} labels={{ closeTab: L.closeTab, togglePanel: L.togglePanel }} />
          <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-4 pt-[2.25rem] text-[0.875rem]">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 inline-flex size-6 items-center justify-center">{d.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[0.9375rem] font-medium leading-5 text-fg">{d.name}</div>
                <div className="truncate text-[0.8125rem] leading-5 text-muted">{d.role}</div>
              </div>
              <Button size="sm" variant="primary" className="shrink-0 px-2.5 text-[0.8125rem]" leadingIcon={<MessageSquare />} onClick={() => onMessage?.(sel, d)}>{d.messageLabel}</Button>
              <button type="button" aria-label={L.openPanel} onClick={() => onOpenPanel?.(sel, d)} className="inline-flex size-7 items-center justify-center rounded-md text-muted hover:bg-white/[0.05] hover:text-fg"><PanelRight className="size-4" /></button>
            </div>
            <dl className="mt-[2.1875rem] flex flex-col gap-2.5 text-[0.875rem]">
              {d.fields.map((f) => (
                <div key={f.label} className="flex items-center">
                  <dt className="w-[5.5rem] shrink-0 text-muted">{f.label}</dt>
                  <dd className="flex items-center gap-1.5 text-fg">{f.value}</dd>
                </div>
              ))}
            </dl>
            <SectionLabel className="mt-[2.125rem]" action={<span className="text-[0.75rem] text-[#909096] light:text-[#68686e]">{d.runsSummary}</span>}>{d.runsTitle}</SectionLabel>
            <div className="mt-3 flex h-[5.6875rem] gap-3">
              <div className="flex w-4 flex-col justify-between text-[0.75rem] leading-none text-[#909096] light:text-[#68686e]">{d.chartAxis.y.map((y) => <span key={y}>{y}</span>)}</div>
              <div className="relative flex flex-1 items-end justify-between gap-[0.875rem] px-1">
                <span aria-hidden className="absolute inset-x-0 top-[0.3125rem] border-t border-dashed border-line" />
                <span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
                {d.bars.map((b, i) => (
                  <span key={i} className={cn("relative flex-1 rounded-[0.125rem] bg-[#0a72d1]", i < (d.dimBars ?? 0) && "opacity-30")} style={{ height: `${Math.max(b, 0.06) * 100}%` }} />
                ))}
              </div>
            </div>
            <div className="mt-1 flex justify-between pl-5 text-[0.71875rem] text-[#909096] light:text-[#68686e]"><span>{d.chartAxis.x[0]}</span><span>{d.chartAxis.x[1]}</span></div>
            <SectionLabel className="mt-[1.9375rem]">{d.instructionsTitle}</SectionLabel>
            <div className="mt-2 rounded-lg bg-surface px-4 pb-3 pt-2.5 text-[0.83125rem] leading-[1.375rem] text-fg">
              <p className="line-clamp-4">{d.instructions}</p>
              <button type="button" onClick={() => onShowAllInstructions?.(sel, d)} className="mt-2 text-[0.8125rem] text-muted hover:text-fg">{d.showAll}</button>
            </div>
            <SectionLabel className="mt-[2.0625rem]" action={<button type="button" onClick={() => onOpenSkills?.(sel, d)} className="text-[0.8125rem] text-muted hover:text-fg">{d.skillsLink} ›</button>}>{d.skillsTitle}</SectionLabel>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {d.skills.map((s) => (
                <span key={s} className="inline-flex h-6 items-center gap-1.5 rounded-md border border-line px-2 text-[0.8125rem] text-fg"><Sparkles className="size-3 text-muted" />{s}</span>
              ))}
            </div>
            <SectionLabel className="mt-5" action={<button type="button" onClick={() => onOpenPermissions?.(sel, d)} className="text-[0.8125rem] text-muted hover:text-fg">{d.canUseLink} ›</button>}>{d.canUseTitle}</SectionLabel>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {d.canUse.map((s) => (
                <span key={s.label} className="inline-flex h-6 items-center gap-1.5 rounded-md border border-line px-2 text-[0.8125rem] text-fg [&_svg]:size-3.5">{s.icon}{s.label}</span>
              ))}
            </div>
            <SectionLabel className="mt-5">{d.recentTitle}</SectionLabel>
            <ul className="mt-2 flex flex-col gap-2.5">
              {d.recent.map((r) => (
                <li key={r.label} className="flex items-center gap-2 text-[0.875rem] text-fg [&_svg]:size-3.5">{r.icon}<span className="flex-1 truncate">{r.label}</span><span className="text-[0.75rem] text-[#909096] light:text-[#68686e]">{r.when}</span></li>
              ))}
            </ul>
          </div>
        </div>
      }
    >
      <div className={cn("grid gap-3", grid ? "grid-cols-2 @max-[44rem]/main:grid-cols-1" : "grid-cols-1")}>
        {agents.length === 0 && <p className="text-[0.875rem] text-muted">{L.noAgents}</p>}
        {agents.map((a) => (
          <button
            key={a.id}
            type="button"
            aria-pressed={sel === a.id}
            onClick={() => { setSel(a.id); onSelect?.(a.id, a); }}
            className={cn(
              "flex h-[8.25rem] flex-col rounded-xl border bg-surface px-4 pb-[0.8125rem] pt-[0.875rem] text-left transition-colors hover:bg-raised",
              sel === a.id ? "border-line-strong" : "border-line",
            )}
          >
            <div className="flex items-start gap-2.5">
              <span className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center">{a.icon}</span>
              <div className="min-w-0 flex-1">
                <div className="text-[0.875rem] font-medium leading-5 text-fg">{a.name}</div>
                <div className="truncate text-[0.8125rem] leading-5 text-muted">{a.role}</div>
              </div>
              <StatusTag tone={a.statusTone}>{a.status}</StatusTag>
            </div>
            <div className="mt-3 flex items-center gap-1.5 text-[0.8125rem] text-muted [&_svg]:size-3.5">
              <span className="flex items-center gap-1">{a.apps}</span>
              {a.access}
            </div>
            <div className="mt-auto flex items-center gap-3 text-[0.8125rem] text-muted [&_svg]:size-3.5">
              <span className="inline-flex h-6 items-center gap-1.5 rounded-md bg-raised px-2 text-[0.75rem] text-fg">{a.modelIcon}{a.model}</span>
              <span className="ml-auto">{a.runs}</span>
              <span className="text-[#909096] light:text-[#68686e]">·</span>
              <span>{a.cost}</span>
            </div>
          </button>
        ))}
      </div>
    </AgentApp>
  );
}
