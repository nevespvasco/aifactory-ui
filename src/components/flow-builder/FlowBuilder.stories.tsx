import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Clock, Database, GitFork, Globe, Hash, Mail, MailCheck } from "lucide-react";
import { cn } from "@/lib/cn";
import { FlowBuilder, type FlowStep, type FlowStepType } from "./FlowBuilder";

/** Claude-style dot mark for agent steps; fills in and pulses while its step runs. */
const AgentDots = () => (
  <span aria-hidden className="relative block size-6">
    {[
      [6, 6, true],
      [10.5, 6, true],
      [15, 6, true],
      [6, 10.5, false],
      [10.5, 10.5, true],
      [15, 10.5, false],
      [6, 15, true],
      [10.5, 15, false],
      [15, 15, true],
    ].map(([x, y, idle], i) => (
      <i
        key={`${x}-${y}`}
        className={cn(
          "absolute size-[3px] rounded-[1px] bg-[#4d8dff]/85 light:bg-[#3883e8] group-data-[status=running]/step:block group-data-[status=running]/step:animate-[ui-flbc-pixel_1.2s_ease-in-out_infinite]",
          !idle && "hidden",
        )}
        style={{ left: x as number, top: y as number, animationDelay: `${i * 0.11}s` }}
      />
    ))}
  </span>
);

/** Form mark for the trigger step. */
const FormIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 2v3M16 2v3" />
    <rect x="4" y="4" width="16" height="18" rx="3" />
    <path d="M8 11h8M8 15h5" />
  </svg>
);

/** Branch mark for if / else steps. */
const SplitIcon = () => (
  <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="6" cy="5" r="2" />
    <circle cx="18" cy="5" r="2" />
    <circle cx="6" cy="19" r="2" />
    <path d="M6 7v10" />
    <path d="M8 19h6a4 4 0 0 0 4-4v-5m-3 3 3-3 3 3" />
  </svg>
);

const steps: FlowStep[] = [
  {
    id: "signup",
    title: "New signup",
    subtitle: "Signup form",
    description: "Someone signs up on the website",
    kind: "Trigger",
    icon: <FormIcon />,
    iconTone: "solid",
    duration: 650,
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
    icon: <SplitIcon />,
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
            kind: "Action",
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
            kind: "Action",
            icon: <Mail />,
            duration: 600,
          },
          {
            id: "wait",
            title: "Wait",
            subtitle: "2 days",
            description: "Gives them time to look around",
            kind: "Wait",
            icon: <Clock />,
            iconTone: "dark",
            duration: 900,
          },
          {
            id: "tips",
            title: "Send tips email",
            subtitle: "Gmail · 3 quick wins",
            description: "Three things worth trying first",
            kind: "Action",
            icon: <MailCheck />,
            duration: 700,
          },
        ],
      },
    ],
  },
];

const stepTypes: FlowStepType[] = [
  { id: "agent", title: "Ask an agent", subtitle: "Reads, sorts, writes", icon: <AgentDots /> },
  { id: "email", title: "Send email", subtitle: "Gmail", icon: <Mail /> },
  { id: "message", title: "Post message", subtitle: "Slack", icon: <Hash /> },
  { id: "record", title: "Update record", subtitle: "Database", icon: <Database /> },
  { id: "http", title: "HTTP request", subtitle: "Any API", icon: <Globe /> },
  { id: "branch", title: "If / else", subtitle: "Split into two paths", icon: <GitFork /> },
  { id: "wait", title: "Wait", subtitle: "1 hour", icon: <Clock /> },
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
    stepTypes,
    animateIn: true,
    onAddStep: fn(),
    onPickStep: fn(),
    onRemoveStep: fn(),
    onMoveStep: fn(),
    onSelectedChange: fn(),
  },
  argTypes: {
    steps: { control: false },
    labels: { control: false },
    stepTypes: { control: false },
    autoRunDelay: { control: { type: "number", step: 100 } },
    stepGap: { control: { type: "number", step: 20 } },
    canvasHeight: { control: { type: "number", step: 10 } },
  },
} satisfies Meta<typeof FlowBuilder>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/flow-builder-dark.mp4`): a test run starts by itself. */
export const Overview: Story = { args: { autoRun: true, autoRunDelay: 1500, stepGap: 125 } };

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
