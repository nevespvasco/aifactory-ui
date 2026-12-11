import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { SettingsSubscription, type SubscriptionCycle } from "./SettingsSubscription";

const meta = {
  title: "Screens/Settings Subscription",
  component: SettingsSubscription,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    userName: "Alex Morgan",
    title: "Billing",
    description: "See your plan, what you pay and what you've used.",
    docs: "Open docs",
    plan: { name: "Pro plan", detail: "$49 per member / month, billed monthly", action: "Explore plans" },
    bill: { label: "Upcoming bill", renews: "Renews on Dec 6, 2026", details: "Show details", amount: "$294" },
    quotas: [
      { id: "seats", label: "Seats", used: "6", total: "10", percent: 60, add: true },
      { id: "credits", label: "Credits", used: "34,000", total: "50,000", percent: 68, info: true },
      { id: "storage", label: "Storage", used: "42.6 GB", total: "100 GB", percent: 43 },
      { id: "runs", label: "Agent runs", used: "2,310", total: "2,500", percent: 92, hot: true },
    ],
    plansTitle: "Plans & add-ons",
    plansDescription: "Change your plan any time – we prorate the difference.",
    cycles: { monthly: "Monthly", yearly: "Yearly", yearlyBadge: "−20%" },
    planLabel: "Plan",
    planName: "Chat, agents, meetings & apps",
    members: { count: "6 members", action: "Manage members" },
    current: { name: "Pro", badge: "Current plan", price: "$49", unit: "per member / month" },
    plans: [
      {
        id: "team",
        name: "Team",
        tagline: "Chat and agents for your whole team",
        price: "$69",
        priceNote: "per member / month · models included",
        features: [
          { text: "Chat with the leading models in one place" },
          { text: "Your own agents, skills and integrations" },
          { lead: "Workflows", text: "2,500 runs per month" },
          { text: "SSO, SCIM and SAML" },
          { lead: "Meetings", text: "10 recordings per member a month", muted: true },
          { lead: "Apps", text: "share each app with up to 5 people", muted: true },
        ],
      },
      {
        id: "business",
        name: "Business",
        tagline: "Unlimited meetings and app sharing, for the whole company",
        price: "$89",
        priceNote: "per member / month · models included",
        intro: "Everything in Team, plus:",
        highlight: true,
        features: [
          { lead: "Unlimited meetings", text: "record, transcribe and sum up every one" },
          { lead: "Unlimited app sharing", text: "with anyone, any group or the whole workspace" },
          // Clipped at the bottom of the recording: only the top half of "4x the workflow runs: 10,000 per month" is visible; anything after it is unknown.
          { lead: "4x the workflow runs", text: "10,000 per month…" },
        ],
      },
    ],
    onExplore: fn(),
    onManageMembers: fn(),
    onCycleChange: fn(),
    onDocs: fn(),
    onBillDetails: fn(),
  },
  argTypes: { quotas: { control: false }, plans: { control: false } },
} satisfies Meta<typeof SettingsSubscription>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/settings-subscription-dark.mp4`). */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { profile: "Perfil", preferences: "Preferências", notifications: "Notificações", privacy: "Privacidade", general: "Geral", members: "Membros", models: "Modelos", security: "Segurança", billing: "Faturação" },
      sectionLabels: { personal: "Pessoal", workspace: "Espaço de trabalho" },
    },
    onBack: fn(),
  },
};

/** Portuguese label for the fixed text of the page. */
export const Translated: Story = {
  args: { labels: { billingCycle: "Ciclo de faturação" } },
};

/** The app owns the billing cycle. */
export const Controlled: Story = {
  render: (args) => {
    const [cycle, setCycle] = useState<SubscriptionCycle>("yearly");
    return <SettingsSubscription {...args} cycle={cycle} onCycleChange={setCycle} />;
  },
};
