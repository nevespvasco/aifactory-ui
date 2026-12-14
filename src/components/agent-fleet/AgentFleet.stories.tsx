import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentFleet, type FleetAgent, type FleetTask, type FleetTool } from "./AgentFleet";

/* Simplified brand glyphs, story-only. */
const Claude = (
  <svg viewBox="0 0 14 14" fill="none" stroke="#e07b53" strokeWidth="1.3" strokeLinecap="round">
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      const r = i % 2 ? 5.2 : 6;
      return <path key={i} d={`M${7 + 1.2 * Math.cos(a)} ${7 + 1.2 * Math.sin(a)}L${7 + r * Math.cos(a)} ${7 + r * Math.sin(a)}`} />;
    })}
  </svg>
);
const OpenAI = (
  <svg viewBox="0 0 14 14" fill="none" stroke="#e6e6e8" strokeWidth="1">
    {[0, 60, 120, 180, 240, 300].map((r) => (
      <path key={r} d="M7 1.300a2.700 2.700 0 0 1 2.700 2.700v3.100L7 8.600" strokeLinejoin="round" transform={`rotate(${r} 7 7)`} />
    ))}
  </svg>
);
const Gemini = (
  <svg viewBox="0 0 14 14">
    <path d="M7 1c.4 3.6 2.4 5.6 6 6-3.6.4-5.6 2.4-6 6-.4-3.6-2.4-5.6-6-6 3.6-.4 5.6-2.4 6-6Z" fill="#3b6ff5" />
  </svg>
);

const tool = (id: string, label: string, icon: ReactNode): FleetTool => ({ id, label, icon });
const slack = tool(
  "slack",
  "Slack",
  <svg viewBox="0 0 10 10" strokeWidth="1.7" strokeLinecap="round">
    <path d="M3.9 1.2v2.6M1.2 3.9h.01" stroke="#36c5f0" />
    <path d="M8.8 3.9H6.2M6.1 1.2v.01" stroke="#2eb67d" />
    <path d="M6.1 8.8V6.2M8.8 6.1h.01" stroke="#ecb22e" />
    <path d="M1.2 6.1h2.6M3.9 8.8v.01" stroke="#e01e5a" />
  </svg>,
);
const notion = tool(
  "notion",
  "Notion",
  <svg viewBox="0 0 10 10">
    <path d="M1.2 1.6 7 1.200l1.800 1.400v6L3 9 1.200 7.200Z" fill="#f4f4f4" />
    <path d="M3.900 7.400V4l2.400 3.400V4" fill="none" stroke="#111" strokeWidth=".9" strokeLinejoin="round" />
  </svg>,
);
const github = tool(
  "github",
  "GitHub",
  <svg viewBox="0 0 16 16">
    <path
      fill="#f2f2f3"
      d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z"
    />
  </svg>,
);
const hubspot = tool(
  "hubspot",
  "HubSpot",
  <svg viewBox="0 0 10 10" fill="none" stroke="#ff7a59" strokeWidth="1.1" strokeLinecap="round">
    <circle cx="6.3" cy="6.2" r="2" />
    <path d="M6.3 4.2V2.4M4.7 5 1.6 2.6M4.9 7.6 3.4 9" />
    <circle cx="6.3" cy="1.9" r=".6" fill="#ff7a59" />
  </svg>,
);
const figma = tool(
  "figma",
  "Figma",
  <svg viewBox="0 0 10 10">
    <rect x="2.4" y=".6" width="2.6" height="3" rx="1.3" fill="#f24e1e" />
    <rect x="5" y=".6" width="2.6" height="3" rx="1.3" fill="#ff7262" />
    <rect x="2.4" y="3.5" width="2.6" height="3" rx="1.3" fill="#a259ff" />
    <circle cx="6.3" cy="5" r="1.4" fill="#1abcfe" />
    <rect x="2.4" y="6.4" width="2.6" height="3" rx="1.3" fill="#0acf83" />
  </svg>,
);
const stripe = tool(
  "stripe",
  "Stripe",
  <svg viewBox="0 0 10 10">
    <rect x=".5" y=".5" width="9" height="9" rx="2" fill="#635bff" />
    <path d="M6.4 3.6c-.5-.5-2.6-.6-2.6.6 0 1.3 2.5.7 2.5 1.9 0 1.1-2.100 1-2.800.3" fill="none" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
  </svg>,
);

const step = (id: string, label: string, status: FleetTask["status"], t?: FleetTool, seconds?: number): FleetTask => ({ id, label, status, tool: t, seconds });

const agents: FleetAgent[] = [
  {
    id: "launch",
    name: "Launch lead",
    model: "Opus 5.5",
    icon: Claude,
    status: "running",
    tools: [slack, notion, github],
    task: "Launch the new pricing page by Friday",
    cost: 1.62,
    costPerSecond: 0.045,
    elapsedSeconds: 840,
    subAgents: [
      {
        id: "researcher",
        name: "Researcher",
        model: "Sonnet 5.5",
        icon: Claude,
        status: "done",
        tools: [notion, hubspot],
        task: "Compare the pricing of five competitors",
        cost: 0.31,
        elapsedSeconds: 420,
        steps: [
          step("r1", "Read the pricing pages of Linear and Notion", "done", notion, 84),
          step("r2", "Pull win/loss notes on price from HubSpot", "done", hubspot, 112),
          step("r3", "Compare seats, limits and annual discounts", "done", notion, 96),
          step("r4", "Write the comparison table", "done", notion, 128),
        ],
      },
      {
        id: "writer",
        name: "Writer",
        model: "Sonnet 5.5",
        icon: Claude,
        status: "needs-you",
        tools: [notion, figma],
        task: "Write the copy for the three plans",
        cost: 0.18,
        elapsedSeconds: 720,
        question: "Formal or friendly plan names? The friendly drafts are in Notion – approve to go with those.",
        steps: [
          step("w1", "Draft names and taglines for the plans", "done", notion, 142),
          step("w2", "Fit the copy into the Figma layout", "done", figma, 205),
          step("w3", "Ask: formal or friendly plan names?", "needs-you", slack),
        ],
      },
      {
        id: "coder",
        name: "Coder",
        model: "GPT-6 Sol",
        icon: OpenAI,
        status: "running",
        tools: [github, stripe, figma],
        task: "Build the page and wire up checkout",
        cost: 0.71,
        costPerSecond: 0.0325,
        elapsedSeconds: 660,
        steps: [
          step("c1", "Build the page from the Figma frames", "done", figma, 248),
          step("c2", "Create the three prices in Stripe", "done", stripe, 61),
          step("c3", "Wire the checkout buttons", "done", github, 174),
          step("c4", "Open a pull request", "running", github),
        ],
        subAgents: [
          {
            id: "tester",
            name: "Tester",
            model: "GPT-6 Mini",
            icon: OpenAI,
            status: "running",
            tools: [github, stripe],
            task: "Run the checkout tests",
            cost: 0.07,
            costPerSecond: 0.0075,
            elapsedSeconds: 180,
            steps: [
              step("t1", "Write 14 checkout tests", "done", github, 92),
              step("t2", "Run them against Stripe test mode", "running", stripe),
              step("t3", "Report the results on the pull request", "queued", github),
            ],
          },
        ],
      },
    ],
  },
  {
    id: "support",
    name: "Support lead",
    model: "Sonnet 5.5",
    icon: Claude,
    status: "running",
    tools: [hubspot, slack],
    task: "Answer the 48 open tickets in the queue",
    cost: 0.76,
    costPerSecond: 0.04,
    elapsedSeconds: 1560,
    subAgents: [
      { id: "triage", name: "Triage", model: "Gemini 3.8 Flash", icon: Gemini, status: "done", tools: [hubspot], task: "Sort the tickets by product and urgency", cost: 0.04, elapsedSeconds: 300, tasks: 3 },
      { id: "billing", name: "Billing", model: "Sonnet 5.5", icon: Claude, status: "running", tools: [stripe, hubspot], task: "Reply to 19 questions about invoices", cost: 0.38, costPerSecond: 0.019, elapsedSeconds: 1200, tasks: 4 },
      { id: "bugs", name: "Bug reports", model: "GPT-6 Mini", icon: OpenAI, status: "running", tools: [github, hubspot], task: "Reproduce and file 11 bug reports", cost: 0.22, costPerSecond: 0.0115, elapsedSeconds: 1080, tasks: 3 },
      { id: "escalation", name: "Escalation", model: "Sonnet 5.5", icon: Claude, status: "queued", tools: [slack], task: "Hand upset customers to a human", cost: 0, tasks: 1 },
    ],
  },
  {
    id: "release",
    name: "Release manager",
    model: "GPT-6 Sol",
    icon: OpenAI,
    status: "running",
    tools: [github, slack],
    task: "Ship version 2.4 to the App Store",
    cost: 0.57,
    costPerSecond: 0.009,
    elapsedSeconds: 2280,
    subAgents: [
      { id: "changelog", name: "Changelog", model: "Sonnet 5.5", icon: Claude, status: "done", tools: [github, notion], task: "Write the release notes from 42 commits", cost: 0.09, elapsedSeconds: 240, tasks: 3 },
      { id: "ios", name: "iOS build", model: "GPT-6 Mini", icon: OpenAI, status: "failed", tools: [github], task: "Sign and upload the iOS build", cost: 0.06, elapsedSeconds: 180, tasks: 3 },
      { id: "screens", name: "Screenshots", model: "Gemini 3.8 Flash", icon: Gemini, status: "done", tools: [figma], task: "Render the store screenshots in 8 languages", cost: 0.15, elapsedSeconds: 480, tasks: 3 },
    ],
  },
  {
    id: "market",
    name: "Market analyst",
    model: "Gemini 3.8 Pro",
    icon: Gemini,
    status: "done",
    tools: [notion, slack],
    task: "Write the weekly competitor report",
    cost: 0.82,
    elapsedSeconds: 2520,
    subAgents: [
      { id: "scraper", name: "Scraper", model: "Gemini 3.8 Flash", icon: Gemini, status: "done", tools: [notion], task: "Read the changelogs of 12 competitors", cost: 0.08, elapsedSeconds: 840, tasks: 2 },
      { id: "analyst", name: "Analyst", model: "Sonnet 5.5", icon: Claude, status: "done", tools: [hubspot, notion], task: "Summarize 300 new reviews on G2", cost: 0.34, elapsedSeconds: 1380, tasks: 3 },
      { id: "editor", name: "Editor", model: "Opus 5.5", icon: Claude, status: "done", tools: [notion, slack], task: "Turn the notes into a two-page brief", cost: 0.19, elapsedSeconds: 660, tasks: 2 },
    ],
  },
];

const meta = {
  title: "Agents/Agent Fleet",
  component: AgentFleet,
  tags: ["autodocs"],
  args: {
    title: "Fleet",
    agents,
    autoPlay: false,
    cycleMs: 4500,
    live: true,
    answerLabel: "Answer",
    disabled: false,
    onSelectedChange: fn(),
    onExpandedChange: fn(),
    onOpenChange: fn(),
    onAnswer: fn(),
    onApprove: fn(),
    onReject: fn(),
    onResolve: fn(),
  },
  argTypes: {
    cycleMs: { control: { type: "range", min: 1000, max: 10000, step: 100 } },
    icon: { control: false },
    selectedId: { control: "select", options: agents.map((a) => a.id) },
  },
} satisfies Meta<typeof AgentFleet>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/components/agent-fleet-dark.mp4`): the launch lead's team is shown,
 * costs and clocks tick, then the selection moves on to the support lead. Click a sub-agent for its tasks, or Answer.
 * The wrapper reproduces the recording's taller stage so positions line up.
 */
export const Overview: Story = {
  args: { autoPlay: true },
  render: (args) => (
    <div className="flex min-h-[568px] max-w-full items-start pt-[60px]">
      <AgentFleet {...args} />
    </div>
  ),
};

/** Second lead selected: four sub-agents, the last one still queued (grey branch). */
export const SupportTeam: Story = { args: { defaultSelectedId: "support", live: false } };

/** A sub-agent's question open: Approve / Reject above its task list. */
export const Question: Story = { args: { defaultOpenId: "writer", live: false } };

/** A lead with a failed sub-agent. */
export const WithFailure: Story = { args: { defaultSelectedId: "release", live: false } };

/** Everything finished. */
export const AllDone: Story = { args: { defaultSelectedId: "market", live: false } };

/** Selection and the answer button are inert. */
export const Disabled: Story = { args: { disabled: true, live: false } };

/** `size="compact"` draws the denser cards used in dashboards (241px / 210px columns, 75px tall). */
export const Compact: Story = { args: { size: "compact", defaultSelectedId: "support", live: false } };

/** The app owns the selected lead. */
export const Controlled: Story = {
  args: { live: false },
  render: (args) => {
    const [selectedId, setSelectedId] = useState("support");
    return <AgentFleet {...args} selectedId={selectedId} onSelectedChange={setSelectedId} />;
  },
};

/** Every UI text replaced through `labels`, with Portuguese number formats. */
export const Translated: Story = {
  args: {
    defaultSelectedId: "support",
    live: false,
    locale: "pt-PT",
    currency: "EUR",
    labels: {
      leadAgents: "Agentes principais",
      subAgentsOf: (name) => `Subagentes de ${name}`,
      status: { running: "Em curso", done: "Concluído", "needs-you": "Precisa de si", queued: "Em fila", failed: "Falhou" },
      noSubAgents: "Sem subagentes",
      needYou: (n) => (n === 1 ? "1 precisa de si" : `${n} precisam de si`),
      failed: (n) => `${n} falharam`,
      allDone: (n) => `Todos os ${n} concluídos`,
      runningOf: (running, total) => `${running}/${total} em curso`,
      fleetSize: (agents, subAgents) => `${agents} ${agents === 1 ? "agente" : "agentes"} / ${subAgents} subagentes`,
      running: (n) => `${n} em curso`,
      totalSpend: (amount) => `Gasto total ${amount}`,
      tasks: (n) => `${n} ${n === 1 ? "tarefa" : "tarefas"}`,
      answer: "Responder",
      resolve: "Resolver",
      agentStatus: (name, status) => `${name}: ${status}`,
      tasksOf: (name) => `Tarefas de ${name}`,
      tasksTitle: "Tarefas",
      tasksDone: (done, total) => `${done}/${total} concluídas`,
      stepDone: "Concluída,",
      needsAnswer: "Precisa da sua resposta",
      approve: "Aprovar",
      reject: "Rejeitar",
    },
  },
};
