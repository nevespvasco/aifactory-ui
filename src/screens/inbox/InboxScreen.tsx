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
      <span className="relative z-10 inline-flex size-[18px] items-center justify-center rounded-full bg-accent text-[#10151c]">
        <Check className="size-3 stroke-[3]" />
      </span>
    );
  return <span className={cn("relative z-10 size-[18px] rounded-full border-[1.5px] bg-[#181819]", s === "active" ? "border-warning" : "border-line-strong")} />;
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
          <div className="flex h-[41px] shrink-0 items-center justify-between pl-1.5 pr-2.5 pt-1">
            <div role="tablist" className="flex min-w-0 items-center gap-1">
              {p.panel.tabs.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={t.id === p.panel.activeTab}
                  className={cn(
                    "inline-flex h-7 items-center gap-2 rounded-md px-2.5 text-[14px] transition-colors [&_svg]:size-3.5",
                    t.id === p.panel.activeTab ? "w-[112px] bg-raised text-fg" : "w-[92px] text-muted hover:text-fg",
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
                <PanelRight className="size-[18px] stroke-[1.5]" />
              </button>
            </div>
          </div>
          <div className="min-h-0 flex-1 overflow-hidden px-[14px] pt-7">
            <p className="text-[14px] leading-[21px] text-fg-soft">{p.panel.summary}</p>
            <dl className="mt-[19px] flex flex-col gap-[11.6px] text-[14px]">
              {p.panel.facts.map((f) => (
                <div key={f.label} className="flex items-center">
                  <dt className="w-[81px] text-muted">{f.label}</dt>
                  <dd className="text-fg">{f.value}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-[26px] text-[14px] text-muted">{p.panel.stepsLabel}</div>
            <ol className="relative mt-2 flex flex-col rounded-xl bg-[#181819] px-[10px] py-[7px]">
              <span aria-hidden className="absolute bottom-6 left-[19px] top-6 w-px bg-line-strong" />
              {p.panel.steps.map((s) => (
                <li key={s.id} className="flex h-[29.5px] items-center gap-2.5 text-[14px]">
                  <StepDot s={s.state} />
                  <span className={cn("flex-1", s.state === "done" ? "text-muted" : s.state === "active" ? "text-fg" : "text-muted")}>{s.label}</span>
                  {s.badge && <span className="inline-flex h-5 items-center rounded-[5px] bg-warning-bg px-1.5 text-[12px] text-warning">{s.badge}</span>}
                </li>
              ))}
            </ol>
            <div className="mt-[14px] flex items-baseline gap-2 text-[14px] text-muted">
              {p.panel.artifactsLabel}
              <span className="text-[#909096]">{p.panel.artifacts.length}</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {p.panel.artifacts.map((a) => (
                <button key={a.id} type="button" className="inline-flex h-8 items-center gap-2 rounded-lg bg-raised px-2.5 text-[14px] text-fg hover:bg-[#2e2e30] [&_svg]:size-3.5">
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
        <section className="flex w-[340px] shrink-0 flex-col border-r border-line">
          <header className="flex h-[52px] shrink-0 items-center justify-between pl-[22px] pr-3 pt-px">
            <div className="flex items-baseline gap-2 text-[14px] text-fg">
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
                  className={cn("h-7 rounded-md px-2.5 text-[14px] transition-colors", t === tab ? "bg-raised text-fg" : "text-muted hover:text-fg")}
                >
                  {t}
                </button>
              ))}
            </div>
          </header>
          <ul className="px-[10px] pt-[6px]">
            {p.list.items.map((it) => (
              <li key={it.id}>
                <button
                  type="button"
                  onClick={() => setSel(it.id)}
                  className={cn("flex h-[60px] w-full items-start gap-3 rounded-lg px-[13px] pt-[9px] text-left transition-colors", it.id === sel ? "bg-[#222025]" : "hover:bg-white/[0.03]")}
                >
                  <span className="mt-0.5 inline-flex size-[18px] shrink-0 items-center justify-center [&_svg]:size-[18px] [&_svg]:stroke-[1.5]">{it.icon}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] leading-5 text-fg">{it.title}</span>
                    <span className="block text-[13px] leading-5 text-[#909096]">{it.sub}</span>
                  </span>
                  {it.unread && <span className="mt-2 size-1.5 shrink-0 rounded-full bg-accent" aria-label="Unread" />}
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section className="min-w-0 flex-1 overflow-hidden">
          <div className="mx-auto w-[410px] pt-[108px]">
            <div className="flex items-center gap-2 text-[14px] text-muted [&_svg]:size-4 [&_svg]:text-[#b690ee]">
              {p.detail.eyebrowIcon}
              {p.detail.eyebrow}
            </div>
            <h2 className="mt-[8px] w-[310px] text-[27px] font-medium leading-[34px] tracking-[-0.01em] text-fg">{p.detail.title}</h2>
            <p className="mt-[13px] text-[14.5px] leading-[23px] text-muted">{p.detail.description}</p>
            <div role="radiogroup" aria-label={p.detail.title} className="mt-[33px] rounded-xl border border-line bg-surface p-[5px]">
              {p.detail.options.map((o, i) => {
                const on = o.id === open;
                return (
                  <button
                    key={o.id}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setOpen(o.id)}
                    className={cn("flex w-full items-start gap-3 rounded-lg px-[13px] py-[11px] text-left transition-colors", on ? "bg-[#282829]" : "hover:bg-white/[0.03]")}
                  >
                    <span className={cn("mt-0.5 inline-flex size-[21px] shrink-0 items-center justify-center rounded-md border text-[12px]", on ? "border-transparent bg-fg text-[#1b1b1d]" : "border-line-strong text-muted")}>{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2 text-[14.5px] font-medium leading-5 text-fg">
                        {o.title}
                        {o.tag && <span className="rounded-[5px] bg-[#22385c] px-1.5 text-[12.5px] font-normal leading-5 text-[#6eaaf5]">{o.tag}</span>}
                      </span>
                      <span className="mt-0.5 block text-[14.5px] leading-5 text-muted">{o.summary}</span>
                      {on && (o.pros || o.cons) && (
                        <ul className="mt-[11px] flex flex-col gap-px text-[13.5px] leading-[19px] text-muted">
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
            <div className="mt-[17px] flex items-center gap-3">
              <input aria-label={p.detail.placeholder} placeholder={p.detail.placeholder} className="h-[34px] min-w-0 flex-1 rounded-lg bg-[#181819] px-3.5 text-[14.5px] text-fg outline-none placeholder:text-[#909096] focus-visible:ring-1 focus-visible:ring-line-strong" />
              <Button variant="ghost" size="sm" className="h-8 text-fg">{p.detail.later}</Button>
              <Button variant="primary" size="sm" className="h-8">{p.detail.send}</Button>
            </div>
          </div>
        </section>
      </div>
    </ProductApp>
  );
}
