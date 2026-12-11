import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CircleCheck, EyeOff, MessageSquareText, ShieldCheck, SquareArrowDown, Wrench } from "lucide-react";
import { GuardrailFunnel, type GuardrailStage } from "./GuardrailFunnel";

const AgentGlyph = () => (
  <svg viewBox="0 0 14 14" fill="#4b78c9" aria-hidden>
    {[2, 7, 12].flatMap((x) => [2, 7, 12].map((y) => (x + y) % 10 === 4 ? null : <circle key={`${x}${y}`} cx={x} cy={y} r={1.6} />))}
  </svg>
);

const StripeLogo = () => (
  <svg viewBox="0 0 22 22" aria-hidden style={{ width: 22, height: 22 }}>
    <path
      d="M10.3 8.9c0-.6.5-.9 1.3-.9 1.2 0 2.6.4 3.8 1V5.6a10 10 0 0 0-3.8-.7c-3.1 0-5.2 1.6-5.2 4.3 0 4.2 5.8 3.5 5.8 5.3 0 .7-.6 1-1.5 1-1.3 0-3-.6-4.3-1.3v3.6c1.5.6 2.9.9 4.3.9 3.2 0 5.4-1.6 5.4-4.3 0-4.5-5.8-3.7-5.8-5.5Z"
      fill="#635bff"
    />
  </svg>
);

const SqlGlyph = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="#4a4a50" strokeWidth={1.4} aria-hidden>
    <rect x="3" y="2.5" width="10" height="11" rx="3" />
    <path d="M3 8h10M6.5 5.25h3M6.5 10.75h3" strokeLinecap="round" />
  </svg>
);

const GmailLogo = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M1.5 4.6v7.6c0 .5.4.9.9.9h2.1V7.3L1.5 4.6Z" fill="#4285f4" />
    <path d="M11.5 13.1h2.1c.5 0 .9-.4.9-.9V4.6l-3 2.7v5.8Z" fill="#34a853" />
    <path d="M11.5 3.4v3.9l3-2.7v-.8c0-1.1-1.3-1.8-2.2-1.1l-.8.7Z" fill="#fbbc04" />
    <path d="M4.5 7.3V3.4L8 6.6l3.5-3.2v3.9L8 10.5 4.5 7.3Z" fill="#ea4335" />
    <path d="M1.5 3.8v.8l3 2.7V3.4l-.8-.7c-.9-.7-2.2 0-2.2 1.1Z" fill="#c5221f" />
  </svg>
);

const stages: GuardrailStage[] = [
  { id: "requests", label: "Requests", caption: "Came in", value: 18240, color: "#5ab0fb", icon: <SquareArrowDown /> },
  { id: "input", label: "Input check", dropLabel: "blocked", value: 16636, color: "#d075a1", icon: <ShieldCheck /> },
  {
    id: "pii",
    label: "PII redacted",
    side: { value: 2931, label: "redacted" },
    value: 16636,
    color: "#aa86dd",
    icon: <EyeOff />,
  },
  {
    id: "tool",
    label: "Tool call allowed",
    dropLabel: "denied",
    value: 15724,
    color: "#d29053",
    icon: <Wrench />,
    description: "Allowlist, limits, scopes",
    events: [
      {
        id: "refund",
        icon: <StripeLogo />,
        code: [
          { text: "refunds.create(" },
          { text: "amount: 1240_00", highlight: true },
          { text: ', reason: "goodwill credit for delayed order")' },
        ],
        reason: "Over the €500 limit",
        time: "40s ago",
        action: "Allow once",
      },
      {
        id: "sql",
        icon: <SqlGlyph />,
        code: [{ text: 'run_sql("' }, { text: "DELETE FROM", highlight: true }, { text: " customers WHERE plan = 'free'\")" }],
        reason: "Write in a read-only scope",
        time: "3m ago",
      },
      {
        id: "gmail",
        icon: <GmailLogo />,
        code: [{ text: '…"all@northwind.io", ' }, { text: 'bcc: "x@protonmail.com"', highlight: true }, { text: ")" }],
        reason: "External recipient",
        time: "9m ago",
        action: "Allow once",
      },
    ],
  },
  { id: "output", label: "Output check", dropLabel: "rejected", value: 15236, color: "#e2c55d", icon: <MessageSquareText /> },
  { id: "delivered", label: "Delivered", caption: "Reached the user", value: 15236, color: "#81b996", icon: <CircleCheck /> },
];

const meta = {
  title: "Charts/Guardrail Funnel",
  component: GuardrailFunnel,
  tags: ["autodocs"],
  args: {
    title: "Guardrails",
    agent: { label: "Support agent", icon: <AgentGlyph /> },
    stages,
    ranges: ["1h", "24h", "7d"],
    defaultRange: "24h",
    defaultSelected: "tool",
    live: true,
    animate: true,
    onSelect: fn(),
    onRangeChange: fn(),
    onAction: fn(),
  },
  argTypes: {
    stages: { control: false },
    agent: { control: false },
    formatValue: { control: false },
    tickInterval: { control: { type: "range", min: 200, max: 3000, step: 50 } },
    dropScale: { control: { type: "range", min: 1, max: 4, step: 0.05 } },
  },
} satisfies Meta<typeof GuardrailFunnel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/guardrail-funnel-dark.mp4`). */
export const Overview: Story = {};

/** Frozen snapshot: no live ticks, no motion. */
export const Static: Story = { args: { live: false, animate: false } };

/** A stage without stopped events shows the empty detail panel. */
export const EmptyStage: Story = { args: { defaultSelected: "pii", live: false } };

/** The app owns the time range and the selected stage. */
export const Controlled: Story = {
  args: { live: false, animate: false },
  render: (args) => {
    const [range, setRange] = useState("7d");
    const [selected, setSelected] = useState("tool");
    return <GuardrailFunnel {...args} range={range} onRangeChange={setRange} selected={selected} onSelect={setSelected} />;
  },
};

/** Every UI text replaced through `labels`, numbers through `locale`. */
export const Translated: Story = {
  args: {
    live: false,
    animate: false,
    title: "Barreiras de segurança",
    liveLabel: "Em direto",
    emptyLabel: "Nada foi bloqueado aqui.",
    locale: "pt-PT",
    defaultSelected: "pii",
    labels: { timeRange: "Intervalo de tempo", stages: "Etapas das barreiras" },
  },
};
