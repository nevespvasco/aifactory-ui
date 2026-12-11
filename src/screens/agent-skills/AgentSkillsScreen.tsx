/**
 * Screen: skills library (installed + discover) with a skill detail panel.
 * Reuses: _shared/agent-app (AgentApp, AsideBar, SectionLabel), @/components/{switch,button}, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { ChevronRight, Plus, Search, Shield, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { Switch } from "@/components/switch";
import { AgentApp, AsideBar, SectionLabel, type AgentNavGroup } from "../_shared/agent-app";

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
export interface AgentSkillsScreenProps {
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
}

function Card({ c, onToggle }: { c: SkillCard; onToggle?: (v: boolean) => void }) {
  return (
    <div className="flex h-[7.75rem] flex-col rounded-xl border border-line bg-surface px-3 pb-2.5 pt-[0.9375rem] transition-colors hover:bg-raised">
      <div className="flex h-6 items-center gap-1.5 text-[0.875rem] font-medium text-fg [&_svg]:size-3">
        {c.icon}
        <span className={cn("flex-1 truncate", c.on === false && "text-muted")}>{c.name}</span>
        {c.on !== undefined ? (
          <Switch size="sm" className="data-[state=checked]:bg-[#4a9ff5] data-[state=checked]:[&>span]:bg-white" checked={c.on} onCheckedChange={onToggle} aria-label={`${c.name} enabled`} />
        ) : (
          <button type="button" aria-label={`Add ${c.name}`} className="inline-flex size-5 items-center justify-center rounded text-muted hover:bg-hover hover:text-fg"><Plus className="size-3.5" /></button>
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
export function AgentSkillsScreen(p: AgentSkillsScreenProps) {
  const [cat, setCat] = useState(p.categories[0]!);
  const [on, setOn] = useState<Record<string, boolean>>(Object.fromEntries(p.installed.map((s) => [s.id, !!s.on])));
  const d = p.detail;
  return (
    <AgentApp
      workspace={p.workspace}
      nav={p.nav}
      activeId={p.activeNav}
      asideWidth={389}
      header={<span className="px-1 text-[0.875rem] font-medium text-fg">{p.title}</span>}
      headerActions={
        <>
          <label className="flex h-7 w-[15.3125rem] items-center gap-2 rounded-md border border-line bg-surface px-2 text-[0.875rem] text-subtle focus-within:border-line-strong">
            <Search className="size-3.5" />
            <input placeholder={p.searchPlaceholder} aria-label={p.searchPlaceholder} className="min-w-0 flex-1 bg-transparent text-fg outline-none placeholder:text-subtle" />
          </label>
          <Button size="sm" variant="secondary" leadingIcon={<Plus />}>{p.newSkill}</Button>
        </>
      }
      contentClassName="px-9 pb-4 pt-[1.15625rem]"
      aside={
        <div className="flex h-full flex-col">
          <AsideBar title={d.name} icon={d.icon} />
          <div className="min-h-0 flex-1 overflow-y-auto px-3.5 pb-4 pt-10">
            <div className="flex items-start gap-3">
              <span className="inline-flex size-10 items-center justify-center rounded-lg bg-[#3a2230] text-[#f0629f] [&_svg]:size-5">{d.icon}</span>
              <div><div className="text-[1.0625rem] font-medium leading-6 text-fg">{d.name}</div><div className="text-[0.8125rem] text-muted">{d.meta}</div></div>
            </div>
            <p className="mt-4 text-[0.875rem] leading-5 text-fg">{d.description}</p>
            <div className="mt-4 flex items-center gap-2">
              <Button size="sm" variant="secondary" leadingIcon={<span className="size-2 rounded-full bg-[#4aa3ff]" />}>{d.turnOff}</Button>
              <Button size="sm" variant="ghost" className="text-muted" leadingIcon={<Trash2 />}>{d.remove}</Button>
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
      <div role="tablist" className="mb-[1.3125rem] flex items-center gap-1">
        {p.categories.map((c) => (
          <button key={c} role="tab" type="button" aria-selected={cat === c} onClick={() => setCat(c)}
            className={cn("h-[1.625rem] rounded-md px-2 text-[0.875rem]", cat === c ? "bg-raised text-fg" : "text-muted hover:bg-white/[0.04] hover:text-fg")}>{c}</button>
        ))}
      </div>
      <SectionLabel className="mb-[0.59375rem] px-1"><span className="text-fg">{p.installedTitle}</span> <span className="ml-1 text-subtle">{p.installed.length}</span></SectionLabel>
      <div className="grid grid-cols-3 gap-3">
        {p.installed.map((s) => <Card key={s.id} c={{ ...s, on: on[s.id] }} onToggle={(v) => setOn((o) => ({ ...o, [s.id]: v }))} />)}
      </div>
      <div className="mb-2 mt-8 px-1"><div className="text-[0.875rem] text-fg">{p.discoverTitle} <span className="ml-1 text-[0.8125rem] text-subtle">{p.discover.length}</span></div><div className="text-[0.8125rem] text-muted">{p.discoverHint}</div></div>
      <div className="grid grid-cols-3 gap-3">{p.discover.map((s) => <Card key={s.id} c={s} />)}</div>
    </AgentApp>
  );
}
