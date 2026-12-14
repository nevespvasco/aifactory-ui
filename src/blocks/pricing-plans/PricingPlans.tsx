/**
 * Reuses: SegmentedControl (billing toggle), Badge ("Popular", "Native sync"), Button (call to action), lucide icons.
 * New marketing piece, data-driven: plans (price, metrics, integrations, features) come in as props.
 * The recording shows the block scaled down; it is laid out at natural size and shrunk with CSS `zoom` (prop `scale`).
 */
import type { HTMLAttributes, ReactNode } from "react";
import { Check, ChevronUp, Minus } from "lucide-react";
import { Badge } from "@/components/badge";
import { Button } from "@/components/button";
import { SegmentedControl } from "@/components/segmented-control";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export type BillingPeriod = "monthly" | "yearly";

export interface PlanMetric {
  /** Icon before the label. */
  icon: ReactNode;
  /** Metric name. */
  label: string;
  /** Value on the right. */
  value: string;
}

export interface PlanIntegrations {
  /** Section title (uppercase). */
  title: string;
  /** Sync cadence shown top-right, e.g. "Hourly". */
  cadence: string;
  /** Chip under the title. */
  tag: string;
  /** Allowance, e.g. "Choose 2 of 7". */
  allowance: string;
  /** Integration marks, one tile each. */
  icons: { name: string; icon: ReactNode }[];
}

export interface PlanFeature {
  /** Feature name. */
  label: string;
  /** Included (check) or not (dash). */
  included: boolean;
}

export interface PricingPlan {
  /** Unique id. */
  id: string;
  /** Plan name. */
  name: string;
  /** Price per month in each billing period. */
  price: Record<BillingPeriod, number>;
  /** Highlights the card (blue outline, solid button). */
  highlighted?: boolean;
  /** Chip next to the name, e.g. "Popular". */
  badge?: string;
  /** Button label. */
  cta: string;
  /** Usage limits. */
  metrics: PlanMetric[];
  /** Integration allowance. */
  integrations: PlanIntegrations;
  /** Feature checklist. */
  features: PlanFeature[];
}

/** Fixed UI texts of the block (the toggle, price and details texts keep their own props). */
export interface PricingPlansLabels {
  /** Accessible name of the billing toggle. */
  billingPeriod: string;
  /** Screen-reader prefix of an included feature. */
  included: string;
  /** Screen-reader prefix of a feature that is not included. */
  notIncluded: string;
}

const defaultLabels: PricingPlansLabels = {
  billingPeriod: "Billing period",
  included: "Included:",
  notIncluded: "Not included:",
};

export interface PricingPlansProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "onSelect"> {
  /** Heading. */
  title: ReactNode;
  /** Sub-heading. */
  description?: ReactNode;
  /** Plans, left to right. */
  plans: PricingPlan[];
  /** Billing period (controlled). */
  period?: BillingPeriod;
  /** Initial billing period when uncontrolled. Defaults to "yearly". */
  defaultPeriod?: BillingPeriod;
  /** Called when the billing toggle changes. */
  onPeriodChange?: (period: BillingPeriod) => void;
  /** Whether the plan details are expanded (controlled). */
  detailsOpen?: boolean;
  /** Initial state of the details when uncontrolled. Defaults to open. */
  defaultDetailsOpen?: boolean;
  /** Called when the details toggle is pressed. */
  onDetailsOpenChange?: (open: boolean) => void;
  /** Override any fixed UI text. */
  labels?: Partial<PricingPlansLabels>;
  /** ISO 4217 currency code of the prices. */
  currency?: string;
  /** Locale of the prices. */
  locale?: string;
  /** Formats a price. Defaults to `Intl.NumberFormat` with `currency` and `locale`. */
  formatPrice?: (price: number) => string;
  /** Labels of the billing toggle. */
  periodLabels?: Record<BillingPeriod, string>;
  /** Chip on the yearly option, e.g. "−20%". */
  yearlyBadge?: string;
  /** Text under the price per period ("Billed yearly"). */
  billedLabels?: Record<BillingPeriod, string>;
  /** Suffix after the price. */
  priceSuffix?: string;
  /** Label of the details toggle in its two states. */
  detailsLabels?: { hide: string; show: string };
  /** Called with the plan when its button is pressed. */
  onSelect?: (plan: PricingPlan, period: BillingPeriod) => void;
  /** Zoom applied to the whole block (the recording shows it at about 0.6). */
  scale?: number;
}

/** Three-tier pricing grid with a monthly/yearly toggle and collapsible plan details. */
export function PricingPlans({
  title,
  description,
  plans,
  period: periodProp,
  defaultPeriod = "yearly",
  onPeriodChange,
  detailsOpen,
  defaultDetailsOpen = true,
  onDetailsOpenChange,
  labels,
  currency = "USD",
  locale,
  formatPrice,
  periodLabels = { monthly: "Monthly", yearly: "Yearly" },
  yearlyBadge,
  billedLabels = { monthly: "Billed monthly", yearly: "Billed yearly" },
  priceSuffix = "per month",
  detailsLabels = { hide: "Hide details", show: "Show details" },
  onSelect,
  scale = 0.6,
  className,
  style,
  ...rest
}: PricingPlansProps) {
  const text = { ...defaultLabels, ...labels };
  // api-audit-ignore format "en-US" is the fallback locale used when `locale` is not passed (keeps the original "$24" output);
  // grouping stays off in that case because the original never grouped.
  const fmtPrice =
    formatPrice ??
    ((n: number) =>
      new Intl.NumberFormat(locale ?? "en-US", {
        style: "currency",
        currency,
        minimumFractionDigits: 0,
        maximumFractionDigits: 2,
        useGrouping: locale !== undefined,
      }).format(n));
  const [period, setPeriod] = useControllableState<BillingPeriod>({ value: periodProp, defaultValue: defaultPeriod, onChange: onPeriodChange });
  const [open, setOpen] = useControllableState<boolean>({ value: detailsOpen, defaultValue: defaultDetailsOpen, onChange: onDetailsOpenChange });
  return (
    <section {...rest} className={cn("@container flex w-[73.75rem] max-w-full flex-col items-center", className)} style={{ ...style, zoom: scale }}>
      <h2 className="text-[1.875rem] font-medium leading-9 text-fg">{title}</h2>
      {description && <p className="mt-2 text-[0.875rem] leading-5 text-muted">{description}</p>}
      <div className="mt-6" style={{ zoom: 1.3 }}>
        <SegmentedControl
          variant="track"
          aria-label={text.billingPeriod}
          value={period}
          onValueChange={(v) => setPeriod(v as BillingPeriod)}
          options={[
            { value: "monthly", label: periodLabels.monthly },
            { value: "yearly", label: periodLabels.yearly, badge: yearlyBadge, badgeTone: "info" },
          ]}
        />
      </div>
      <div className="mt-7 grid w-full grid-cols-3 items-start gap-3 @max-[50rem]:grid-cols-1">
        {plans.map((p) => (
          <article
            key={p.id}
            aria-label={p.name}
            className={cn(
              "rounded-2xl border bg-surface p-6",
              p.highlighted ? "border-[#3a4a63]" : "border-line",
            )}
          >
            <header className="flex h-6 items-center justify-between">
              <h3 className="text-[0.875rem] font-medium text-fg-soft">{p.name}</h3>
              {p.badge && (
                <Badge variant="info" style={{ zoom: 1.2 }}>
                  {p.badge}
                </Badge>
              )}
            </header>
            <p className="mt-4 flex items-baseline gap-1.5 leading-9">
              <span className="text-[2rem] font-medium tracking-tight text-fg">{fmtPrice(p.price[period])}</span>
              <span className="text-[0.875rem] text-muted">{priceSuffix}</span>
            </p>
            <p className="text-[0.8125rem] leading-5 text-[#909096] light:text-[#68686e]">{billedLabels[period]}</p>
            <Button
              variant={p.highlighted ? "primary" : "secondary"}
              className={cn("mt-4 h-10 w-full text-[0.875rem]", !p.highlighted && "bg-sunken")}
              onClick={() => onSelect?.(p, period)}
            >
              {p.cta}
            </Button>
            <ul className="mt-5 border-t border-line pt-3">
              {p.metrics.map((m) => (
                <li key={m.label} className="flex h-9 items-center gap-2.5 text-[0.9375rem]">
                  <span className="text-[#909096] [&_svg]:size-4 [&_svg]:stroke-[1.5]">{m.icon}</span>
                  <span className="text-muted">{m.label}</span>
                  <span className="ml-auto font-medium text-fg">{m.value}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              aria-expanded={open}
              onClick={() => setOpen((o) => !o)}
              className="mx-auto mt-1 flex h-8 items-center gap-1 rounded-md px-2 text-[0.875rem] text-muted transition-colors hover:text-fg"
            >
              {open ? detailsLabels.hide : detailsLabels.show}
              <ChevronUp className={cn("size-3.5 transition-transform", !open && "rotate-180")} />
            </button>
            {open && (
              <div className="mt-2 border-t border-line pt-4">
                <div className="flex items-center justify-between text-[0.75rem] uppercase tracking-wide text-[#909096] light:text-[#68686e]">
                  <span>{p.integrations.title}</span>
                  <span className="normal-case tracking-normal text-[0.875rem] text-muted">{p.integrations.cadence}</span>
                </div>
                <div className="mt-2 flex items-center justify-between">
                  <Badge variant="info" style={{ zoom: 1.2 }}>
                    {p.integrations.tag}
                  </Badge>
                  <span className="text-[0.875rem] text-muted">{p.integrations.allowance}</span>
                </div>
                <ul className="mt-3 flex gap-1">
                  {p.integrations.icons.map((i) => (
                    <li
                      key={i.name}
                      title={i.name}
                      className="flex size-7 items-center justify-center rounded-md bg-[#262628] text-[1rem]"
                    >
                      <span className="sr-only">{i.name}</span>
                      {i.icon}
                    </li>
                  ))}
                </ul>
                <ul className="mt-4">
                  {p.features.map((f) => (
                    <li
                      key={f.label}
                      className={cn("flex h-[2.0625rem] items-center gap-3 text-[0.9375rem]", f.included ? "text-fg" : "text-[#909096] light:text-[#68686e]")}
                    >
                      {f.included ? <Check className="size-4 stroke-[1.5]" /> : <Minus className="size-4 stroke-[1.5]" />}
                      <span className="sr-only">{f.included ? text.included : text.notIncluded}</span>
                      {f.label}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
