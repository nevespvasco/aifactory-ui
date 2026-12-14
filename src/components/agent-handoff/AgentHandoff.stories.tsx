import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentHandoff, type HandoffAgent, type HandoffChip, type HandoffPhase, type HandoffQueue, type HandoffRun } from "./AgentHandoff";

/* Simplified vendor / source glyphs, passed in as icons. */
const ClaudeMark = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="#e0785a" strokeWidth="1.5" strokeLinecap="round">
    <path d="M8 1.6v12.8M1.6 8h12.8M3.5 3.5l9 9M12.5 3.5l-9 9M5.6 2.2l4.8 11.6M10.4 2.2L5.6 13.8" />
  </svg>
);
const OpenAIMark = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="#e4e4e7" strokeWidth="1.15" strokeLinejoin="round">
    <path d="M8 1.7l2.7 1.55v3.1L8 7.9 5.3 6.35v-3.1zM13.45 4.85l.01 3.1-2.7 1.56-2.7-1.55V4.85M13.45 11.15L10.75 12.7 8.06 11.15V8.05M8 14.3l-2.7-1.55v-3.1L8 8.1M2.55 11.15l-.01-3.1 2.7-1.56 2.7 1.55M2.55 4.85L5.25 3.3" />
    <circle cx="8" cy="8" r="6.3" />
  </svg>
);
const GeminiMark = () => (
  <svg viewBox="0 0 16 16" fill="#3b7bf6">
    <path d="M8 1c.5 4 3 6.5 7 7-4 .5-6.500 3-7 7-.5-4-3-6.5-7-7 4-.5 6.500-3 7-7z" />
  </svg>
);
const SlackMark = () => (
  <svg viewBox="0 0 16 16" fill="none" strokeWidth="2.6" strokeLinecap="round">
    <path d="M6 2.3v4.2M2.3 6h0.6" stroke="#36c5f0" />
    <path d="M13.700 6H9.500M10 2.300v0.600" stroke="#2eb67d" />
    <path d="M10 13.700V9.500M13.700 10h-0.600" stroke="#ecb22e" />
    <path d="M2.300 10h4.200M6 13.700v-0.600" stroke="#e01e5a" />
  </svg>
);
const GitHubMark = () => (
  <svg viewBox="0 0 16 16" fill="currentColor">
    <path d="M8 .9a7.1 7.1 0 0 0-2.25 13.840c.36.060.49-.150.49-.340v-1.330c-1.980.430-2.400-.840-2.400-.840-.320-.830-.790-1.050-.790-1.050-.650-.440.050-.430.050-.430.710.050 1.090.730 1.090.730.630 1.090 1.660.770 2.070.590.060-.460.250-.770.450-.950-1.580-.180-3.240-.790-3.240-3.510 0-.780.280-1.410.730-1.910-.070-.180-.320-.900.070-1.880 0 0 .600-.190 1.950.730a6.800 6.800 0 0 1 3.560 0c1.350-.920 1.950-.730 1.950-.730.390.980.140 1.700.070 1.880.460.500.730 1.130.730 1.910 0 2.730-1.660 3.330-3.250 3.500.260.220.480.650.480 1.310v1.980c0 .190.130.410.490.340A7.100 7.100 0 0 0 8 .900z" />
  </svg>
);
const NotionMark = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
    <path d="M3 3.2l8-.7 2 1.500v9.300l-8 .700-2-1.800z" />
    <path d="M6.300 11.200V6.200l3.400 5V6.200" strokeLinecap="round" />
  </svg>
);

const LinearMark = () => (
  <svg viewBox="0 0 16 16" fill="none">
    <circle cx="8" cy="8" r="7" fill="#5e6ad2" />
    <path d="M3 9.5 6.5 13M3 7.5 8.5 13M3.5 5.5 10.5 12.5M5 4l7 7" stroke="#2b2f66" strokeWidth="0.9" />
  </svg>
);
const FileIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round">
    <path d="M4 1.8h5l3 3v9.4H4z" />
  </svg>
);
const FlagIcon = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4 14V2.5M4 3h8l-1.500 3L12 9H4" />
  </svg>
);

const chips = (labels: string[], warning?: Partial<HandoffChip>): HandoffChip[] => [
  ...labels.map((label, i) => ({ id: `c${i}`, label, icon: <FileIcon /> })),
  ...(warning ? [{ id: "warn", label: "2 edge cases", icon: <FlagIcon />, tone: "warning" as const, ...warning }] : []),
];

const agents: HandoffAgent[] = [
  {
    id: "researcher",
    name: "Researcher",
    model: "Opus 5.5",
    icon: <ClaudeMark />,
    description: "Finds the sources, pulls the facts and decides the angle.",
    cost: 1.24,
    upNext: { id: "changelog", title: "Changelog v2", icon: <GitHubMark /> },
    upNextMore: 3,
  },
  {
    id: "writer",
    name: "Writer",
    model: "GPT-5",
    icon: <OpenAIMark />,
    description: "Turns the brief into a first draft in the team’s voice.",
    cost: 0.57,
  },
  {
    id: "reviewer",
    name: "Reviewer",
    model: "Gemini Pro",
    icon: <GeminiMark />,
    description: "Checks every claim against its source before it ships.",
    cost: 0.3,
  },
];

const queues: HandoffQueue[] = [
  {
    id: "research-to-writing",
    fromAgentId: "researcher",
    toAgentId: "writer",
    items: [
      { id: "r1", icon: <SlackMark />, title: "Support macro for refunds", context: "50 good replies, refund-policy.md", status: "good", statusLabel: "Looks good", chips: chips(["50 good replies", "refund-policy.md"], { note: "Cut when the replies were summarized – they were in the long tail.", actionLabel: "Add back" }) },
      { id: "r2", icon: <GitHubMark />, title: "API release notes", context: "endpoints.yaml, 3 examples, Write for integrators", status: "good", statusLabel: "Looks good", chips: chips(["endpoints.yaml", "3 examples", "Write for integrators"]) },
      { id: "r3", icon: <NotionMark />, title: "Onboarding email" },
    ],
  },
  {
    id: "writing-to-review",
    fromAgentId: "writer",
    toAgentId: "reviewer",
    items: [
      { id: "w1", icon: <SlackMark />, title: "Support macro for refunds", context: "Macro draft, Tone: warm", status: "good", statusLabel: "Looks good" },
      { id: "w2", icon: <GitHubMark />, title: "API release notes", context: "Draft v2, 3 examples", status: "good", statusLabel: "Looks good" },
      { id: "w3", icon: <NotionMark />, title: "Onboarding email" },
    ],
  },
];

const run: HandoffRun = {
  agentId: "researcher",
  queueId: "research-to-writing",
  task: {
    id: "reply",
    icon: <SlackMark />,
    title: "Reply to churned team",
    context: "reply-brief.md, 12 sources, Lead with the refund",
    status: "handing",
    statusLabel: "Handing on",
    brief: "Acme left after the outage in March – what happened and what changed since.",
    tools: [
      { id: "t1", icon: <SlackMark />, title: "Read Acme’s support thread", count: 46 },
      { id: "t2", icon: <LinearMark />, title: "Look up the March incident" },
      { id: "t3", icon: <NotionMark />, title: "Read the postmortem" },
    ],
  },
  activity: "Reading sources",
  costDelta: 0.07,
  backlogDelta: 1,
};

const meta = {
  title: "Agents/Agent Handoff",
  component: AgentHandoff,
  tags: ["autodocs"],
  args: {
    agents,
    queues,
    run,
    autoPlay: false,
    loop: false,
    flow: true,
    onHandoff: fn(),
    onPhaseChange: fn(),
    onItemSelect: fn(),
  },
  argTypes: {
    defaultPhase: { control: "inline-radio", options: ["idle", "working", "sending", "handed"] },
    agents: { control: false },
    queues: { control: false },
    run: { control: false },
  },
  // The recording's stage is taller than 520px: keep the recording's offset from the stage top.
  decorators: [
    (Story) => (
      <div className="flex h-[604px] w-full flex-col items-center pt-[75px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AgentHandoff>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-handoff-dark.mp4`): the Researcher works, then hands on to the Writer. */
export const Overview: Story = { args: { autoPlay: true, intro: true, startDelayMs: 1400, workMs: 2400 } };

/** Everyone idle. */
export const Idle: Story = {};

/** The Researcher mid-task. */
export const Working: Story = { args: { defaultPhase: "working" } };

/** The finished task has landed in the Researcher → Writer queue. */
export const Handed: Story = { args: { defaultPhase: "handed" } };

/** Runs the handoff over and over. */
export const Looping: Story = { args: { autoPlay: true, loop: true } };

export const Disabled: Story = { args: { disabled: true, flow: false } };

/** The app owns the phase of the run (pick it below); `autoPlay` stays off while it is controlled. */
export const Controlled: Story = {
  render: (args) => {
    const [phase, setPhase] = useState<HandoffPhase>("working");
    return (
      <>
        <div className="mb-3 flex gap-2">
          {(["idle", "working", "sending", "handed"] as const).map((p) => (
            <button key={p} type="button" onClick={() => setPhase(p)} className="rounded-md border border-line px-2 py-1 text-xs text-fg" aria-pressed={p === phase}>
              {p}
            </button>
          ))}
        </div>
        <AgentHandoff {...args} phase={phase} onPhaseChange={setPhase} />
      </>
    );
  },
};

/** Every UI text replaced through `labels`, with Portuguese number formats. */
export const Translated: Story = {
  args: {
    defaultPhase: "working",
    locale: "pt-PT",
    currency: "EUR",
    labels: {
      status: { idle: "Inativo", working: "A trabalhar" },
      upNext: "A seguir",
      ready: "Pronto para uma tarefa",
      agent: (name, status, task) => (task ? `${name} – ${task}` : `${name}, ${status}`),
      close: "Fechar",
      tools: "Ferramentas",
      moreQueued: (count) => `mais ${count} em fila`,
      queue: (from, to) => `Passado de ${from} para ${to}`,
    },
  },
};
