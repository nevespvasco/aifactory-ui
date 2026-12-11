/**
 * Screen: agent decision inbox (Fieldwork). Left: inbox list (Open / Done); centre: a question with selectable options,
 * free-text answer, Later / Send; right panel: tabs (task + artifacts) with status, steps and artifact chips.
 * Reuses: screens/_shared/product-app (AppShell), @/components/button, lucide-react.
 */
import { useState, type ReactNode } from "react";
import { Check, Plus, PanelRight, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/button";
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
export interface InboxScreenProps {
  workspace: string;
  nav: ProductNavGroup[];
  active: string;
  list: { title: string; count: number; tabs: [string, string]; items: InboxItem[] };
  selectedId: string;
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
export function InboxScreen(p: InboxScreenProps) {
  const [sel, setSel] = useState(p.selectedId);
  const [open, setOpen] = useState(p.detail.options[0]?.id);
  const [tab, setTab] = useState(p.list.tabs[0]);
  return (
    <ProductApp
      workspace={p.workspace}
      nav={p.nav}
      active={p.active}
      asideWidth={389}
      contentClassName="overflow-hidden"
      aside={
        <div className="flex h-full flex-col bg-surface">
          <div className="flex h-[2.5625rem] shrink-0 items-center justify-between pl-1.5 pr-2.5 pt-1">
            <div role="tablist" className="flex min-w-0 items-center gap-1">
              {p.panel.tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={t.id === p.panel.activeTab}
                  className={cn(
                    "inline-flex h-7 items-center gap-2 rounded-md px-2.5 text-[0.875rem] transition-colors [&_svg]:size-3.5",
                    t.id === p.panel.activeTab ? "w-[7rem] bg-raised text-fg" : "w-[5.75rem] text-muted hover:text-fg",
                  )}
                >
                  <span className="shrink-0 text-muted">{t.icon}</span>
                  <span className="min-w-0 flex-1 truncate text-left">{t.label}</span>
                  {t.closable && <X className="size-3 shrink-0 text-muted" aria-label="Close tab" />}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 text-muted">
              <button type="button" aria-label="New tab" className="inline-flex size-7 items-center justify-center rounded-md hover:bg-white/[0.05] hover:text-fg">
                <Plus className="size-4" />
              </button>
              <button type="button" aria-label="Toggle panel" className="inline-flex size-7 items-center justify-center rounded-md hover:bg-white/[0.05] hover:text-fg">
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
              <span className="text-[#909096]">{p.panel.artifacts.length}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.panel.artifacts.map((a) => (
                <button key={a.id} type="button" className="inline-flex h-8 items-center gap-2 rounded-lg bg-raised px-2.5 text-[0.875rem] text-fg hover:bg-[#2e2e30] [&_svg]:size-3.5">
                  {a.icon}
                  {a.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      }
    >
      <div className="flex h-full">
        <section className="flex w-[21.25rem] shrink-0 flex-col border-r border-line">
          <header className="flex h-[3.25rem] shrink-0 items-center justify-between pl-[1.375rem] pr-3 pt-px">
            <div className="flex items-baseline gap-2 text-[0.875rem] text-fg">
              {p.list.title}
              <span className="text-[#909096]">{p.list.count}</span>
            </div>
            <div role="tablist" aria-label="Inbox filter" className="flex items-center rounded-lg bg-surface p-0.5">
              {p.list.tabs.map((t) => (
                <button
                  key={t}
                  type="button"
                  role="tab"
                  aria-selected={t === tab}
                  onClick={() => setTab(t)}
                  className={cn("h-7 rounded-md px-2.5 text-[0.875rem] transition-colors", t === tab ? "bg-raised text-fg" : "text-muted hover:text-fg")}
                >
                  {t}
                </button>
              ))}
            </div>
          </header>
          <ul className="px-[0.625rem] pt-[0.375rem]">
            {p.list.items.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => setSel(it.id)}
                  className={cn("flex h-[3.75rem] w-full items-start gap-3 rounded-lg px-[0.8125rem] pt-[0.5625rem] text-left transition-colors", it.id === sel ? "bg-[#222025]" : "hover:bg-white/[0.03]")}
                >
                  <span className="mt-0.5 inline-flex size-[1.125rem] shrink-0 items-center justify-center [&_svg]:size-[1.125rem] [&_svg]:stroke-[1.5]">{it.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.875rem] leading-5 text-fg">{it.title}</span>
                    <span className="block text-[0.8125rem] leading-5 text-[#909096]">{it.sub}</span>
                  </span>
                  {it.unread && <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="min-w-0 flex-1 overflow-hidden">
          <div className="mx-auto w-[25.625rem] pt-[6.75rem]">
            <div className="flex items-center gap-2 text-[0.875rem] text-muted [&_svg]:size-4 [&_svg]:text-[#b690ee]">
              {p.detail.eyebrowIcon}
              {p.detail.eyebrow}
            </div>
            <h2 className="mt-[0.5rem] w-[19.375rem] text-[1.6875rem] font-medium leading-[2.125rem] tracking-[-0.01em] text-fg">{p.detail.title}</h2>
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
                    onClick={() => setOpen(o.id)}
                    className={cn("flex w-full items-start gap-3 rounded-lg px-[0.8125rem] py-[0.6875rem] text-left transition-colors", on ? "bg-[#282829]" : "hover:bg-white/[0.03]")}
                  >
                    <span className={cn("mt-0.5 inline-flex size-[1.3125rem] shrink-0 items-center justify-center rounded-md border text-[0.75rem]", on ? "border-transparent bg-fg text-[#1b1b1d]" : "border-line-strong text-muted")}>{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[0.90625rem] font-medium leading-5 text-fg">
                        {o.title}
                        {o.tag && <span className="rounded-[0.3125rem] bg-[#22385c] px-1.5 text-[0.78125rem] font-normal leading-5 text-[#6eaaf5]">{o.tag}</span>}
                      </span>
                      <span className="mt-0.5 block text-[0.90625rem] leading-5 text-muted">{o.summary}</span>
                      {on && (o.pros || o.cons) && (
                        <ul className="mt-[0.6875rem] flex flex-col gap-px text-[0.84375rem] leading-[1.1875rem] text-muted">
                          {o.pros?.map((t) => (
                            <li key={t} className="flex gap-3"><span className="w-2 text-[#909096]">+</span>{t}</li>
                          ))}
                          {o.cons?.map((t) => (
                            <li key={t} className="flex gap-3"><span className="w-2 text-[#909096]">–</span>{t}</li>
                          ))}
                        </ul>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
            <div className="mt-[1.0625rem] flex items-center gap-3">
              <input aria-label={p.detail.placeholder} placeholder={p.detail.placeholder} className="h-[2.125rem] min-w-0 flex-1 rounded-lg bg-[#181819] px-3.5 text-[0.90625rem] text-fg outline-none placeholder:text-[#909096] focus-visible:ring-1 focus-visible:ring-line-strong" />
              <Button variant="ghost" size="sm" className="h-8 text-fg">{p.detail.later}</Button>
              <Button variant="primary" size="sm" className="h-8">{p.detail.send}</Button>
            </div>
          </div>
        </section>
      </div>
    </ProductApp>
  );
}
