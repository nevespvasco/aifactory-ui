/**
 * Screen: settings / Billing (subscription). Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{button,badge,segmented-control}, lucide-react.
 */
import { useState } from "react";
import { ArrowUpRight, Check, ChevronDown, Info, Minus, Plus, Zap } from "lucide-react";
import { cn } from "@/lib/cn";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { SettingsPage } from "../_shared/settings-bits";

export interface BillingQuota {
  id: string;
  label: string;
  used: string;
  total: string;
  /** Percent filled 0-100. */
  percent: number;
  /** Warning colour. */
  hot?: boolean;
  /** Info tooltip glyph after the label. */
  info?: boolean;
  /** Plus button (add seats). */
  add?: boolean;
}
export interface BillingFeature {
  text: string;
  /** Bold lead before the text. */
  lead?: string;
  /** Dash instead of a check. */
  muted?: boolean;
}
export interface BillingPlan {
  id: string;
  name: string;
  tagline: string;
  price: string;
  priceNote: string;
  intro?: string;
  features: BillingFeature[];
  highlight?: boolean;
}

export interface SettingsSubscriptionProps {
  userName: string;
  title: string;
  description: string;
  docs: string;
  plan: { name: string; detail: string; action: string };
  bill: { label: string; renews: string; details: string; amount: string };
  quotas: BillingQuota[];
  plansTitle: string;
  plansDescription: string;
  cycles: { monthly: string; yearly: string; yearlyBadge: string };
  planLabel: string;
  planName: string;
  members: { count: string; action: string };
  current: { name: string; badge: string; price: string; unit: string };
  plans: BillingPlan[];
  onExplore?: () => void;
  onManageMembers?: () => void;
}

/** Billing page: current plan, usage and plan comparison. */
export function SettingsSubscription(p: SettingsSubscriptionProps) {
  const [yearly, setYearly] = useState(false);
  return (
    <SettingsPage
      activeKey="billing"
      userName={p.userName}
      title={
        <span className="flex items-center justify-between">
          {p.title}
          <a href="#docs" className="inline-flex items-center gap-1 text-[0.875rem] font-normal text-fg-soft hover:text-fg">{p.docs}<ArrowUpRight className="size-3.5" /></a>
        </span>
      }
      description={p.description}
      contentWidth={863}
    >
      <div className="-mt-2 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="grid grid-cols-[1fr_1fr] divide-x divide-line border-b border-line">
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-info-bg text-info"><Zap className="size-5" /></span>
              <div>
                <div className="text-[0.9375rem] font-medium text-fg">{p.plan.name}</div>
                <div className="text-[0.8125rem] text-muted">{p.plan.detail}</div>
              </div>
            </div>
            <Button size="sm" className="self-start" onClick={p.onExplore}>{p.plan.action}</Button>
          </div>
          <div className="p-6">
            <div className="flex items-center gap-1.5 text-[0.9375rem] font-medium text-fg">{p.bill.label}<Info className="size-3.5 text-muted" /></div>
            <div className="mt-0.5 text-[0.8125rem] text-muted">{p.bill.renews}</div>
            <div className="mt-3 flex items-center justify-between">
              <button type="button" className="inline-flex items-center gap-1 text-[0.8125rem] text-fg-soft hover:text-fg">{p.bill.details}<ChevronDown className="size-3.5" /></button>
              <span className="text-[1.375rem] font-semibold text-fg">{p.bill.amount}</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-6 px-6 pb-6 pt-5">
          {p.quotas.map((q) => (
            <div key={q.id}>
              <div className="flex items-center justify-between text-[0.875rem] font-medium text-fg">
                <span className="flex items-center gap-1.5">{q.label}{q.info && <Info className="size-3.5 text-muted" />}</span>
                {q.add && <Plus className="size-4 text-muted" />}
              </div>
              <div className="mt-1 text-[0.8125rem] text-muted"><span className="text-fg">{q.used}</span> / {q.total}</div>
              <div className="mt-1.5 h-[0.1875rem] rounded-full bg-raised"><div className={cn("h-full rounded-full", q.hot ? "bg-warning" : "bg-info")} style={{ width: `${q.percent}%` }} /></div>
            </div>
          ))}
        </div>
      </div>
      <section className="mt-5 flex flex-col gap-3">
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-[0.9375rem] font-medium leading-6 text-fg">{p.plansTitle}</h2>
            <p className="text-[0.875rem] text-muted">{p.plansDescription}</p>
          </div>
          <div role="group" aria-label="Billing cycle" className="flex h-8 items-center gap-0.5 rounded-lg bg-raised p-0.5 text-[0.8125rem]">
            <button type="button" aria-pressed={!yearly} onClick={() => setYearly(false)} className={cn("h-7 rounded-md px-2.5", !yearly ? "bg-solid text-solid-fg" : "text-muted hover:text-fg")}>{p.cycles.monthly}</button>
            <button type="button" aria-pressed={yearly} onClick={() => setYearly(true)} className={cn("flex h-7 items-center gap-1.5 rounded-md px-2.5", yearly ? "bg-solid text-solid-fg" : "text-muted hover:text-fg")}>
              {p.cycles.yearly}
              <Badge size="sm" variant="info">{p.cycles.yearlyBadge}</Badge>
            </button>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div>
              <div className="text-[0.8125rem] text-muted">{p.planLabel}</div>
              <div className="text-[0.9375rem] font-medium text-fg">{p.planName}</div>
            </div>
            <div className="flex items-center gap-4 text-[0.8125rem] text-muted">
              {p.members.count}
              <Button size="sm" onClick={p.onManageMembers}>{p.members.action}</Button>
            </div>
          </div>
          <div className="flex items-center gap-2 px-5 py-3.5">
            <span className="text-[0.9375rem] font-medium text-fg">{p.current.name}</span>
            <Badge size="sm">{p.current.badge}</Badge>
            <span className="ml-auto text-[0.9375rem] text-fg"><b className="font-semibold">{p.current.price}</b> <span className="text-muted">{p.current.unit}</span></span>
          </div>
          <div className="grid grid-cols-2 gap-5 px-3 pb-5">
            {p.plans.map((pl) => (
              <PlanPanel key={pl.id} plan={pl} />
            ))}
          </div>
        </div>
      </section>
    </SettingsPage>
  );
}

function PlanPanel({ plan }: { plan: BillingPlan }) {
  return (
    <div className={cn("rounded-xl border border-transparent p-6", plan.highlight && "border-line-strong bg-gradient-to-b from-transparent to-info/10")}>
      <div className="text-[1rem] font-medium text-fg">{plan.name}</div>
      <p className="mt-1 text-[0.875rem] leading-5 text-muted">{plan.tagline}</p>
      <div className="mt-4 text-[2rem] font-semibold leading-10 text-fg">{plan.price}</div>
      <div className="text-[0.8125rem] text-muted">{plan.priceNote}</div>
      {plan.intro && <div className="mt-4 text-[0.8125rem] text-muted">{plan.intro}</div>}
      <ul className="mt-4 flex flex-col gap-[0.875rem] text-[0.875rem] text-fg-soft">
        {plan.features.map((f) => (
          <li key={f.text} className="flex items-start gap-2.5">
            {f.muted ? <Minus className="mt-0.5 size-3.5 shrink-0 text-faint" /> : <Check className="mt-0.5 size-3.5 shrink-0 text-muted" />}
            <span>{f.lead && <b className="font-medium text-fg">{f.lead}</b>}{f.lead ? ": " : ""}{f.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

