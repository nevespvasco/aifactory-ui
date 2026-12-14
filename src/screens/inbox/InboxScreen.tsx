/**
 * Screen: agent decision inbox (Fieldwork). Left: inbox list (Open / Done); centre: a question with selectable options,
 * free-text answer, Later / Send; right panel: tabs (task + artifacts) with status, steps and artifact chips.
 * Reuses: screens/_shared/product-app (AppShell), @/components/button, lucide-react.
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Check, Plus, PanelRight, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Button } from "@/components/button";
import type { ScreenShell } from "../_layouts";
import { ProductApp, type ProductNavGroup } from "../_shared/product-app";

export interface InboxItem {
  id: string;
  icon: ReactNode;
  title: string;
  sub: string;
  unread?: boolean;
}
export interface InboxOption {
  id: string;
  title: string;
  tag?: string;
  summary: string;
  pros?: string[];
  cons?: string[];
}
export interface InboxStep {
  id: string;
  label: string;
  state: "done" | "active" | "todo";
  badge?: string;
}
export interface InboxArtifact {
  id: string;
  label: string;
  icon: ReactNode;
}
export interface InboxTab {
  id: string;
  label: string;
  icon: ReactNode;
  closable?: boolean;
}
/** Fixed words of the inbox screen (aria-labels); English by default. */
export interface InboxLabels {
  /** Accessible name of the close icon on a closable panel tab. */
  closeTab: string;
  /** Accessible name of the "+" button above the panel. */
  newTab: string;
  /** Accessible name of the panel toggle button. */
  togglePanel: string;
  /** Accessible name of the Open / Done tab list. */
  inboxFilter: string;
  /** Accessible name of the unread dot. */
  unread: string;
}
export const defaultInboxLabels: InboxLabels = {
  closeTab: "Close tab",
  newTab: "New tab",
  togglePanel: "Toggle panel",
  inboxFilter: "Inbox filter",
  unread: "Unread",
};

/** What the Send button hands to `onSend`. */
export interface InboxAnswer {
  /** Chosen option id (undefined when the question has no options). */
  optionId?: string;
  /** The chosen option. */
  option?: InboxOption;
  /** Free-text answer typed in the field. */
  text: string;
}

export interface InboxScreenProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "title" | "placeholder"> {
  /** App wiring of the sidebar: navigation (ids are the English labels), search, user, translations, `fluid`. */
  shell?: ScreenShell;
  /** Translated fixed words (aria-labels). */
  labels?: Partial<InboxLabels>;
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  list: { title: string; count: number; tabs: [string, string]; items: InboxItem[] };
  /** Initially selected inbox item. */
  selectedId: string;
  /** Controlled selected inbox item id (`selectedId` stays the initial value). */
  selected?: string;
  /** Initial selected inbox item id when uncontrolled; defaults to `selectedId`. */
  defaultSelected?: string;
  /** Called when the selected inbox item changes. */
  onSelectedChange?: (id: string) => void;
  /** Called with the item id and item when an inbox row is pressed. */
  onSelectItem?: (id: string, item: InboxItem) => void;
  /** Controlled Open / Done filter (one of `list.tabs`). */
  filter?: string;
  /** Initial filter when uncontrolled; defaults to the first of `list.tabs`. */
  defaultFilter?: string;
  /** Called when the Open / Done filter changes. */
  onFilterChange?: (filter: string) => void;
  /** Controlled chosen option id. */
  option?: string;
  /** Initial chosen option id when uncontrolled; defaults to the first option. */
  defaultOption?: string;
  /** Called when the chosen option changes. */
  onOptionChange?: (id: string | undefined) => void;
  /** Called with the option id and option when an option is pressed. */
  onSelectOption?: (id: string, option: InboxOption) => void;
  /** Controlled free-text answer. */
  answer?: string;
  /** Initial free-text answer when uncontrolled. */
  defaultAnswer?: string;
  /** Called when the free-text answer changes. */
  onAnswerChange?: (text: string) => void;
  /** Called with the selected item id and item when Later is pressed. */
  onLater?: (id: string, item: InboxItem | undefined) => void;
  /** Called with the selected item id and the answer when Send is pressed. */
  onSend?: (id: string, answer: InboxAnswer) => void;
  /** Controlled active panel tab id (`panel.activeTab` stays the initial value). */
  tab?: string;
  /** Initial active panel tab id when uncontrolled; defaults to `panel.activeTab`. */
  defaultTab?: string;
  /** Called when the active panel tab changes. */
  onTabChange?: (id: string) => void;
  /** Called with the tab id and tab when a panel tab is pressed. */
  onSelectTab?: (id: string, tab: InboxTab) => void;
  /** Called with the tab id and tab when a closable tab's close icon is pressed (the icon is inert without it). */
  onCloseTab?: (id: string, tab: InboxTab) => void;
  /** Called when the "+" button above the panel is pressed. */
  onNewTab?: () => void;
  /** Called when the panel toggle button is pressed. */
  onTogglePanel?: () => void;
  /** Called with the artifact id and artifact when an artifact chip is pressed. */
  onOpenArtifact?: (id: string, artifact: InboxArtifact) => void;
  detail: {
    eyebrowIcon: ReactNode;
    eyebrow: string;
    title: string;
    description: string;
    options: InboxOption[];
    placeholder: string;
    later: string;
    send: string;
  };
  panel: {
    tabs: InboxTab[];
    activeTab: string;
    summary: string;
    facts: { label: string; value: ReactNode }[];
    stepsLabel: string;
    steps: InboxStep[];
    artifactsLabel: string;
    artifacts: InboxArtifact[];
  };
}

function StepDot({ s }: { s: InboxStep["state"] }) {
  if (s === "done")
    return (
      <span className="relative z-10 inline-flex size-[1.125rem] items-center justify-center rounded-full bg-accent text-[#10151c]">
        <Check className="size-3 stroke-[3]" />
      </span>
    );
  return <span className={cn("relative z-10 size-[1.125rem] rounded-full border-[1.5px] bg-[#181819]", s === "active" ? "border-warning" : "border-line-strong")} />;
}

/** Inbox screen with a task panel. */
export function InboxScreen({
  shell, labels, workspace, nav, active, list, selectedId, selected, defaultSelected, onSelectedChange, onSelectItem,
  filter: filterProp, defaultFilter, onFilterChange, option, defaultOption, onOptionChange, onSelectOption,
  answer, defaultAnswer = "", onAnswerChange, onLater, onSend, tab: tabProp, defaultTab, onTabChange, onSelectTab, onCloseTab,
  onNewTab, onTogglePanel, onOpenArtifact, detail, panel, ...rest
}: InboxScreenProps) {
  const p = { list, detail, panel };
  const t = { ...defaultInboxLabels, ...labels };
  const [sel, setSel] = useControllableState({ value: selected, defaultValue: defaultSelected ?? selectedId, onChange: onSelectedChange });
  const [open, setOpen] = useControllableState<string | undefined>({ value: option, defaultValue: defaultOption ?? p.detail.options[0]?.id, onChange: onOptionChange });
  const [filter, setFilter] = useControllableState({ value: filterProp, defaultValue: defaultFilter ?? p.list.tabs[0], onChange: onFilterChange });
  const [text, setText] = useControllableState({ value: answer, defaultValue: defaultAnswer, onChange: onAnswerChange });
  const [activeTab, setActiveTab] = useControllableState({ value: tabProp, defaultValue: defaultTab ?? p.panel.activeTab, onChange: onTabChange });
  return (
    <ProductApp
      {...rest}
      shell={shell}
      workspace={workspace}
      nav={nav}
      active={active}
      asideWidth={389}
      contentClassName="overflow-hidden"
      aside={
        <div className="flex h-full flex-col bg-surface">
          <div className="flex h-[2.5625rem] shrink-0 items-center justify-between pl-1.5 pr-2.5 pt-1">
            <div role="tablist" className="flex min-w-0 items-center gap-1 @max-[32rem]:overflow-x-auto @max-[32rem]:[&>button]:shrink-0">
              {p.panel.tabs.map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  role="tab"
                  aria-selected={pt.id === activeTab}
                  onClick={() => {
                    setActiveTab(pt.id);
                    onSelectTab?.(pt.id, pt);
                  }}
                  onKeyDown={
                    pt.closable && onCloseTab
                      ? (e) => {
                          if (e.key === "Delete" || e.key === "Backspace") {
                            e.preventDefault();
                            onCloseTab(pt.id, pt);
                          }
                        }
                      : undefined
                  }
                  className={cn(
                    "inline-flex h-7 items-center gap-2 rounded-md px-2.5 text-[0.875rem] transition-colors [&_svg]:size-3.5",
                    pt.id === activeTab ? "w-[7rem] bg-raised text-fg" : "w-[5.75rem] text-muted hover:text-fg",
                  )}
                >
                  <span className="shrink-0 text-muted">{pt.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-left">{pt.label}</span>
                  {pt.closable && (
                    <X
                      className="size-3 shrink-0 text-muted"
                      aria-label={t.closeTab}
                      onClick={
                        onCloseTab
                          ? (e) => {
                              e.stopPropagation();
                              onCloseTab(pt.id, pt);
                            }
                          : undefined
                      }
                    />
                  )}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 text-muted">
              <button type="button" aria-label={t.newTab} onClick={onNewTab} className="inline-flex size-7 items-center justify-center rounded-md hover:bg-white/[0.05] hover:text-fg">
                <Plus className="size-4" />
              </button>
              <button type="button" aria-label={t.togglePanel} onClick={onTogglePanel} className="inline-flex size-7 items-center justify-center rounded-md hover:bg-white/[0.05] hover:text-fg">
                <PanelRight className="size-[1.125rem] stroke-[1.5]" />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden px-[0.875rem] pt-7">
            <p className="text-[0.875rem] leading-[1.3125rem] text-fg-soft">{p.panel.summary}</p>
            <dl className="mt-[1.1875rem] flex flex-col gap-[0.725rem] text-[0.875rem]">
              {p.panel.facts.map((f) => (
                <div key={f.label} className="flex items-center">
                  <dt className="w-[5.0625rem] text-muted">{f.label}</dt>
                  <dd className="text-fg">{f.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-[1.625rem] text-[0.875rem] text-muted">{p.panel.stepsLabel}</div>
            <ol className="relative mt-2 flex flex-col rounded-xl bg-[#181819] px-[0.625rem] py-[0.4375rem]">
              <span aria-hidden className="absolute bottom-6 left-[1.1875rem] top-6 w-px bg-line-strong" />
              {p.panel.steps.map((s) => (
                <li key={s.id} className="flex h-[1.84375rem] items-center gap-2.5 text-[0.875rem]">
                  <StepDot s={s.state} />
                  <span className={cn("flex-1", s.state === "done" ? "text-muted" : s.state === "active" ? "text-fg" : "text-muted")}>{s.label}</span>
                  {s.badge && <span className="inline-flex h-5 items-center rounded-[0.3125rem] bg-warning-bg px-1.5 text-[0.75rem] text-warning">{s.badge}</span>}
                </li>
              ))}
            </ol>
            <div className="mt-[0.875rem] flex items-baseline gap-2 text-[0.875rem] text-muted">
              {p.panel.artifactsLabel}
              <span className="text-[#909096] light:text-[#68686e]">{p.panel.artifacts.length}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.panel.artifacts.map((a) => (
                <button key={a.id} type="button" onClick={() => onOpenArtifact?.(a.id, a)} className="inline-flex h-8 items-center gap-2 rounded-lg bg-raised px-2.5 text-[0.875rem] text-fg hover:bg-[#2e2e30] [&_svg]:size-3.5">
                  {a.icon}
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      }
    >
      <div className="flex h-full @max-[51rem]/main:flex-col @max-[51rem]/main:overflow-y-auto">
        <section className="flex w-[21.25rem] shrink-0 flex-col border-r border-line @max-[51rem]/main:w-full @max-[51rem]/main:border-b @max-[51rem]/main:border-r-0 @max-[51rem]/main:pb-2">
          <header className="flex h-[3.25rem] shrink-0 items-center justify-between pl-[1.375rem] pr-3 pt-px @max-[51rem]/main:h-auto @max-[51rem]/main:min-h-[3.25rem] @max-[51rem]/main:flex-wrap @max-[51rem]/main:gap-y-1 @max-[51rem]/main:py-2">
            <div className="flex items-baseline gap-2 text-[0.875rem] text-fg">
              {p.list.title}
              <span className="text-[#909096] light:text-[#68686e]">{p.list.count}</span>
            </div>
            <div role="tablist" aria-label={t.inboxFilter} className="flex items-center rounded-lg bg-surface p-0.5">
              {p.list.tabs.map((ft) => (
                <button
                  key={ft}
                  type="button"
                  role="tab"
                  aria-selected={ft === filter}
                  onClick={() => setFilter(ft)}
                  className={cn("h-7 rounded-md px-2.5 text-[0.875rem] transition-colors", ft === filter ? "bg-raised text-fg" : "text-muted hover:text-fg")}
                >
                  {ft}
                </button>
              ))}
            </div>
          </header>
          <ul className="px-[0.625rem] pt-[0.375rem]">
            {p.list.items.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSel(it.id);
                    onSelectItem?.(it.id, it);
                  }}
                  className={cn("flex h-[3.75rem] w-full items-start gap-3 rounded-lg px-[0.8125rem] pt-[0.5625rem] text-left transition-colors @max-[51rem]/main:h-auto @max-[51rem]/main:min-h-[3.75rem] @max-[51rem]/main:pb-2", it.id === sel ? "bg-[#222025]" : "hover:bg-white/[0.03]")}
                >
                  <span className="mt-0.5 inline-flex size-[1.125rem] shrink-0 items-center justify-center [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">{it.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.875rem] leading-5 text-fg">{it.title}</span>
                    <span className="block text-[0.8125rem] leading-5 text-[#909096] light:text-[#68686e]">{it.sub}</span>
                  </span>
                  {it.unread && <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-label={t.unread} />}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="min-w-0 flex-1 overflow-hidden @max-[51rem]/main:flex-none">
          <div className="mx-auto w-full max-w-[25.625rem] pt-[6.75rem] @max-[51rem]/main:px-4 @max-[51rem]/main:pb-6 @max-[51rem]/main:pt-6">
            <div className="flex items-center gap-2 text-[0.875rem] text-muted [&_svg]:size-4 [&_svg]:text-[#b690ee]">
              {p.detail.eyebrowIcon}
              {p.detail.eyebrow}
            </div>
            <h2 className="mt-[0.5rem] w-full max-w-[19.375rem] text-[1.6875rem] font-medium leading-[2.125rem] tracking-[-0.01em] text-fg">{p.detail.title}</h2>
            <p className="mt-[0.8125rem] text-[0.90625rem] leading-[1.4375rem] text-muted">{p.detail.description}</p>
            <div role="radiogroup" aria-label={p.detail.title} className="mt-[2.0625rem] rounded-xl border border-line bg-surface p-[0.3125rem]">
              {p.detail.options.map((o, i) => {
                const on = o.id === open;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => {
                      setOpen(o.id);
                      onSelectOption?.(o.id, o);
                    }}
                    className={cn("flex w-full items-start gap-3 rounded-lg px-[0.8125rem] py-[0.6875rem] text-left transition-colors", on ? "bg-[#282829]" : "hover:bg-white/[0.03]")}
                  >
                    <span className={cn("mt-0.5 inline-flex size-[1.3125rem] shrink-0 items-center justify-center rounded-md border text-[0.75rem]", on ? "border-transparent bg-fg text-[#1b1b1d]" : "border-line-strong text-muted")}>{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[0.90625rem] font-medium leading-5 text-fg @max-[51rem]/main:flex-wrap">
                        {o.title}
                        {o.tag && <span className="rounded-[0.3125rem] bg-[#22385c] px-1.5 text-[0.78125rem] font-normal leading-5 text-[#6eaaf5]">{o.tag}</span>}
                      </span>
                      <span className="mt-0.5 block text-[0.90625rem] leading-5 text-muted">{o.summary}</span>
                      {on && (o.pros || o.cons) && (
                        <ul className="mt-[0.6875rem] flex flex-col gap-px text-[0.84375rem] leading-[1.1875rem] text-muted">
                          {o.pros?.map((t) => (
                            <li key={t} className="flex gap-3"><span className="w-2 text-[#909096] light:text-[#68686e]">+</span>{t}</li>
                          ))}
                          {o.cons?.map((t) => (
                            <li key={t} className="flex gap-3"><span className="w-2 text-[#909096] light:text-[#68686e]">–</span>{t}</li>
                          ))}
                        </ul>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-[1.0625rem] flex items-center gap-3">
              <input value={text} onChange={(e) => setText(e.target.value)} aria-label={p.detail.placeholder} placeholder={p.detail.placeholder} className="h-[2.125rem] min-w-0 flex-1 rounded-lg bg-[#181819] px-3.5 text-[0.90625rem] text-fg outline-none placeholder:text-[#909096] focus-visible:ring-1 focus-visible:ring-line-strong" />
              <Button variant="ghost" size="sm" className="h-8 text-fg" onClick={() => onLater?.(sel, p.list.items.find((i) => i.id === sel))}>{p.detail.later}</Button>
              <Button
                variant="primary"
                size="sm"
                className="h-8"
                onClick={() => onSend?.(sel, { optionId: open, option: p.detail.options.find((o) => o.id === open), text })}
              >
                {p.detail.send}
              </Button>
            </div>
          </div>
        </section>
      </div>
    </ProductApp>
  );
}
