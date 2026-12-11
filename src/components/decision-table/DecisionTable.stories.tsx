import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { DecisionTable, type DecisionCase, type DecisionRule } from "./DecisionTable";

const Dots = () => (
  <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden>
    {[1, 5, 9].flatMap((y) => [1, 5, 9].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="2.2" height="2.2" rx=".4" />))}
  </svg>
);
const Slack = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect x="6.2" y="2" width="2" height="5" rx="1" fill="#36c5f0" />
    <rect x="2" y="7.8" width="5" height="2" rx="1" fill="#2eb67d" />
    <rect x="7.8" y="9" width="2" height="5" rx="1" fill="#ecb22e" />
    <rect x="9" y="6.2" width="5" height="2" rx="1" fill="#e01e5a" />
  </svg>
);
const Stripe = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path
      d="M10.6 5.6c-.6-.5-1.5-.8-2.4-.8-1.1 0-1.9.5-1.9 1.4 0 1.9 4.4.9 4.4 3.1 0 1-1 1.6-2.4 1.6-1.1 0-2.2-.4-2.9-1.1"
      stroke="#635bff"
      strokeWidth="2"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);
const Gmail = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M3 12V5l5 3.8L13 5v7" stroke="#ea4335" strokeWidth="1.8" fill="none" strokeLinejoin="round" />
    <path d="M3 12V5" stroke="#4285f4" strokeWidth="1.8" />
    <path d="M13 12V5" stroke="#34a853" strokeWidth="1.8" />
  </svg>
);
const Linear = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <circle cx="8" cy="8" r="5.5" fill="#5e6ad2" />
    <path d="M3.5 9.5l3 3M3 7l6 6M4.2 4.6l7.2 7.2" stroke="#fff" strokeWidth=".8" />
  </svg>
);
const Intercom = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect width="16" height="16" rx="3.5" fill="#2f8ef5" />
    <path d="M4.5 5.5v4M6.8 4.8v5.4M9.2 4.8v5.4M11.5 5.5v4" stroke="#fff" strokeWidth="1" strokeLinecap="round" />
  </svg>
);

const rules: DecisionRule[] = [
  { when: { amount: { op: ">", value: 500 } }, decision: { label: "Review", tone: "warning" }, next: { label: "#refunds", icon: <Slack /> } },
  {
    when: { amount: { op: "<=", value: 50 }, days: { op: "<=", value: 30 } },
    decision: { label: "Approve", tone: "success" },
    next: { label: "Refund", icon: <Stripe /> },
  },
  {
    when: { amount: { op: "between", value: [50, 500] }, tier: { op: "in", value: ["Gold", "Platinum"] }, days: { op: "<=", value: 60 } },
    decision: { label: "Approve", tone: "success" },
    next: { label: "Refund", icon: <Stripe /> },
  },
  {
    when: { reason: { op: "in", value: ["Damaged", "Lost"] }, days: { op: "<=", value: 30 } },
    decision: { label: "Approve", tone: "success" },
    next: { label: "Refund", icon: <Stripe /> },
  },
  {
    when: { reason: { op: "in", value: ["Changed mind"] }, days: { op: ">", value: 14 } },
    decision: { label: "Reject", tone: "danger" },
    next: { label: "Reply", icon: <Gmail /> },
  },
  { when: { days: { op: ">", value: 60 } }, decision: { label: "Reject", tone: "danger" }, next: { label: "Reply", icon: <Gmail /> } },
  { when: {}, decision: { label: "Review", tone: "warning" }, next: { label: "Ticket", icon: <Linear /> } },
];

const mk = (
  id: string,
  name: string,
  source: DecisionCase["source"],
  reference: string,
  amount: number,
  tier: string,
  reason: string,
  days: number,
): DecisionCase => ({
  id,
  name,
  source,
  reference,
  inputs: {
    amount: { value: amount, display: `$${amount}` },
    tier: { value: tier, display: tier },
    reason: { value: reason, display: reason },
    days: { value: days, display: `${days} days` },
  },
});

const cases: DecisionCase[] = [
  mk("lena", "Lena Hoffmann", { label: "Intercom", icon: <Intercom /> }, "Order #4821", 240, "Gold", "Damaged", 12),
  mk("noah", "Noah Bennett", { label: "Gmail", icon: <Gmail /> }, "Order #4790", 820, "Silver", "Lost", 5),
  mk("ravi", "Ravi Patel", { label: "Intercom", icon: <Intercom /> }, "Order #4764", 35, "Silver", "Changed mind", 21),
  mk("omar", "Omar Haddad", { label: "Gmail", icon: <Gmail /> }, "Order #4702", 130, "Silver", "Changed mind", 75),
];

const meta = {
  title: "Data/Decision Table",
  component: DecisionTable,
  tags: ["autodocs"],
  args: {
    title: "Refund approval",
    version: "v3",
    icon: <Dots />,
    hitPolicy: "First",
    columns: [
      { key: "amount", label: "Amount", type: "number" },
      { key: "tier", label: "Tier", type: "string" },
      { key: "reason", label: "Reason", type: "string" },
      { key: "days", label: "Days", type: "number" },
    ],
    rules,
    cases,
    animate: true,
    autoCycle: true,
    onCaseChange: fn(),
    onResult: fn(),
  },
  argTypes: { rules: { control: false }, cases: { control: false }, icon: { control: false } },
  decorators: [
    (Story) => (
      <div className="flex min-h-[542px] max-w-full items-center">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DecisionTable>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/decision-table-dark.mp4`). */
export const Overview: Story = {};

/** Final result without the evaluation animation. */
export const Matched: Story = { args: { animate: false, autoCycle: false } };

/** A case that hits the first rule. */
export const FirstRuleHit: Story = { args: { animate: false, autoCycle: false, defaultCaseId: "noah" } };

/** The app owns the selected case (auto-cycling is off while controlled). */
export const Controlled: Story = {
  args: { animate: false },
  render: (args) => {
    const [caseId, setCaseId] = useState("noah");
    return <DecisionTable {...args} caseId={caseId} onCaseChange={setCaseId} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    animate: false,
    autoCycle: false,
    title: "Aprovação de reembolsos",
    hitPolicy: undefined,
    labels: {
      first: "Primeira",
      rules: (n) => `${n} regras`,
      hitPolicy: (p) => `Política de correspondência: ${p}`,
      rulesTable: (title) => `Regras de ${title}`,
      decision: "Decisão",
      nextStep: "Passo seguinte",
      passes: "cumpre",
      fails: "falha",
      rule: (n) => `Regra ${n}`,
      checking: (n, total) => `A verificar a regra ${n} de ${total}…`,
      noRuleMatched: "Nenhuma regra correspondeu",
      recent: "Recentes",
    },
  },
};
