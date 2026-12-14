import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { DecisionTable, type DecisionCase, type DecisionRule } from "./DecisionTable";

/** Flat illustrated portraits stand in for the photos used in the reference. */
const portrait = (bg: string, skin: string, hair: string, shirt: string, long = false) =>
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${bg}"/>` +
      (long ? `<ellipse cx="32" cy="30" rx="16" ry="19" fill="${hair}"/>` : "") +
      `<path d="M8 64c2-14 12-19 24-19s22 5 24 19z" fill="${shirt}"/>` +
      `<rect x="27" y="36" width="10" height="11" rx="4" fill="${skin}"/><ellipse cx="32" cy="29" rx="10.5" ry="12.5" fill="${skin}"/>` +
      `<path d="M21 26c1-9 7-12 12-12s10 3 10 11c-5 0-11-2-14-6-2 4-5 6-8 7z" fill="${hair}"/></svg>`,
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
    <path d="M2.5 4.6 8 8.7l5.5-4.1" stroke="#ea4335" strokeWidth="1.6" fill="none" strokeLinejoin="round" />
    <path d="M2.5 12.5V4.6" stroke="#4285f4" strokeWidth="1.8" />
    <path d="M13.5 12.5V4.6" stroke="#34a853" strokeWidth="1.8" />
    <path d="M2.5 4.6 4.6 6.2" stroke="#c5221f" strokeWidth="1.6" />
    <path d="M13.5 4.6l-2.1 1.6" stroke="#fbbc04" strokeWidth="1.6" />
  </svg>
);
const Linear = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path
      fill="#5e6ad2"
      d="M2.6 9.4l4 4a5.6 5.6 0 0 1-4-4zm-.2-1.8 6 6c.5 0 1-.1 1.4-.3L2.7 6.2c-.2.4-.3.9-.3 1.4zm.8-2.4 7.6 7.6c.4-.2.7-.5 1-.8L4 4.2c-.3.3-.6.6-.8 1zM5 3.3l7.7 7.7A5.6 5.6 0 0 0 5 3.3z"
    />
  </svg>
);
const Intercom = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path
      fill="#1f8ded"
      fillRule="evenodd"
      d="M3.5 1.5h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2zM4.4 5v4.6h1V5zm2.2-1v6.2h1V4zm2.2 0v6.2h1V4zm2.2 1v4.6h1V5zM4 11.2c2.6 1.7 5.4 1.7 8 0l-.5-.8c-2.3 1.5-4.7 1.5-7 0z"
    />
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
  {
    ...mk("lena", "Lena Hoffmann", { label: "Intercom", icon: <Intercom /> }, "Order #4821", 240, "Gold", "Damaged", 12),
    avatarSrc: portrait("#c9d3da", "#efc4a8", "#9a4a2c", "#e9e6df", true),
  },
  {
    ...mk("noah", "Noah Bennett", { label: "Gmail", icon: <Gmail /> }, "Order #4790", 820, "Silver", "Lost", 5),
    avatarSrc: portrait("#8d8f94", "#7a4f36", "#1f1a17", "#3c3f46"),
  },
  {
    ...mk("sofia", "Sofia Marín", { label: "Intercom", icon: <Intercom /> }, "Order #4655", 120, "Basic", "Changed mind", 20),
    avatarSrc: portrait("#6f86b8", "#d9a98a", "#2b211c", "#2f3b57"),
  },
  {
    ...mk("theo", "Theo Laurent", { label: "Slack", icon: <Slack /> }, "Order #4702", 300, "Silver", "Wrong size", 9),
    avatarSrc: portrait("#7d7f84", "#d6b39b", "#5b5652", "#2a2b2e"),
  },
];

const meta = {
  title: "Data/Decision Table",
  component: DecisionTable,
  tags: ["autodocs"],
  args: {
    title: "Refund approval",
    version: "v3",
    hitPolicy: "First",
    columns: [
      { key: "amount", label: "Amount", type: "number", width: 106 },
      { key: "tier", label: "Tier", type: "string", width: 148 },
      { key: "reason", label: "Reason", type: "string", width: 143 },
      { key: "days", label: "Days", type: "number", width: 80 },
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
      hitPolicy: (p) => `Política de correspondência ${p}`,
      region: (title) => `Tabela de decisão: ${title}`,
      rulesTable: (title) => `Regras de ${title}`,
      ruleRow: (n, state) => (state === "matched" ? `Regra ${n}, corresponde` : state === "failed" ? `Regra ${n}, não corresponde` : `Regra ${n}`),
      decision: "Decisão",
      nextStep: "Passo seguinte",
      passes: "cumpre",
      fails: "falha",
      rule: (n) => `Regra ${n}`,
      checking: (n, total) => `A verificar a regra ${n} de ${total}…`,
      checkingStatus: (n, total) => `A verificar a regra ${n} de ${total}`,
      ruleMatched: (n) => `Regra ${n} corresponde`,
      noRuleMatched: "Nenhuma regra correspondeu",
      recent: "Recentes",
      checkAgain: (name) => `Verificar ${name} de novo`,
    },
  },
};
