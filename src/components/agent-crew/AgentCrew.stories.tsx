import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentCrew, type CrewAgent, type CrewStep, type CrewTool } from "./AgentCrew";

const Linear = () => (
  <svg viewBox="0 0 12 12" aria-hidden>
    <defs>
      <clipPath id="crew-linear"><circle cx="6" cy="6" r="5" /></clipPath>
    </defs>
    <circle cx="6" cy="6" r="5" fill="#5e6ad2" />
    <g clipPath="url(#crew-linear)" stroke="#1b1b1d" strokeWidth="0.9">
      <path d="M-1 5 7 13M-1 8l4 4M0 2.5 9.5 12" />
    </g>
  </svg>
);
const GitHub = () => (
  <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden>
    <path d="M8 .7a7.5 7.5 0 0 0-2.37 14.62c.37.07.5-.16.5-.36v-1.4c-2.08.45-2.52-.88-2.52-.88-.34-.87-.83-1.1-.83-1.1-.68-.46.05-.45.05-.45.75.05 1.15.77 1.15.77.67 1.14 1.75.81 2.18.62.07-.48.26-.81.47-1-1.66-.19-3.41-.83-3.41-3.7 0-.82.29-1.49.77-2.01-.08-.19-.33-.95.07-1.98 0 0 .63-.2 2.06.77a7.1 7.1 0 0 1 3.76 0c1.43-.97 2.06-.77 2.06-.77.4 1.03.15 1.79.07 1.98.48.52.77 1.19.77 2.01 0 2.88-1.75 3.51-3.42 3.7.27.23.51.69.51 1.39v2.05c0 .2.13.43.51.36A7.5 7.5 0 0 0 8 .7Z" />
  </svg>
);
const Notion = () => (
  <svg viewBox="0 0 12 12" aria-hidden>
    <rect x="1.2" y="1.2" width="9.6" height="9.6" rx="1.6" fill="#fff" stroke="#111" strokeWidth="0.9" />
    <path d="M4.1 8.6V3.6l3.8 5V3.6" fill="none" stroke="#111" strokeWidth="1.1" strokeLinejoin="round" />
  </svg>
);
const Vercel = () => (
  <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden>
    <path d="M6 1.2 11.5 10.8H.5Z" />
  </svg>
);

const linear: CrewTool = { id: "linear", label: "Linear", icon: <Linear /> };
const github: CrewTool = { id: "github", label: "GitHub", icon: <GitHub /> };
const notion: CrewTool = { id: "notion", label: "Notion", icon: <Notion /> };
const vercel: CrewTool = { id: "vercel", label: "Vercel", icon: <Vercel /> };

const BLUE = "#5b8def";
const PURPLE = "#a25ee0";
const CYAN = "#22a5dc";
const GREEN = "#5fc783";

const lead: CrewAgent = {
  id: "lead",
  name: "Lead",
  model: "Claude Opus",
  color: BLUE,
  status: "working",
  task: "Planning the fix",
  used: 36_000,
  limit: 200_000,
  tools: [linear, github],
  children: [
    {
      id: "researcher",
      name: "Researcher",
      model: "Claude Sonnet",
      color: PURPLE,
      glyph: "x.x/.x./x.x",
      task: "Waiting for work",
      used: 8_000,
      limit: 200_000,
      tools: [linear, notion],
      children: [
        { id: "web-search", name: "Web search", color: PURPLE, glyph: ".x./xxx/xxx", task: "Idle", used: 1_000, limit: 64_000 },
      ],
    },
    {
      id: "coder",
      name: "Coder",
      model: "Claude Sonnet",
      color: CYAN,
      glyph: "x.x/x.x/.x.",
      task: "Waiting for work",
      used: 12_000,
      limit: 200_000,
      tools: [github, vercel],
      children: [
        { id: "linter", name: "Linter", color: CYAN, glyph: ".../x.x/xxx", task: "Idle", used: 960, limit: 32_000 },
        { id: "test-runner", name: "Test runner", color: CYAN, glyph: "x.x/xxx/.x.", task: "Idle", used: 3_000, limit: 64_000 },
      ],
    },
    {
      id: "reviewer",
      name: "Reviewer",
      model: "Claude Opus",
      color: GREEN,
      glyph: ".x./xxx/x.x",
      task: "Waiting for work",
      used: 6_000,
      limit: 200_000,
      tools: [github],
      children: [
        { id: "docs-writer", name: "Docs writer", color: GREEN, glyph: "xxx/.x./xxx", task: "Idle", used: 6_000, limit: 128_000 },
      ],
    },
  ],
};

const steps: CrewStep[] = [
  {
    at: 1400,
    updates: {
      lead: { task: "Delegating", used: 44_000 },
      researcher: {
        status: "working",
        task: "Reading the bug report",
        used: 32_000,
        handoff: { from: "lead", text: "Find where empty carts crash" },
      },
    },
  },
  {
    at: 3200,
    updates: {
      researcher: { task: "Tracing cart.ts", used: 62_000 },
      "web-search": { status: "working", task: "Searching docs", used: 14_000, handoff: { from: "researcher" } },
    },
  },
  {
    at: 4900,
    updates: {
      "web-search": { status: "done", task: "Found 3 matches", used: 26_000 },
      researcher: { task: "Comparing reports", used: 88_000, handoff: { from: "web-search", text: "3 matching reports" } },
    },
  },
];

const meta = {
  title: "Agents/Agent Crew",
  component: AgentCrew,
  tags: ["autodocs"],
  args: {
    title: "Fix the checkout crash",
    lead,
    steps,
    autoPlay: true,
    defaultStep: 0,
    loop: false,
    onStepChange: fn(),
    onTitleClick: fn(),
    onAgentSelect: fn(),
  },
  argTypes: {
    lead: { control: false },
    steps: { control: false },
    defaultStep: { control: { type: "number", min: 0, max: steps.length } },
  },
  decorators: [
    (Story) => (
      <div className="max-w-full pt-[55px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AgentCrew>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-crew-dark.mp4`). */
export const Overview: Story = {};

/** Initial state: only the lead is working. */
export const Planning: Story = { args: { autoPlay: false } };

/** Lead has delegated to the researcher. */
export const Delegated: Story = { args: { autoPlay: false, defaultStep: 1 } };

/** A sub-agent is working for the researcher. */
export const SubAgentWorking: Story = { args: { autoPlay: false, defaultStep: 2 } };

/** Sub-agent finished and reported back. */
export const ReportedBack: Story = { args: { autoPlay: false, defaultStep: 3 } };

export const Looping: Story = { args: { loop: true } };

export const Disabled: Story = { args: { autoPlay: false, defaultStep: 3, disabled: true } };

function ControlledDemo(args: ComponentProps<typeof AgentCrew>) {
  const [step, setStep] = useState(1);
  return (
    <div>
      <div className="mb-3 flex gap-2">
        <button type="button" className="rounded-md bg-raised px-2 py-1 text-xs text-fg" onClick={() => setStep((n) => Math.max(0, n - 1))}>
          Back
        </button>
        <button type="button" className="rounded-md bg-raised px-2 py-1 text-xs text-fg" onClick={() => setStep((n) => Math.min(steps.length, n + 1))}>
          Next step ({step}/{steps.length})
        </button>
      </div>
      <AgentCrew {...args} step={step} onStepChange={setStep} />
    </div>
  );
}

/** The app owns the applied step count and moves the crew along; the built-in playback stays off. */
export const Controlled: Story = { render: (args) => <ControlledDemo {...args} /> };

/** Portuguese UI text. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    defaultStep: 2,
    title: "Corrigir o erro no checkout",
    labels: {
      contextUsed: "Contexto usado",
      working: (n) => `${n} a trabalhar`,
      agents: (n) => `${n} agentes`,
      statusWorking: "A trabalhar",
      statusDone: "Concluído",
      statusIdle: "Inativo",
    },
  },
};
