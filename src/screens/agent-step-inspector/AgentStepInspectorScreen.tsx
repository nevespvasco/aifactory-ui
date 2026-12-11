/**
 * Screen: step inspector: tabs per step, a list of rows the step produced, and the selected row's input, "what the agent did" timeline, output and a flag.
 * Reuses: _shared/agent-app (AgentApp, useRunClock), @/components/{button,icon-button}, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { AlertTriangle, ArrowUp, Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { AgentApp, useRunClock, type AgentNavGroup } from "../_shared/agent-app";

export interface InspectorTab {
  id: string;
  label: string;
  icon: ReactNode;
  /** Small status dot after the label. */
  dot?: "accent" | "warning";
}
export interface InspectorItem {
  id: string;
  n: number;
  title: string;
  meta: string;
  flagged?: boolean;
}
export interface InspectorAction {
  id: string;
  title: string;
  /** Muted second line. */
  detail?: string;
  /** Right-hand text ("820ms"). */
  time: string;
  kind: "read" | "think" | "write";
  /** Mark on the left. */
  icon: ReactNode;
  /** Small link after the title ("Why"). */
  link?: string;
  /** Offset (0-1) and width (0-1) of the bar in the timeline. */
  at: number;
  span: number;
  /** The live row: its bar grows while `autoPlay` runs. */
  live?: boolean;
}
export interface AgentStepInspectorScreenProps {
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  runMeta: string;
  rerunStep: string;
  tabs: InspectorTab[];
  activeTab: string;
  listTitle: string;
  items: InspectorItem[];
  selectedId?: string;
  detailTitle: string;
  detailN: number;
  inputTitle: string;
  input: { key: string; value: string };
  didTitle: string;
  model: string;
  actions: InspectorAction[];
  outputTitle: string;
  compare: string;
  output: { key: string; value: string }[];
  warning: string;
  askWhy: string;
  rerun: string;
  askPlaceholder: string;
  autoPlay?: boolean;
  onRerunStep?: () => void;
}

const barColor = { read: "bg-[#3a6fb0]", think: "bg-[#8a6ad6]", write: "bg-[#d19a3b]" } as const;

/** Step inspector. */
export function AgentStepInspectorScreen(p: AgentStepInspectorScreenProps) {
  const [tab, setTab] = useState(p.activeTab);
  const [sel, setSel] = useState(p.selectedId ?? p.items[0]!.id);
  const reduced = useReducedMotion();
  const t = useRunClock((p.autoPlay ?? true) && !reduced, 0, 3);
  const grow = Math.min(1, 0.45 + t / 2.2);
  return (
    <AgentApp workspace="N" mark="N" nav={p.nav} activeId={p.activeNav} collapsed search="Search" contentClassName="overflow-hidden">
      <div className="flex h-full flex-col">
        <div className="flex h-[3.5rem] shrink-0 items-center justify-between px-4">
          <div className="text-[0.9375rem] font-medium text-fg">{p.title} <span className="ml-1 text-[0.8125rem] font-normal text-muted">{p.runMeta}</span></div>
          <Button size="sm" variant="secondary" leadingIcon={<Check className="!size-3.5" />} onClick={p.onRerunStep}>{p.rerunStep}</Button>
        </div>
        <div role="tablist" className="flex h-[2.25rem] shrink-0 items-center gap-2 px-4">
          {p.tabs.map((x) => (
            <button key={x.id} role="tab" type="button" aria-selected={tab === x.id} onClick={() => setTab(x.id)}
              className={cn("inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[0.875rem] [&_svg]:size-3.5", tab === x.id ? "border-line-strong bg-raised text-fg" : "border-transparent text-muted hover:bg-white/[0.04] hover:text-fg")}>
              {x.icon}{x.label}{x.dot && <span className={cn("size-1.5 rounded-full", x.dot === "accent" ? "bg-[#e08a45]" : "bg-warning")} />}
            </button>
          ))}
        </div>
        <div className="flex min-h-0 flex-1 border-t border-line">
          <aside className="w-[18.4375rem] shrink-0 border-r border-line pt-4">
            <div className="flex items-center justify-between px-4 text-[0.8125rem] text-muted"><span>{p.listTitle}</span><span>{p.items.length}</span></div>
            <ul className="mt-3 flex flex-col">
              {p.items.map((it) => (
                <li key={it.id}>
                  <button type="button" aria-current={sel === it.id} onClick={() => setSel(it.id)}
                    className={cn("flex h-[4.25rem] w-full items-start gap-3 px-4 pt-3 text-left hover:bg-white/[0.03]", sel === it.id && "bg-surface")}>
                    <span className="mt-0.5 w-3 text-[0.75rem] text-muted">{it.n}</span>
                    <span className="flex-1"><span className="block text-[0.875rem] font-medium leading-5 text-fg">{it.title}</span><span className="block text-[0.8125rem] leading-5 text-muted">{it.meta}</span></span>
                    {it.flagged && <span className="mt-4 inline-flex size-5 items-center justify-center rounded bg-warning-bg"><AlertTriangle className="size-3 text-warning" /></span>}
                  </button>
                </li>
              ))}
            </ul>
          </aside>
          <section className="flex min-w-0 flex-1 flex-col overflow-hidden">
            <div className="mx-auto min-h-0 w-[41.25rem] flex-1 overflow-hidden pt-5">
              <div className="flex items-center gap-3"><span className="text-[0.75rem] text-muted">{p.detailN}</span><h2 className="text-[1rem] font-medium text-fg">{p.detailTitle}</h2></div>
              <div className="mt-6 text-[0.8125rem] text-muted">{p.inputTitle}</div>
              <div className="mt-2 flex gap-5 rounded-lg border border-line px-3.5 py-4 text-[0.875rem]"><span className="w-[2.5rem] text-muted">{p.input.key}</span><span className="text-fg">{p.input.value}</span></div>
              <div className="mt-8 flex items-center justify-between text-[0.8125rem] text-muted"><span>{p.didTitle}</span><span>{p.model}</span></div>
              <ul className="mt-4 flex flex-col gap-[0.9375rem]">
                {p.actions.map((a) => {
                  const span = a.live ? a.span * grow : a.span;
                  return (
                    <li key={a.id} className="flex items-start gap-3 pl-1.5">
                      <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center text-muted [&_svg]:size-3.5">{a.icon}</span>
                      <div className="w-[25rem] shrink-0 text-[0.875rem] leading-5">
                        <div className={cn("flex items-center gap-2", a.live ? "text-warning" : "text-fg")}>{a.title}{a.link && <span className="text-[0.8125rem] text-muted">{a.link}</span>}</div>
                        {a.detail && <div className="truncate text-[0.8125rem] leading-[1.1875rem] text-muted">{a.detail}</div>}
                      </div>
                      <div className="relative mt-2 h-2 flex-1"><span className={cn("absolute top-0 h-[0.4375rem] rounded-[0.125rem]", barColor[a.kind], a.live && "opacity-80")} style={{ left: `${a.at * 100}%`, width: `${Math.max(span, 0.02) * 100}%` }} /></div>
                      <span className="mt-0.5 w-[3.25rem] text-right text-[0.8125rem] tabular-nums text-muted">{a.time}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-9 flex items-center justify-between text-[0.8125rem] text-muted"><span>{p.outputTitle}</span><button type="button" className="hover:text-fg">{p.compare}</button></div>
              <div className="mt-2 flex flex-col gap-2 rounded-lg border border-line px-3.5 py-2.5 text-[0.875rem] leading-5">
                {p.output.map((o) => <div key={o.key} className="flex gap-5"><span className="w-[2.5rem] shrink-0 text-muted">{o.key}</span><span className="text-fg">{o.value}</span></div>)}
              </div>
              <div className="mt-4 flex h-12 items-center gap-2.5 rounded-lg border border-line bg-surface px-3.5 text-[0.84375rem] text-fg">
                <AlertTriangle className="size-3.5 text-warning" /><span className="flex-1">{p.warning}</span>
                <Button size="sm" variant="ghost">{p.askWhy}</Button><Button size="sm" variant="secondary">{p.rerun}</Button>
              </div>
            </div>
            <div className="mx-auto mb-3 flex h-10 w-[41.25rem] shrink-0 items-center rounded-lg px-3.5 text-[0.875rem] text-muted">
              <input aria-label={p.askPlaceholder} placeholder={p.askPlaceholder} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
              <button type="button" aria-label="Send" className="inline-flex size-6 items-center justify-center rounded-full bg-raised text-fg hover:bg-hover"><ArrowUp className="size-3.5" /></button>
            </div>
          </section>
        </div>
      </div>
    </AgentApp>
  );
}
