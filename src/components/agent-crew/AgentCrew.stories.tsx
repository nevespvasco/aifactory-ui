import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentCrew, type CrewAgent, type CrewProject, type CrewStep, type CrewTool } from "./AgentCrew";

const Linear = () => (
  <svg viewBox="0 0 12 12" aria-hidden className="text-white/62">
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

const Claude = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="#d97757" strokeWidth="1.3" strokeLinecap="round" aria-hidden>
    <path d="M10.20 8.00L14.60 8.00M9.91 9.10L13.72 11.30M9.10 9.91L11.30 13.72M8.00 10.20L8.00 14.60M6.90 9.91L4.70 13.72M6.09 9.10L2.28 11.30M5.80 8.00L1.40 8.00M6.09 6.90L2.28 4.70M6.90 6.09L4.70 2.28M8.00 5.80L8.00 1.40M9.10 6.09L11.30 2.28M9.91 6.90L13.72 4.70" />
  </svg>
);

const linear: CrewTool = { id: "linear", label: "Linear", icon: <Linear /> };
const github: CrewTool = { id: "github", label: "GitHub", icon: <GitHub /> };
const notion: CrewTool = { id: "notion", label: "Notion", icon: <Notion /> };
const vercel: CrewTool = { id: "vercel", label: "Vercel", icon: <Vercel /> };

const BLUE = "#4d8dff";
const PURPLE = "#a651f0";
const CYAN = "#14b3f0";
const GREEN = "#5fc88a";

const lead: CrewAgent = {
  id: "lead",
  name: "Lead",
  model: "Claude Opus",
  modelIcon: <Claude />,
  color: BLUE,
  colorLight: "#156de4",
  status: "working",
  task: "Planning the fix",
  brief: "Fix the checkout crash on empty carts, get it reviewed and merged",
  cost: 0.66,
  elapsed: 6,
  used: 36_000,
  limit: 200_000,
  tools: [linear, github],
  children: [
    {
      id: "researcher",
      name: "Researcher",
      model: "Claude Sonnet",
      modelIcon: <Claude />,
      color: PURPLE,
      glyph: "x.x/.x./x.x",
      task: "Waiting for work",
      brief: "Find where empty carts crash the checkout",
      cost: 0.05,
      elapsed: 3,
      used: 8_000,
      limit: 200_000,
      tools: [linear, notion],
      children: [
        {
          id: "web-search",
          name: "Web search",
          model: "Claude Haiku",
          modelIcon: <Claude />,
          color: PURPLE,
          glyph: ".x./xxx/xxx",
          task: "Idle",
          brief: "Look for known issues with empty payment sessions",
          cost: 0.01,
          elapsed: 1,
          used: 1_200,
          limit: 64_000,
        },
      ],
    },
    {
      id: "coder",
      name: "Coder",
      model: "Claude Sonnet",
      modelIcon: <Claude />,
      color: CYAN,
      glyph: "x.x/x.x/.x.",
      task: "Waiting for work",
      brief: "Guard empty carts in cart.ts, add tests and open a pull request",
      cost: 0.08,
      elapsed: 4,
      used: 12_000,
      limit: 200_000,
      tools: [github, vercel],
      children: [
        {
          id: "linter",
          name: "Linter",
          model: "Claude Haiku",
          modelIcon: <Claude />,
          color: CYAN,
          glyph: ".../x.x/xxx",
          task: "Idle",
          brief: "Lint the files the coder changes",
          cost: 0.01,
          elapsed: 1,
          used: 960,
          limit: 32_000,
        },
        {
          id: "test-runner",
          name: "Test runner",
          model: "Claude Haiku",
          modelIcon: <Claude />,
          color: CYAN,
          glyph: "x.x/xxx/.x.",
          task: "Idle",
          brief: "Run the checkout test suite",
          cost: 0.02,
          elapsed: 2,
          used: 3_200,
          limit: 64_000,
        },
      ],
    },
    {
      id: "reviewer",
      name: "Reviewer",
      model: "Claude Opus",
      modelIcon: <Claude />,
      color: GREEN,
      colorAlpha: 0.9,
      glyph: ".x./xxx/x.x",
      task: "Waiting for work",
      brief: "Review the patch before it merges",
      cost: 0.03,
      elapsed: 2,
      used: 6_000,
      limit: 200_000,
      tools: [github],
      children: [
        {
          id: "docs-writer",
          name: "Docs writer",
          model: "Claude Haiku",
          modelIcon: <Claude />,
          color: GREEN,
          colorAlpha: 0.9,
          glyph: "xxx/.x./xxx",
          task: "Idle",
          brief: "Document the cart guard",
          cost: 0.03,
          elapsed: 2,
          used: 6_400,
          limit: 128_000,
        },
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
      "web-search": {
        status: "working",
        task: "Searching docs",
        used: 14_000,
        handoff: { from: "researcher", text: "Known empty-session issues?" },
      },
    },
  },
  {
    at: 4900,
    updates: {
      "web-search": { status: "done", task: "Found 3 matches", used: 26_000, cost: 0.03, elapsed: 2 },
      researcher: { task: "Comparing reports", used: 88_000, handoff: { from: "web-search", text: "3 matching reports" } },
    },
  },
];

/** Later moments of the run (the detail-panel reference captures), appended after `steps` by the detail stories. */
const laterSteps: CrewStep[] = [
  {
    at: 6600,
    updates: {
      researcher: { status: "done", task: "Found the cause", used: 104_000 },
      coder: { status: "working", task: "Patching cart.ts", used: 98_000, cost: 0.29, elapsed: 2, handoff: { from: "lead", text: "Guard empty carts" } },
      linter: { status: "working", task: "Linting cart.ts", used: 9_000, handoff: { from: "coder" } },
    },
  },
  {
    at: 8300,
    updates: {
      linter: { status: "done", task: "All clean", used: 15_000 },
      coder: { task: "Waiting on tests", used: 136_000, cost: 0.41, elapsed: 3, handoff: { from: "linter", text: "All clean" } },
      "test-runner": { status: "working", task: "182/214 passing", used: 37_000, handoff: { from: "coder" } },
    },
  },
  {
    at: 10000,
    updates: {
      lead: { task: "Watching the patch", used: 58_000, handoff: { from: "researcher", text: "Root cause: empty payment session" } },
      "test-runner": { status: "done", task: "All 214 pass", used: 47_000 },
      coder: { task: "Opening PR #482", used: 166_000, cost: 0.53, elapsed: 7, handoff: { from: "test-runner", text: "214/214 pass" } },
    },
  },
];
const allSteps = [...steps, ...laterSteps];

const projects: CrewProject[] = [
  { id: "checkout", title: "Fix the checkout crash", working: 2 },
  { id: "launch", title: "Write the launch post", working: 1 },
  { id: "postgres", title: "Migrate to Postgres 17", working: 2 },
];

const meta = {
  title: "Agents/Agent Crew",
  component: AgentCrew,
  tags: ["autodocs"],
  args: {
    title: "Fix the checkout crash",
    lead,
    steps,
    projects,
    defaultProject: "checkout",
    autoPlay: true,
    defaultStep: 0,
    loop: false,
    onStepChange: fn(),
    onTitleClick: fn(),
    onProjectChange: fn(),
    onProjectsOpenChange: fn(),
    onAgentSelect: fn(),
    onOpenAgentChange: fn(),
    onAgentMessage: fn(),
    onAgentPause: fn(),
    onAgentStop: fn(),
  },
  argTypes: {
    lead: { control: false },
    steps: { control: false },
    projects: { control: false },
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

/** Pressing a card opens its detail panel (brief, model, time, cost, tokens, tools, last hand-off, actions). */
export const DetailOpen: Story = {
  args: { autoPlay: false, steps: allSteps, defaultStep: 5, defaultOpenAgent: "coder" },
  argTypes: { defaultStep: { control: { type: "number", min: 0, max: allSteps.length } } },
};

/** The panel of a sub-agent: no tools, a longer hand-off, and a context bar that has turned amber on the coder. */
export const DetailOpenSubAgent: Story = {
  args: { autoPlay: false, steps: allSteps, defaultStep: 6, defaultOpenAgent: "web-search" },
  argTypes: { defaultStep: { control: { type: "number", min: 0, max: allSteps.length } } },
};

/** The title opens the project menu. */
export const ProjectMenu: Story = { args: { autoPlay: false, defaultStep: 1, defaultProjectsOpen: true } };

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

function ControlledDetailDemo(args: ComponentProps<typeof AgentCrew>) {
  const [open, setOpen] = useState<string | null>("researcher");
  return (
    <div>
      <div className="mb-3 flex gap-2">
        {["lead", "researcher", "coder"].map((id) => (
          <button key={id} type="button" className="rounded-md bg-raised px-2 py-1 text-xs text-fg" onClick={() => setOpen(open === id ? null : id)}>
            {open === id ? `Close ${id}` : `Open ${id}`}
          </button>
        ))}
      </div>
      <AgentCrew {...args} openAgent={open} onOpenAgentChange={setOpen} />
    </div>
  );
}

/** The app owns which panel is open; cards, the close button, Esc and outside presses report through `onOpenAgentChange`. */
export const ControlledDetail: Story = {
  args: { autoPlay: false, steps: allSteps, defaultStep: 5 },
  render: (args) => <ControlledDetailDemo {...args} />,
};

/** Portuguese UI text. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    defaultStep: 2,
    defaultOpenAgent: "researcher",
    title: "Corrigir o erro no checkout",
    labels: {
      contextUsed: "Contexto usado",
      working: (n) => `${n} a trabalhar`,
      agents: (n) => `${n} agentes`,
      statusWorking: "A trabalhar",
      statusDone: "Concluído",
      statusIdle: "Inativo",
      agent: ({ name, status, task, percent }) => `${name}: ${status}, ${task ? `${task}, ` : ""}contexto ${percent}%`,
      handedOff: (from, to, text) => `${from} passou a ${to}${text ? `: ${text}` : ""}`,
      projects: "Projetos",
      details: (name) => `Detalhes de ${name}`,
      close: "Fechar",
      running: "A correr",
      time: "Tempo",
      cost: "Custo",
      tokens: "Tokens",
      message: "Mensagem",
      pause: "Pausar",
      stop: "Parar",
    },
  },
};
