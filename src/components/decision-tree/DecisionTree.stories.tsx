import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Share2 } from "lucide-react";
import { DecisionTree, type Decision } from "./DecisionTree";

const Burst = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <g stroke="#d97757" strokeWidth="1.5" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <path key={a} d="M8 2v12" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </svg>
);
const Triangle = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M8 2.5 14.5 13.5h-13z" fill="currentColor" />
  </svg>
);
const Octo = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path
      fill="currentColor"
      d="M8 1.3a6.7 6.7 0 0 0-2.1 13c.3.1.5-.1.5-.3v-1.2c-1.9.4-2.3-.8-2.3-.8-.3-.8-.7-1-.7-1-.6-.4 0-.4 0-.4.7 0 1 .7 1 .7.6 1 1.600 .7 2 .5 0-.4.2-.7.4-.9-1.500-.2-3-.7-3-3.300 0-.7.3-1.300.7-1.800-.1-.2-.3-.9.1-1.800 0 0 .600-.2 1.800.7a6.400 6.400 0 0 1 3.400 0c1.300-.9 1.800-.7 1.800-.7.4.9.2 1.600.1 1.800.4.5.7 1.100.7 1.800 0 2.600-1.600 3.100-3 3.300.2.2.4.6.4 1.200v1.800c0 .2.100.4.5.3A6.700 6.700 0 0 0 8 1.300Z"
    />
  </svg>
);
const Flag = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M1.500 11.500 5 5l2 3.500L9 6l2.500 3 3 2.500z" fill="currentColor" />
  </svg>
);
const Sentry = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M8 3 2.500 12.500h3M8 3l5.500 9.500h-3.500M5.500 12.500a4 4 0 0 0-1.500-3M10 12.500a8 8 0 0 0-3.500-6.500" stroke="currentColor" strokeWidth="1.200" fill="none" />
  </svg>
);
const Status = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M2.500 6.500a8 8 0 0 1 11 0L11 9a4.500 4.500 0 0 0-6 0z" fill="#1f6feb" />
    <circle cx="8" cy="11" r="2" fill="#1f6feb" />
  </svg>
);
const Slack = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect x="6.200" y="2" width="2" height="5" rx="1" fill="#36c5f0" />
    <rect x="2" y="7.800" width="5" height="2" rx="1" fill="#2eb67d" />
    <rect x="7.800" y="9" width="2" height="5" rx="1" fill="#ecb22e" />
    <rect x="9" y="6.200" width="5" height="2" rx="1" fill="#e01e5a" />
  </svg>
);

const incident: Decision = {
  id: "incident",
  risk: "High risk",
  agent: { name: "Incident agent", model: "Opus 5.5", icon: <Burst /> },
  question: "Checkout errors jumped to 18% after deploy #482 – what should I do?",
  detail: "2,140 errors in 12 minutes · about $3.2k in orders an hour at risk.",
  otherPlaceholder: "Other…",
  branches: [
    {
      id: "rollback",
      title: "Roll back to #481",
      icon: <Triangle />,
      agentPick: true,
      followUp: {
        question: "Tell customers about it?",
        options: [
          {
            id: "status",
            title: "Post on the status page",
            icon: <Status />,
            description: "Public · updates every 15 min",
            tools: [<Status key="a" />, <Slack key="b" />],
            agentPick: true,
          },
          { id: "team", title: "Only tell the team", icon: <Slack />, description: "#incidents only · nothing public", tools: [<Slack key="a" />] },
        ],
      },
    },
    {
      id: "hotfix",
      title: "Ship a hotfix",
      icon: <Octo />,
      followUp: {
        question: "Wait for the test run?",
        options: [
          {
            id: "now",
            title: "Ship right away",
            description: "Skips 1,284 tests",
            descriptionTone: "warning",
            descriptionNote: "the agent is unsure",
            tools: [<Octo key="a" />, <Triangle key="b" />],
          },
          { id: "after", title: "After the tests", description: "14 min · errors keep coming", tools: [<Octo key="a" />] },
        ],
      },
    },
    {
      id: "flag",
      title: "Turn the flag off",
      icon: <Flag />,
      outcome: { lines: ["New checkout off for 30%", "The old one takes over"], tools: [<Flag key="a" />, <Sentry key="b" />] },
    },
  ],
};

const decisions: Decision[] = [
  incident,
  {
    id: "invoice",
    agent: { name: "Billing agent", model: "Sonnet 5", icon: <Burst /> },
    question: "Invoice #2291 failed twice – retry or contact the customer?",
    detail: "Card declined with insufficient funds on both attempts.",
    branches: [
      { id: "retry", title: "Retry in 3 days", agentPick: true, outcome: { lines: ["Next attempt on Friday", "Customer is not notified"] } },
      { id: "email", title: "Email the customer", outcome: { lines: ["Sends the dunning template"] } },
    ],
  },
  {
    id: "access",
    risk: "Low risk",
    agent: { name: "IT agent", model: "Haiku 5", icon: <Burst /> },
    question: "Grant Maya read access to the analytics warehouse?",
    branches: [
      { id: "grant", title: "Grant for 30 days", agentPick: true },
      { id: "deny", title: "Deny" },
    ],
  },
];

const meta = {
  title: "Agents/Decision Tree",
  component: DecisionTree,
  tags: ["autodocs"],
  args: {
    title: "Decisions",
    icon: <Share2 className="-scale-x-100" />,
    decisions,
    onIndexChange: fn(),
    onBranchIdChange: fn(),
    onPickBranch: fn(),
    onResolve: fn(),
  },
  argTypes: { decisions: { control: false }, icon: { control: false } },
} satisfies Meta<typeof DecisionTree>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/decision-tree-dark.mp4`): hover a branch, click it, then pick the follow-up. */
export const Overview: Story = {};

/** A branch has been picked; its follow-up options are numbered. */
export const BranchPicked: Story = { args: { defaultBranchId: "rollback" } };

/** A decision whose branches have no follow-ups. */
export const SimpleBranches: Story = { args: { defaultIndex: 2 } };

/** The app owns the visible decision and the open branch. */
export const Controlled: Story = {
  render: (args) => {
    const [index, setIndex] = useState(0);
    const [branchId, setBranchId] = useState<string | null>("rollback");
    return (
      <div className="flex flex-col gap-3">
        <button type="button" className="w-fit rounded-md bg-raised px-3 py-1 text-[0.8125rem] text-fg" onClick={() => { setIndex(1); setBranchId(null); }}>
          Jump to the invoice
        </button>
        <DecisionTree {...args} index={index} onIndexChange={setIndex} branchId={branchId} onBranchIdChange={setBranchId} />
      </div>
    );
  },
};

/** Every UI text replaced. */
export const Translated: Story = {
  args: {
    title: "Decisões",
    labels: {
      waiting: (n) => <>{n} à sua espera</>,
      position: (p, n) => (
        <>
          {p} de {n}
        </>
      ),
      decision: "Decisão",
      decisionN: (n) => `Decisão ${n}`,
      agentPick: "Sugestão do agente",
      then: "Depois",
      pickBranch: "Escolha um ramo",
      next: "seguinte",
    },
  },
};
