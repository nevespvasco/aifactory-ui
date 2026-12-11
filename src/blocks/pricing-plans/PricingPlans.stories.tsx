import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Eye, FolderClosed, Users } from "lucide-react";
import {
  CalendarIcon, GmailIcon, HubSpotIcon, NotionIcon, SlackIcon, StripeIcon,
} from "@/components/autonomy-dial/brandIcons";
import { PricingPlans, type BillingPeriod, type PricingPlan } from "./PricingPlans";

const Bars = () => (
  <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden>
    <path d="M3 13V9M7 13V5M11 13V7" stroke="#f59e0b" strokeWidth="2.2" strokeLinecap="round" fill="none" />
  </svg>
);
const icons = [
  { name: "Analytics", icon: <Bars /> },
  { name: "Stripe", icon: <StripeIcon /> },
  { name: "Gmail", icon: <GmailIcon /> },
  { name: "Slack", icon: <SlackIcon /> },
  { name: "Calendar", icon: <CalendarIcon /> },
  { name: "HubSpot", icon: <HubSpotIcon /> },
  { name: "Notion", icon: <NotionIcon /> },
];
const metrics = (v: [string, string, string]) => [
  { icon: <Eye />, label: "Monthly visitors", value: v[0] },
  { icon: <Users />, label: "Seats", value: v[1] },
  { icon: <FolderClosed />, label: "Workspaces", value: v[2] },
];
const names = ["Unlimited dashboards", "Custom domains", "API access", "Scheduled reports", "SSO", "Dedicated onboarding"];
const features = (on: boolean[], support: string, supportOn = true) => [
  ...names.map((label, i) => ({ label, included: on[i]! })),
  { label: support, included: supportOn },
];

// placeholder: unreadable in recording - monthly prices are never shown (only "Billed yearly" $24/$79/$199), so monthly mirrors yearly.
const plans: PricingPlan[] = [
  {
    id: "starter", name: "Starter", price: { monthly: 24, yearly: 24 }, cta: "Start free trial",
    metrics: metrics(["10k", "2", "1"]),
    integrations: { title: "Integrations", cadence: "Hourly", tag: "Native sync", allowance: "Choose 2 of 7", icons },
    features: features([true, false, false, true, false, false], "Email support"),
  },
  {
    id: "growth", name: "Growth", price: { monthly: 79, yearly: 79 }, cta: "Start free trial", highlighted: true, badge: "Popular",
    metrics: metrics(["100k", "10", "3"]),
    integrations: { title: "Integrations", cadence: "Every 15 min", tag: "Native sync", allowance: "Choose 4 of 7", icons },
    features: features([true, true, true, true, false, false], "Chat + Email support"),
  },
  {
    id: "scale", name: "Scale", price: { monthly: 199, yearly: 199 }, cta: "Start free trial",
    metrics: metrics(["1M", "Unlimited", "10"]),
    integrations: { title: "Integrations", cadence: "Real-time", tag: "Native sync", allowance: "Choose 7 of 7", icons },
    features: features([true, true, true, true, false, true], "Priority support + Slack channel"),
  },
];

const meta = {
  title: "Blocks/Pricing Plans",
  component: PricingPlans,
  tags: ["autodocs"],
  args: {
    title: "Choose your plan",
    description: "Find the right plan for your team. Start with a 14-day free trial.",
    plans,
    yearlyBadge: "−20%",
    onSelect: fn(),
    onPeriodChange: fn(),
    onDetailsOpenChange: fn(),
  },
  argTypes: { plans: { control: false }, defaultPeriod: { control: "inline-radio", options: ["monthly", "yearly"] } },
} satisfies Meta<typeof PricingPlans>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/pricing-plans-dark.mp4`). Only the yearly prices are shown; monthly mirrors yearly as a placeholder. */
export const Overview: Story = {};

/** Monthly billing selected. */
export const Monthly: Story = { args: { defaultPeriod: "monthly" } };

/** Natural size, no zoom. */
export const FullScale: Story = { args: { scale: 1 }, parameters: { layout: "fullscreen" } };

/** Billing period and details are owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [period, setPeriod] = useState<BillingPeriod>("monthly");
    const [open, setOpen] = useState(false);
    return (
      <PricingPlans
        {...args}
        period={period}
        onPeriodChange={(p) => { setPeriod(p); args.onPeriodChange?.(p); }}
        detailsOpen={open}
        onDetailsOpenChange={(o) => { setOpen(o); args.onDetailsOpenChange?.(o); }}
      />
    );
  },
};

/** Portuguese texts and euro prices. */
export const Translated: Story = {
  args: {
    title: "Escolhe o teu plano",
    description: "Encontra o plano certo para a tua equipa.",
    locale: "pt-PT",
    currency: "EUR",
    periodLabels: { monthly: "Mensal", yearly: "Anual" },
    billedLabels: { monthly: "Faturado mensalmente", yearly: "Faturado anualmente" },
    priceSuffix: "por mês",
    detailsLabels: { hide: "Ocultar detalhes", show: "Mostrar detalhes" },
    labels: { billingPeriod: "Período de faturação", included: "Incluído:", notIncluded: "Não incluído:" },
  },
};
