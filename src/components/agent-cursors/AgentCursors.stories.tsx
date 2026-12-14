import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentCursors, type CursorAgent, type CursorComment, type CursorDocBlock } from "./AgentCursors";

/* Simplified vendor glyphs, passed in as `icon`. */
const ClaudeMark = (
  <svg viewBox="0 0 12 12" aria-hidden>
    <g stroke="#e8825d" strokeWidth="1.15" strokeLinecap="round">
      <path d="M6 .8v10.400M.8 6h10.400M2.300 2.300l7.400 7.400M9.700 2.300 2.300 9.700M3.900 1.200l4.200 9.600M8.100 1.200 3.900 10.800" />
    </g>
  </svg>
);
const GeminiMark = (
  <svg viewBox="0 0 12 12" aria-hidden>
    <path d="M6 .5c.4 3 2.5 5.1 5.5 5.5-3 .4-5.100 2.500-5.500 5.500C5.600 8.500 3.500 6.400.5 6 3.500 5.600 5.600 3.500 6 .5Z" fill="#3b7cf6" />
  </svg>
);
const MistralMark = (
  <svg viewBox="0 0 12 12" aria-hidden>
    <path d="M1 1.500h2.500v2.300H1zM8.500 1.500H11v2.300H8.500z" fill="#ffc21a" />
    <path d="M1 3.800h4v2.200H1zM7 3.800h4v2.200H7z" fill="#ff9a1f" />
    <path d="M1 6h10v2.200H1z" fill="#ff7a1a" />
    <path d="M1 8.200h2.500v2.300H1zM4.800 8.200h2.400v1.500H4.800zM8.500 8.200H11v2.300H8.500z" fill="#f2541b" />
  </svg>
);
const OpenAIMark = (
  <svg viewBox="0 0 12 12" aria-hidden fill="none" stroke="#e8e8ea" strokeWidth="0.9" strokeLinejoin="round">
    <path d="M6 1 10.300 3.500v5L6 11 1.700 8.500v-5Z" />
    <path d="M6 1v3.300l2.900 1.700M10.300 8.500 7.400 6.800v-3.300M1.700 3.500l2.900 1.700v3.300M6 11V7.700L3.100 6M1.700 8.500l2.900-1.700 2.800 1.700M10.300 3.500 7.400 5.200 4.600 3.500" />
  </svg>
);

const blocks: CursorDocBlock[] = [
  { id: "title", type: "heading", level: 1, text: "Pulse 2.0 – launch brief" },
  {
    id: "intro",
    type: "paragraph",
    text: "Teams lose about 40% of their week to status updates. Pulse turns that work into a short daily brief, so nobody has to write one.",
  },
  {
    id: "hero",
    type: "figure",
    width: 306,
    height: 88,
    alt: "Image loading",
    text: "The hero is the brief itself: one calm screen a team lead reads on Monday morning. Short, current and written from the work, so the week starts without a status meeting.",
  },
  { id: "rollout", type: "heading", level: 2, text: "Rollout" },
  {
    id: "config",
    type: "code",
    code: 'const rollout = {\n  waitlist: "Nov 3",\n  everyone: "second week of November",\n};',
  },
  { id: "week", type: "paragraph", text: "Launch week: one short post, a demo video and an email to the waitlist." },
  { id: "ships", type: "heading", level: 2, text: "What ships" },
  {
    id: "ship-list",
    type: "list",
    items: ["Daily briefs for every project, written from the work itself", "Nudges when a task has been quiet for too long"],
  },
];

const agents: CursorAgent[] = [
  {
    id: "researcher",
    name: "Researcher",
    icon: ClaudeMark,
    cost: { base: 0.0642, perSecond: 0.02 },
    steps: [
      { at: 400, type: "move", block: "intro", match: "about 40%", status: "Checking the numbers" },
      { at: 1600, type: "select", block: "intro", match: "about 40%" },
      { at: 2700, type: "replace", block: "intro", match: "about 40%", text: "38%", delay: 200, typeMs: 200, status: "Fixing the number" },
      { at: 5400, type: "leave" },
    ],
  },
  {
    id: "designer",
    name: "Designer",
    icon: GeminiMark,
    cost: { base: 0.1432, perSecond: 0.02 },
    steps: [
      { at: 650, type: "move", block: "hero", x: 0.545, y: 0.495, status: "Waiting for the render" },
      { at: 2800, type: "move", block: "hero", x: 1, y: 1, status: "Resizing the hero" },
      { at: 3400, type: "resize", block: "hero", width: 220, delay: 300, duration: 500 },
      { at: 4300, type: "move", block: "hero", x: 0.58, y: 0.56, status: "Looks right" },
      { at: 5700, type: "leave" },
    ],
  },
  {
    id: "coder",
    name: "Coder",
    icon: MistralMark,
    cost: { base: 0.0882, perSecond: 0.02 },
    steps: [
      { at: 900, type: "move", block: "config", match: "second week of November", status: "Reading the config" },
      { at: 2000, type: "select", block: "config", match: "second week of November", status: "Fixing the date" },
      { at: 3400, type: "replace", block: "config", match: "second week of November", text: "Nov 10", delay: 300, typeMs: 100 },
    ],
  },
  {
    id: "writer",
    name: "Writer",
    icon: OpenAIMark,
    cost: { base: 0.0832, perSecond: 0.02 },
    steps: [
      { at: 1150, type: "move", block: "title", match: "brief", status: "Reading the brief" },
      { at: 2400, type: "status", status: "Finding a sharper title" },
      { at: 2500, type: "select", block: "title", match: "brief" },
      { at: 4200, type: "replace", block: "title", match: "brief", text: "plan", delay: 300, typeMs: 130, status: "Renaming" },
      { at: 5200, type: "leave" },
    ],
  },
];

const tableAgents: CursorAgent[] = [
  {
    id: "planner",
    name: "Planner",
    icon: GeminiMark,
    cost: { base: 0.118, perSecond: 0 },
    steps: [{ at: 400, type: "move", block: "cell:2:2", match: "Nov 12", status: "Checking the dates" }],
  },
  {
    id: "analyst",
    name: "Analyst",
    icon: ClaudeMark,
    cost: { base: 0.126, perSecond: 0 },
    steps: [{ at: 650, type: "move", block: "cell:3:1", match: "—", status: "Finding an owner" }],
  },
  {
    id: "ops",
    name: "Ops",
    icon: MistralMark,
    cost: { base: 0.126, perSecond: 0 },
    steps: [{ at: 900, type: "move", block: "cell:1:3", match: "To do", status: "Updating the status" }],
  },
  {
    id: "reviewer",
    name: "Reviewer",
    icon: OpenAIMark,
    cost: { base: 0.05, perSecond: 0 },
    steps: [{ at: 1150, type: "move", block: "cell:0:0", match: "the launch post", status: "Reading the tasks" }],
  },
];

// The Researcher's comment below is a placeholder written for the story; the Coder's is the reference's.
const comments: CursorComment[] = [
  {
    id: "c-config",
    agentId: "coder",
    block: "config",
    text: 'Should waitlist and everyone share one date format? I\'d use "Nov 3" everywhere.',
    time: "now",
  },
  {
    id: "c-number",
    agentId: "researcher",
    block: "intro",
    match: "about 40%",
    text: "The survey says 38%, so I used the exact figure.",
    at: 5700,
    time: "now",
    cost: 0.05,
  },
];

const meta = {
  title: "Agents/Agent Cursors",
  component: AgentCursors,
  tags: ["autodocs"],
  args: {
    path: "Product / Launches",
    blocks,
    agents,
    comments,
    table: {
      title: "Pulse 2.0 – launch tasks",
      columns: ["Task", "Owner", "Due", "Status"],
      rows: [
        ["Write the launch post", "Writer", "Nov 3", { text: "Doing", tone: "blue" }],
        ["Record the demo video", "Designer", "Nov 5", { text: "To do" }],
        ["Email the waitlist", "Ops", "Nov 12", { text: "To do" }],
        ["Live Q&A", "—", "Nov 14", { text: "Idea", tone: "orange" }],
      ],
      agents: tableAgents,
    },
    autoPlay: true,
    loop: true,
    duration: 9000,
    costTick: 500,
    onAcceptAll: fn(),
    onAgentSelect: fn(),
    onReply: fn(),
    onViewChange: fn(),
  },
  argTypes: {
    duration: { control: { type: "range", min: 6000, max: 20000, step: 500 } },
    time: { control: { type: "range", min: 0, max: 9000, step: 100 } },
  },
  // The recording's stage is taller than 520px and the document starts 100px below its top.
  decorators: [
    (Story) => (
      <div className="flex min-h-[600px] w-full flex-col items-center self-start pt-[52px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AgentCursors>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-cursors-dark.mp4`): four agents join, select, suggest and resize. */
export const Overview: Story = {};

/** Paused while everyone is reading: four cursors, no suggestions yet. */
export const Reading: Story = { args: { autoPlay: false, time: 1700 } };

/** Paused mid-edit: one tracked change, the figure selected for resizing. */
export const Suggesting: Story = { args: { autoPlay: false, time: 3750 } };

/** End of the session: three suggestions ready to accept and a new comment thread. */
export const Finished: Story = { args: { autoPlay: false } };

/** The table tab: its own agents, a status column and an add-row button. */
export const TableView: Story = { args: { autoPlay: false, defaultView: "table", onAddRow: fn() } };

/** Document only: no table tab, no comments, no spend. */
export const Minimal: Story = {
  args: {
    autoPlay: false,
    time: 3000,
    table: undefined,
    comments: [],
    agents: agents.slice(0, 2).map(({ cost: _cost, ...a }) => a),
  },
};

function ControlledDemo(args: ComponentProps<typeof AgentCursors>) {
  const [view, setView] = useState<"doc" | "table">("table");
  return (
    <div>
      <p className="mb-3 text-xs text-muted">View owned by the app: {view}</p>
      <AgentCursors {...args} view={view} onViewChange={setView} />
    </div>
  );
}

/** The app owns the Doc / Table tab. */
export const Controlled: Story = { args: { autoPlay: false }, render: (args) => <ControlledDemo {...args} /> };

/** Portuguese UI text, spend in euros with a comma. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    tabLabels: { doc: "Documento", table: "Tabela" },
    acceptLabel: "Aceitar tudo",
    currency: "€",
    locale: "pt-PT",
    labels: {
      view: "Vista",
      agents: "Agentes",
      here: "aqui",
      away: "ausente",
      agentStatus: (name, status) => `${name}: ${status}`,
      agentTitle: (name, status) => `${name}${status ? ` – ${status}` : ""}`,
      suggestions: (n) => `${n} ${n === 1 ? "sugestão" : "sugestões"}`,
      present: (n) => `${n} presentes`,
      commentBy: (name) => `Comentário de ${name}`,
      now: "agora",
      you: "Tu",
      reply: "Responder",
      sendReply: "Enviar resposta",
      resolve: "Resolver",
    },
  },
};
