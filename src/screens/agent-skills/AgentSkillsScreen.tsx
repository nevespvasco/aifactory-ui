/**
 * Screen: skills library (installed + discover) with a skill detail panel.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, SectionLabel), @/components/{switch,button}, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { ChevronRight, Plus, Search, Shield, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import { useControllableState } from "@/lib/use-controllable-state";
import { AgentApp, AsideBar, SectionLabel, type AgentNavGroup } from "../_shared/agent-app";
import type { ScreenShell } from "../_layouts";

export interface SkillCard {
  id: string;
  name: string;
  icon: ReactNode;
  description: string;
  /** "Yours" | "Built-in" | "@lena". */
  source: string;
  on?: boolean;
  /** Discover cards: "8.4K use it". */
  uses?: string;
}
export interface SkillDetail {
  /** Id passed to `onTurnOff` / `onRemove`; the name when omitted. */
  id?: string;
  name: string;
  icon: ReactNode;
  meta: string;
  description: string;
  turnOff: string;
  remove: string;
  runsTitle: string;
  runsSummary: string;
  bars: number[];
  /** Number of leading bars drawn dimmed. */
  dimBars?: number;
  axis: { y: string[]; x: [string, string] };
  stepsInTitle: string;
  stepsIn: string[];
  doesTitle: string;
  does: string[];
  needsTitle: string;
  needs: string;
  permissions: string;
  ranTitle: string;
  ran: { label: string; when: string }[];
}
/** Fixed text of the screen (accessible names); English by default. */
export interface AgentSkillsLabels {
  /** Accessible name of the "+" button of a discover card. */
  addSkill: (name: string) => string;
  /** Accessible name of the switch of an installed card. */
  skillEnabled: (name: string) => string;
  /** Accessible name of the detail tab's close "x". */
  closeTab: string;
  /** Accessible name of the panel toggle. */
  togglePanel: string;
}
const defaultLabels: AgentSkillsLabels = {
  addSkill: (name) => `Add ${name}`,
  skillEnabled: (name) => `${name} enabled`,
  closeTab: "Close tab",
  togglePanel: "Toggle panel",
};

export interface AgentSkillsScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. Nav item ids are the English labels. */
  shell?: ScreenShell;
  /** Translated fixed text. */
  labels?: Partial<AgentSkillsLabels>;
  workspace: string;
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  searchPlaceholder: string;
  newSkill: string;
  categories: string[];
  installedTitle: string;
  installed: SkillCard[];
  discoverTitle: string;
  discoverHint: string;
  discover: SkillCard[];
  detail: SkillDetail;
  /** Selected category tab (controlled). Defaults to the first category. */
  category?: string;
  /** Initial category when uncontrolled. */
  defaultCategory?: string;
  /** Called with the category when a tab is pressed. */
  onCategoryChange?: (category: string) => void;
  /** Search text (controlled). */
  search?: string;
  /** Initial search text when uncontrolled. */
  defaultSearch?: string;
  /** Called on every edit of the search field. */
  onSearchChange?: (value: string) => void;
  /** Installed skills switched on, by skill id (controlled). */
  enabled?: Record<string, boolean>;
  /** Initial switch state when uncontrolled; defaults to each card's `on`. */
  defaultEnabled?: Record<string, boolean>;
  /** Called with the next map when a switch flips. */
  onEnabledChange?: (enabled: Record<string, boolean>) => void;
  /** Called when an installed skill's switch flips. */
  onToggleSkill?: (id: string, on: boolean, skill: SkillCard) => void;
  /** Called when a discover card's "+" is pressed. */
  onAddSkill?: (id: string, skill: SkillCard) => void;
  /** Called by the "New skill" button. */
  onNewSkill?: () => void;
  /** Called by the detail panel's turn-off button. */
  onTurnOff?: (id: string, detail: SkillDetail) => void;
  /** Called by the detail panel's remove button. */
  onRemove?: (id: string, detail: SkillDetail) => void;
  /** Called when the detail tab's close "x" is pressed; without it the "x" stays a plain glyph. */
  onCloseDetail?: () => void;
  /** Called when the panel toggle is pressed. */
  onTogglePanel?: () => void;
}

function Card({ c, labels, onToggle, onAdd }: { c: SkillCard; labels: AgentSkillsLabels; onToggle?: (v: boolean) => void; onAdd?: () => void }) {
  return (
    <div className="flex h-[7.75rem] flex-col rounded-xl border border-line bg-surface px-3 pb-2.5 pt-[0.9375rem] transition-colors hover:bg-raised">
      <div className="flex h-6 items-center gap-1.5 text-[0.875rem] font-medium text-fg [&_svg]:size-3">
        {c.icon}
        <span className={cn("flex-1 truncate", c.on === false && "text-muted")}>{c.name}</span>
        {c.on !== undefined ? (
          <Switch size="sm" className="data-[state=checked]:bg-[#4a9ff5] data-[state=checked]:[&>span]:bg-white" checked={c.on} onCheckedChange={onToggle} aria-label={labels.skillEnabled(c.name)} />
        ) : (
          <button type="button" aria-label={labels.addSkill(c.name)} onClick={onAdd} className="inline-flex size-5 items-center justify-center rounded text-muted hover:bg-hover hover:text-fg"><Plus className="size-3.5" /></button>
        )}
      </div>
      <p className="mt-[0.4375rem] line-clamp-3 text-[0.84375rem] leading-[1.1875rem] text-muted">{c.description}</p>
      <div className="mt-auto flex items-center justify-between">
        <span className="inline-flex h-5 items-center rounded-[0.3125rem] bg-raised px-1.5 text-[0.75rem] text-muted">{c.source}</span>
        {c.uses && <span className="text-[0.75rem] text-subtle">{c.uses}</span>}
      </div>
    </div>
  );
}

/** Skills library. */
export function AgentSkillsScreen({
  shell, labels, workspace, nav, activeNav, title, searchPlaceholder, newSkill, categories, installedTitle, installed, discoverTitle, discoverHint, discover, detail,
  category, defaultCategory, onCategoryChange, search, defaultSearch = "", onSearchChange, enabled, defaultEnabled, onEnabledChange,
  onToggleSkill, onAddSkill, onNewSkill, onTurnOff, onRemove, onCloseDetail, onTogglePanel, ...rest
}: AgentSkillsScreenProps) {
  const t = { ...defaultLabels, ...labels };
  const [cat, setCat] = useControllableState({ value: category, defaultValue: defaultCategory ?? categories[0] ?? "", onChange: onCategoryChange });
  const [text, setText] = useControllableState({ value: search, defaultValue: defaultSearch, onChange: onSearchChange });
  const [on, setOn] = useControllableState<Record<string, boolean>>({
    value: enabled,
    defaultValue: defaultEnabled ?? Object.fromEntries(installed.map((s) => [s.id, !!s.on])),
    onChange: onEnabledChange,
  });
  const d = detail;
  const detailId = d.id ?? d.name;
  return (
    <AgentApp
      {...rest}
      shell={shell}
      workspace={workspace}
      nav={nav}
      activeId={activeNav}
      asideWidth={389}
      header={<span className="px-1 text-[0.875rem] font-medium text-fg">{title}</span>}
      headerActions={
        <>
          <label className="flex h-7 w-[15.3125rem] items-center @max-[48rem]:w-[5rem] gap-2 rounded-md border border-line bg-surface px-2 text-[0.875rem] text-subtle focus-within:border-line-strong">
            <Search className="size-3.5" />
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-subtle" />
          </label>
          <Button size="sm" variant="secondary" leadingIcon={<Plus />} onClick={onNewSkill}>{newSkill}</Button>
        </>
      }
      contentClassName="px-9 pb-4 pt-[1.15625rem] @max-[48rem]:px-4"
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.name} icon={d.icon} onClose={onCloseDetail} onTogglePanel={onTogglePanel} labels={{ closeTab: t.closeTab, togglePanel: t.togglePanel }} />
          <div className="min-h-0 flex-1 overflow-y-auto px-3.5 pb-4 pt-10">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 items-center justify-center rounded-lg bg-[#3a2230] text-[#f0629f] [&_svg]:size-5">{d.icon}</span>
              <div><div className="text-[1.0625rem] font-medium leading-6 text-fg">{d.name}</div><div className="text-[0.8125rem] text-muted">{d.meta}</div></div>
            </div>
            <p className="mt-4 text-[0.875rem] leading-5 text-fg">{d.description}</p>
            <div className="mt-4 flex items-center gap-2">
              <Button size="sm" variant="secondary" leadingIcon={<span className="size-2 rounded-full bg-[#4aa3ff]" />} onClick={() => onTurnOff?.(detailId, d)}>{d.turnOff}</Button>
              <Button size="sm" variant="ghost" className="text-muted" leadingIcon={<Trash2 />} onClick={() => onRemove?.(detailId, d)}>{d.remove}</Button>
            </div>
            <SectionLabel className="mt-7" action={<span className="text-[0.75rem] text-subtle">{d.runsSummary}</span>}>{d.runsTitle}</SectionLabel>
            <div className="mt-3 flex h-[5.5rem] gap-3">
              <div className="flex w-4 flex-col justify-between text-[0.75rem] leading-none text-subtle">{d.axis.y.map((y) => <span key={y}>{y}</span>)}</div>
              <div className="relative flex flex-1 items-end justify-between gap-[0.875rem] px-1">
                <span aria-hidden className="absolute inset-x-0 top-[0.3125rem] border-t border-dashed border-line" />
                <span aria-hidden className="absolute inset-x-0 top-1/2 border-t border-dashed border-line" />
                {d.bars.map((b, i) => <span key={i} className={cn("relative flex-1 rounded-[0.125rem] bg-[#d65b95]", i < (d.dimBars ?? 0) && "opacity-30")} style={{ height: `${b * 100}%` }} />)}
              </div>
            </div>
            <div className="mt-1 flex justify-between pl-5 text-[0.71875rem] text-subtle"><span>{d.axis.x[0]}</span><span>{d.axis.x[1]}</span></div>
            <SectionLabel className="mt-5">{d.stepsInTitle}</SectionLabel>
            <div className="mt-2 flex flex-col gap-2.5 rounded-lg bg-surface px-4 py-3.5 text-[0.875rem] text-fg">{d.stepsIn.map((s) => <span key={s}>“{s}”</span>)}</div>
            <SectionLabel className="mt-5">{d.doesTitle}</SectionLabel>
            <ol className="mt-2 flex flex-col gap-2.5 rounded-lg bg-surface px-4 py-3.5 text-[0.875rem] text-fg">
              {d.does.map((s, i) => <li key={s} className="flex gap-3"><span className="w-2 text-[0.75rem] text-subtle">{i + 1}</span>{s}</li>)}
            </ol>
            <SectionLabel className="mt-5">{d.needsTitle}</SectionLabel>
            <div className="mt-2 flex h-8 items-center justify-between rounded-md px-2 text-[0.8125rem] text-fg">
              <span className="inline-flex items-center gap-2"><Shield className="size-3.5 text-muted" />{d.needs}</span><span className="inline-flex items-center gap-0.5 text-muted">{d.permissions}<ChevronRight className="size-3" /></span>
            </div>
            <SectionLabel className="mt-5">{d.ranTitle}</SectionLabel>
            <ul className="mt-2">
              {d.ran.map((r) => <li key={r.label} className="flex justify-between py-[0.3125rem] text-[0.875rem] text-fg">{r.label}<span className="text-[0.78125rem] text-muted">{r.when}</span></li>)}
            </ul>
          </div>
        </div>
      }
    >
      <div role="tablist" className="mb-[1.3125rem] flex items-center gap-1 @max-[40rem]/main:flex-wrap">
        {categories.map((c) => (
          <button key={c} role="tab" type="button" aria-selected={cat === c} onClick={() => setCat(c)}
            className={cn("h-[1.625rem] rounded-md px-2 text-[0.875rem]", cat === c ? "bg-raised text-fg" : "text-muted hover:bg-white/[0.04] hover:text-fg")}>{c}</button>
        ))}
      </div>
      <SectionLabel className="mb-[0.59375rem] px-1"><span className="text-fg">{installedTitle}</span> <span className="ml-1 text-subtle">{installed.length}</span></SectionLabel>
      <div className="grid grid-cols-3 gap-3 @max-[44rem]/main:grid-cols-2 @max-[30rem]/main:grid-cols-1">
        {installed.map((s) => (
          <Card
            key={s.id}
            c={{ ...s, on: on[s.id] ?? !!s.on }}
            labels={t}
            onToggle={(v) => {
              setOn((o) => ({ ...o, [s.id]: v }));
              onToggleSkill?.(s.id, v, s);
            }}
          />
        ))}
      </div>
      <div className="mb-2 mt-8 px-1"><div className="text-[0.875rem] text-fg">{discoverTitle} <span className="ml-1 text-[0.8125rem] text-subtle">{discover.length}</span></div><div className="text-[0.8125rem] text-muted">{discoverHint}</div></div>
      <div className="grid grid-cols-3 gap-3 @max-[44rem]/main:grid-cols-2 @max-[30rem]/main:grid-cols-1">{discover.map((s) => <Card key={s.id} c={s} labels={t} onAdd={() => onAddSkill?.(s.id, s)} />)}</div>
    </AgentApp>
  );
}
