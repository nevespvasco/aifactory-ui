/**
 * Screen: settings / Billing (subscription). Composition of screens/_layouts SettingsLayout + _shared/settings-bits.
 * Reuses: @/components/{button,badge,segmented-control}, lucide-react.
 */
import type { ComponentProps } from "react";
import { ArrowUpRight, Check, ChevronDown, Info, Minus, Plus, Zap } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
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

/** Fixed UI text of the page that is not data. */
export interface SettingsSubscriptionLabels {
  /** Accessible name of the monthly / yearly switch. */
  billingCycle: string;
}

const defaultLabels: SettingsSubscriptionLabels = { billingCycle: "Billing cycle" };

/** Billing cycle shown in the plan comparison. */
export type SubscriptionCycle = "monthly" | "yearly";

type PageFrame = Omit<
  ComponentProps<typeof SettingsPage>,
  "activeKey" | "userName" | "title" | "description" | "children" | "contentWidth" | "searchPlaceholder" | "searchShortcut" | "user"
>;

export interface SettingsSubscriptionProps extends PageFrame {
  /** Override the page's fixed UI text. */
  labels?: Partial<SettingsSubscriptionLabels>;
  /** Signed-in user's name in the sidebar footer (overridden by `shell.user`). */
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
  /** Billing cycle (controlled). */
  cycle?: SubscriptionCycle;
  /** Initial billing cycle when uncontrolled. Default "monthly". */
  defaultCycle?: SubscriptionCycle;
  /** Called with the cycle when the monthly / yearly switch changes. */
  onCycleChange?: (cycle: SubscriptionCycle) => void;
  /** Called when the docs link is pressed (the link still follows its `href`). */
  onDocs?: () => void;
  /** Called when the bill details button is pressed. */
  onBillDetails?: () => void;
  /** Called when the Explore plans button is pressed. */
  onExplore?: () => void;
  /** Called when the Manage members button is pressed. */
  onManageMembers?: () => void;
}

/** Billing page: current plan, usage and plan comparison. */
export function SettingsSubscription({
  labels,
  userName,
  title,
  description,
  docs,
  plan,
  bill,
  quotas,
  plansTitle,
  plansDescription,
  cycles,
  planLabel,
  planName,
  members,
  current,
  plans,
  cycle,
  defaultCycle,
  onCycleChange,
  onDocs,
  onBillDetails,
  onExplore,
  onManageMembers,
  ...frame
}: SettingsSubscriptionProps) {
  const t = { ...defaultLabels, ...labels };
  const [cur, setCur] = useControllableState<SubscriptionCycle>({ value: cycle, defaultValue: defaultCycle ?? "monthly", onChange: onCycleChange });
  const yearly = cur === "yearly";
  return (
    <SettingsPage
      {...frame}
      activeKey="billing"
      userName={userName}
      title={
        <span className="flex items-center justify-between">
          {title}
          <a href="#docs" onClick={onDocs} className="inline-flex items-center gap-1 text-[0.875rem] font-normal text-fg-soft hover:text-fg">{docs}<ArrowUpRight className="size-3.5" /></a>
        </span>
      }
      description={description}
      contentWidth={863}
    >
      <div className="-mt-2 overflow-hidden rounded-xl border border-line bg-surface">
        <div className="grid grid-cols-[1fr_1fr] divide-x divide-line border-b border-line @max-[40rem]/main:grid-cols-1 @max-[40rem]/main:divide-x-0 @max-[40rem]/main:divide-y">
          <div className="flex flex-col gap-5 p-6">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-10 items-center justify-center rounded-xl bg-info-bg text-info"><Zap className="size-5" /></span>
              <div>
                <div className="text-[0.9375rem] font-medium text-fg">{plan.name}</div>
                <div className="text-[0.8125rem] text-muted">{plan.detail}</div>
              </div>
            </div>
            <Button size="sm" className="self-start" onClick={onExplore}>{plan.action}</Button>
          </div>
          <div className="p-6">
            <div className="flex items-center gap-1.5 text-[0.9375rem] font-medium text-fg">{bill.label}<Info className="size-3.5 text-muted" /></div>
            <div className="mt-0.5 text-[0.8125rem] text-muted">{bill.renews}</div>
            <div className="mt-3 flex items-center justify-between">
              <button type="button" onClick={onBillDetails} className="inline-flex items-center gap-1 text-[0.8125rem] text-fg-soft hover:text-fg">{bill.details}<ChevronDown className="size-3.5" /></button>
              <span className="text-[1.375rem] font-semibold text-fg">{bill.amount}</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-4 gap-6 px-6 pb-6 pt-5 @max-[40rem]/main:grid-cols-2">
          {quotas.map((q) => (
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
        <div className="flex items-end justify-between @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-3">
          <div>
            <h2 className="text-[0.9375rem] font-medium leading-6 text-fg">{plansTitle}</h2>
            <p className="text-[0.875rem] text-muted">{plansDescription}</p>
          </div>
          <div role="group" aria-label={t.billingCycle} className="flex h-8 items-center gap-0.5 rounded-lg bg-raised p-0.5 text-[0.8125rem]">
            <button type="button" aria-pressed={!yearly} onClick={() => setCur("monthly")} className={cn("h-7 rounded-md px-2.5", !yearly ? "bg-solid text-solid-fg" : "text-muted hover:text-fg")}>{cycles.monthly}</button>
            <button type="button" aria-pressed={yearly} onClick={() => setCur("yearly")} className={cn("flex h-7 items-center gap-1.5 rounded-md px-2.5", yearly ? "bg-solid text-solid-fg" : "text-muted hover:text-fg")}>
              {cycles.yearly}
              <Badge size="sm" variant="info">{cycles.yearlyBadge}</Badge>
            </button>
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5 @max-[40rem]/main:flex-wrap @max-[40rem]/main:gap-3">
            <div>
              <div className="text-[0.8125rem] text-muted">{planLabel}</div>
              <div className="text-[0.9375rem] font-medium text-fg">{planName}</div>
            </div>
            <div className="flex items-center gap-4 text-[0.8125rem] text-muted">
              {members.count}
              <Button size="sm" onClick={onManageMembers}>{members.action}</Button>
            </div>
          </div>
          <div className="flex items-center gap-2 px-5 py-3.5">
            <span className="text-[0.9375rem] font-medium text-fg">{current.name}</span>
            <Badge size="sm">{current.badge}</Badge>
            <span className="ml-auto text-[0.9375rem] text-fg"><b className="font-semibold">{current.price}</b> <span className="text-muted">{current.unit}</span></span>
          </div>
          <div className="grid grid-cols-2 gap-5 px-3 pb-5 @max-[40rem]/main:grid-cols-1">
            {plans.map((pl) => (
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

