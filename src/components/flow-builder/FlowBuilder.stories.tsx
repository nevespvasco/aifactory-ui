import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Clock, Database, GitPullRequestArrow, Hash, Mail, MailCheck, NotepadText } from "lucide-react";
import { FlowBuilder, type FlowStep } from "./FlowBuilder";

/** Claude-style dot mark for agent steps. */
const AgentDots = () => (
  <span aria-hidden className="relative block size-6">
    {[
      [6, 6],
      [11, 6],
      [15, 6],
      [11, 11],
      [6, 15],
      [15, 15],
    ].map(([x, y]) => (
      <i key={`${x}-${y}`} className="absolute size-[3px] rounded-[1px] bg-[#4d8dff]/85" style={{ left: x, top: y }} />
    ))}
  </span>
);

const steps: FlowStep[] = [
  {
    id: "signup",
    title: "New signup",
    subtitle: "Signup form",
    description: "Someone signs up on the website",
    kind: "Trigger",
    icon: <NotepadText />,
    iconTone: "solid",
    duration: 700,
  },
  {
    id: "research",
    title: "Research the company",
    subtitle: "Claude · web search",
    description: "Reads their site, finds size and industry",
    kind: "Agent",
    icon: <AgentDots />,
    duration: 1700,
  },
  {
    id: "size",
    title: "Company size",
    subtitle: "employees > 200",
    description: "Goes on as Enterprise or Self-serve",
    kind: "If / else",
    icon: <GitPullRequestArrow />,
    duration: 700,
    branches: [
      {
        id: "enterprise",
        label: "Enterprise",
        steps: [
          {
            id: "tell-sales",
            title: "Tell sales",
            subtitle: "Slack · #new-accounts",
            description: "Posts the company brief for sales",
            kind: "Message",
            icon: <Hash />,
            duration: 600,
          },
          {
            id: "deal",
            title: "Create deal",
            subtitle: "CRM · Inbound pipeline",
            description: "Adds a deal with the research attached",
            kind: "Action",
            icon: <Database />,
            duration: 600,
          },
        ],
      },
      {
        id: "self-serve",
        label: "Self-serve",
        taken: true,
        steps: [
          {
            id: "welcome",
            title: "Send welcome email",
            subtitle: "Gmail · from Flo",
            description: "A personal welcome, written from the research",
            kind: "Email",
            icon: <Mail />,
            duration: 600,
          },
          {
            id: "wait",
            title: "Wait",
            subtitle: "2 days",
            description: "Gives them time to look around",
            kind: "Delay",
            icon: <Clock />,
            iconTone: "dark",
            duration: 900,
          },
          {
            id: "check-in",
            title: "Check in",
            subtitle: "Gmail · from Flo",
            description: "Asks how their first days went",
            kind: "Email",
            icon: <MailCheck />,
            duration: 700,
          },
        ],
      },
    ],
  },
];

const meta = {
  title: "Agents/Flow Builder",
  component: FlowBuilder,
  tags: ["autodocs"],
  args: {
    title: "Onboard new signups",
    steps,
    hint: "Add steps with the + on each line",
    autoRun: false,
    autoRunDelay: 1200,
    onRun: fn(),
    onStop: fn(),
    onComplete: fn(),
    onStepClick: fn(),
    onAddStep: fn(),
  },
  argTypes: {
    steps: { control: false },
    labels: { control: false },
    autoRunDelay: { control: { type: "number", step: 100 } },
    stepGap: { control: { type: "number", step: 20 } },
    canvasHeight: { control: { type: "number", step: 10 } },
  },
} satisfies Meta<typeof FlowBuilder>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/flow-builder-dark.mp4`): a test run starts by itself. */
export const Overview: Story = { args: { autoRun: true, autoRunDelay: 1580 } };

/** Editing state: `+` on every line, step types as badges. */
export const Editing: Story = {};

/** A straight flow without branches. */
export const Linear: Story = {
  args: {
    title: "Weekly digest",
    autoRun: true,
    autoRunDelay: 600,
    steps: [
      steps[0],
      steps[1],
      { ...steps[2].branches![1].steps[0], id: "digest", title: "Send digest", description: "Sums up what changed this week" },
    ],
  },
};
