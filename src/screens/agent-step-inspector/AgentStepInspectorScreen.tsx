/**
 * Screen: step inspector: tabs per step, a list of rows the step produced, and the selected row's input, "what the agent did" timeline, output and a flag.
 * Reuses: _shared/agent-app (AgentApp, useRunClock), @/components/{button,icon-button}, lucide-react.
 */
import type { HTMLAttributes, KeyboardEvent, ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { AlertTriangle, ArrowUp, Check } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
import { useControllableState } from "@/lib/use-controllable-state";
import { AgentApp, useRunClock, type AgentNavGroup } from "../_shared/agent-app";
import type { ScreenShell } from "../_layouts";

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
/** Fixed text of the screen; English by default. */
export interface AgentStepInspectorLabels {
  /** Accessible name of the send button. */
  send: string;
  /** Shown instead of the list when `items` is empty. */
  noItems: string;
}
const defaultLabels: AgentStepInspectorLabels = { send: "Send", noItems: "No items" };

export interface AgentStepInspectorScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "children" | "defaultValue" | "onSubmit"> {
  /** App wiring of the sidebar: navigation, search, user, translated labels, `fluid`. Nav item ids are the English labels. */
  shell?: ScreenShell;
  /** Translated fixed text. */
  labels?: Partial<AgentStepInspectorLabels>;
  nav: AgentNavGroup[];
  activeNav?: string;
  title: string;
  runMeta: string;
  rerunStep: string;
  tabs: InspectorTab[];
  /** Initially selected tab (see `tab` / `defaultTab`). */
  activeTab: string;
  listTitle: string;
  items: InspectorItem[];
  /** Initially selected row (see `selected` / `defaultSelected`); the first row by default. */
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
  /** Selected tab (controlled). */
  tab?: string;
  /** Initial tab when uncontrolled; defaults to `activeTab`. */
  defaultTab?: string;
  /** Called with the tab id when the tab changes. */
  onTabChange?: (id: string) => void;
  /** Selected row (controlled). */
  selected?: string;
  /** Initial row when uncontrolled; defaults to `selectedId`, then the first row. */
  defaultSelected?: string;
  /** Called with the row id when the selection changes. */
  onSelectedChange?: (id: string) => void;
  /** Called every time a row is pressed. */
  onSelectItem?: (id: string, item: InspectorItem) => void;
  /** Called by the "Compare" link next to the output title. */
  onCompare?: () => void;
  /** Called by the warning's "Ask why" button. */
  onAskWhy?: () => void;
  /** Called by the warning's "Re-run" button. */
  onRerun?: () => void;
  /** Question field text (controlled). */
  value?: string;
  /** Initial question text when uncontrolled. */
  defaultValue?: string;
  /** Called on every edit of the question field. */
  onValueChange?: (value: string) => void;
  /** Called with the trimmed text on Enter or the send button; an uncontrolled field then clears. */
  onSubmit?: (value: string) => void;
}

const barColor = { read: "bg-[#3a6fb0]", think: "bg-[#8a6ad6]", write: "bg-[#d19a3b]" } as const;

/** Step inspector. */
export function AgentStepInspectorScreen({
  shell, labels, nav, activeNav, title, runMeta, rerunStep, tabs, activeTab, listTitle, items, selectedId, detailTitle, detailN, inputTitle, input, didTitle, model, actions,
  outputTitle, compare, output, warning, askWhy, rerun, askPlaceholder, autoPlay, onRerunStep,
  tab: tabProp, defaultTab, onTabChange, selected, defaultSelected, onSelectedChange, onSelectItem, onCompare, onAskWhy, onRerun,
  value, defaultValue = "", onValueChange, onSubmit, ...rest
}: AgentStepInspectorScreenProps) {
  const text = { ...defaultLabels, ...labels };
  const [tab, setTab] = useControllableState({ value: tabProp, defaultValue: defaultTab ?? activeTab, onChange: onTabChange });
  const [sel, setSel] = useControllableState({ value: selected, defaultValue: defaultSelected ?? selectedId ?? items[0]?.id ?? "", onChange: onSelectedChange });
  const [question, setQuestion] = useControllableState({ value, defaultValue, onChange: onValueChange });
  const send = () => {
    const q = question.trim();
    if (!q) return;
    onSubmit?.(q);
    if (value === undefined) setQuestion("");
  };
  const onAskKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter" && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  };
  const reduced = useReducedMotion();
  const t = useRunClock((autoPlay ?? true) && !reduced, 0, 3);
  const grow = Math.min(1, 0.45 + t / 2.2);
  return (
    <AgentApp {...rest} shell={shell} workspace="N" mark="N" nav={nav} activeId={activeNav} collapsed search="Search" contentClassName="overflow-hidden">
      <div className="flex h-full flex-col">
        <div className="flex h-[3.5rem] shrink-0 items-center justify-between px-4 @max-[40rem]/main:h-auto @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-2 @max-[40rem]/main:py-2">
          <div className="text-[0.9375rem] font-medium text-fg">{title} <span className="ml-1 text-[0.8125rem] font-normal text-muted">{runMeta}</span></div>
          <Button size="sm" variant="secondary" leadingIcon={<Check className="!size-3.5" />} onClick={onRerunStep}>{rerunStep}</Button>
        </div>
        <div role="tablist" className="flex h-[2.25rem] shrink-0 items-center gap-2 px-4 @max-[40rem]/main:h-auto @max-[40rem]/main:flex-wrap @max-[40rem]/main:py-1">
          {tabs.map((x) => (
            <button key={x.id} role="tab" type="button" aria-selected={tab === x.id} onClick={() => setTab(x.id)}
              className={cn("inline-flex h-7 items-center gap-1.5 rounded-md border px-2.5 text-[0.875rem] [&_svg]:size-3.5", tab === x.id ? "border-line-strong bg-raised text-fg" : "border-transparent text-muted hover:bg-white/[0.04] hover:text-fg")}>
              {x.icon}{x.label}{x.dot && <span className={cn("size-1.5 rounded-full", x.dot === "accent" ? "bg-[#e08a45]" : "bg-warning")} />}
            </button>
          ))}
        </div>
        <div className="flex min-h-0 flex-1 border-t border-line @max-[50rem]/main:flex-col @max-[50rem]/main:overflow-y-auto">
          <aside className="w-[18.4375rem] shrink-0 border-r border-line pt-4 @max-[50rem]/main:w-full @max-[50rem]/main:border-b @max-[50rem]/main:border-r-0 @max-[50rem]/main:pb-2">
            <div className="flex items-center justify-between px-4 text-[0.8125rem] text-muted"><span>{listTitle}</span><span>{items.length}</span></div>
            <ul className="mt-3 flex flex-col">
              {items.map((it) => (
                <li key={it.id}>
                  <button
                    type="button"
                    aria-current={sel === it.id}
                    onClick={() => {
                      setSel(it.id);
                      onSelectItem?.(it.id, it);
                    }}
                    className={cn("flex h-[4.25rem] w-full items-start gap-3 px-4 pt-3 text-left hover:bg-white/[0.03]", sel === it.id && "bg-surface")}>
                    <span className="mt-0.5 w-3 text-[0.75rem] text-muted">{it.n}</span>
                    <span className="flex-1"><span className="block text-[0.875rem] font-medium leading-5 text-fg">{it.title}</span><span className="block text-[0.8125rem] leading-5 text-muted">{it.meta}</span></span>
                    {it.flagged && <span className="mt-4 inline-flex size-5 items-center justify-center rounded bg-warning-bg"><AlertTriangle className="size-3 text-warning" /></span>}
                  </button>
                </li>
              ))}
              {items.length === 0 && <li className="px-4 text-[0.8125rem] text-muted">{text.noItems}</li>}
            </ul>
          </aside>
          <section className="flex min-w-0 flex-1 flex-col overflow-hidden @max-[50rem]/main:flex-none @max-[50rem]/main:overflow-visible">
            <div className="mx-auto min-h-0 w-full max-w-[41.25rem] flex-1 overflow-hidden pt-5 @max-[50rem]/main:flex-none @max-[50rem]/main:overflow-visible @max-[50rem]/main:px-4">
              <div className="flex items-center gap-3"><span className="text-[0.75rem] text-muted">{detailN}</span><h2 className="text-[1rem] font-medium text-fg">{detailTitle}</h2></div>
              <div className="mt-6 text-[0.8125rem] text-muted">{inputTitle}</div>
              <div className="mt-2 flex gap-5 rounded-lg border border-line px-3.5 py-4 text-[0.875rem]"><span className="w-[2.5rem] text-muted">{input.key}</span><span className="text-fg">{input.value}</span></div>
              <div className="mt-8 flex items-center justify-between text-[0.8125rem] text-muted"><span>{didTitle}</span><span>{model}</span></div>
              <ul className="mt-4 flex flex-col gap-[0.9375rem]">
                {actions.map((a) => {
                  const span = a.live ? a.span * grow : a.span;
                  return (
                    <li key={a.id} className="flex items-start gap-3 pl-1.5 @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-y-1">
                      <span className="mt-0.5 inline-flex size-4 shrink-0 items-center justify-center text-muted [&_svg]:size-3.5">{a.icon}</span>
                      <div className="w-[25rem] shrink-0 text-[0.875rem] leading-5 @max-[40rem]/main:w-[calc(100%-1.75rem)] @max-[40rem]/main:shrink">
                        <div className={cn("flex items-center gap-2", a.live ? "text-warning" : "text-fg")}>{a.title}{a.link && <span className="text-[0.8125rem] text-muted">{a.link}</span>}</div>
                        {a.detail && <div className="truncate text-[0.8125rem] leading-[1.1875rem] text-muted">{a.detail}</div>}
                      </div>
                      <div className="relative mt-2 h-2 flex-1 @max-[40rem]/main:ml-7 @max-[40rem]/main:min-w-[6rem]"><span className={cn("absolute top-0 h-[0.4375rem] rounded-[0.125rem]", barColor[a.kind], a.live && "opacity-80")} style={{ left: `${a.at * 100}%`, width: `${Math.max(span, 0.02) * 100}%` }} /></div>
                      <span className="mt-0.5 w-[3.25rem] text-right text-[0.8125rem] tabular-nums text-muted">{a.time}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="mt-9 flex items-center justify-between text-[0.8125rem] text-muted"><span>{outputTitle}</span><button type="button" onClick={onCompare} className="hover:text-fg">{compare}</button></div>
              <div className="mt-2 flex flex-col gap-2 rounded-lg border border-line px-3.5 py-2.5 text-[0.875rem] leading-5">
                {output.map((o) => <div key={o.key} className="flex gap-5"><span className="w-[2.5rem] shrink-0 text-muted">{o.key}</span><span className="text-fg">{o.value}</span></div>)}
              </div>
              <div className="mt-4 flex h-12 items-center gap-2.5 rounded-lg border border-line bg-surface px-3.5 text-[0.84375rem] text-fg @max-[40rem]/main:h-auto @max-[40rem]/main:flex-wrap @max-[40rem]/main:py-2">
                <AlertTriangle className="size-3.5 text-warning" /><span className="flex-1">{warning}</span>
                <Button size="sm" variant="ghost" onClick={onAskWhy}>{askWhy}</Button><Button size="sm" variant="secondary" onClick={onRerun}>{rerun}</Button>
              </div>
            </div>
            <div className="mx-auto mb-3 flex h-10 w-full max-w-[41.25rem] shrink-0 items-center rounded-lg px-3.5 text-[0.875rem] text-muted @max-[50rem]/main:mt-3">
              <input value={question} onChange={(e) => setQuestion(e.target.value)} onKeyDown={onAskKey} aria-label={askPlaceholder} placeholder={askPlaceholder} className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted" />
              <button type="button" aria-label={text.send} onClick={send} className="inline-flex size-6 items-center justify-center rounded-full bg-raised text-fg hover:bg-hover"><ArrowUp className="size-3.5" /></button>
            </div>
          </section>
        </div>
      </div>
    </AgentApp>
  );
}
