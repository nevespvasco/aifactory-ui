import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Sparkles } from "lucide-react";
import { AgentTree, type AgentTreeEvent, type AgentTreeNode } from "./AgentTree";
import {
  ClaudeIcon,
  FigmaIcon,
  GeminiIcon,
  GitHubIcon,
  HubSpotIcon,
  NotionIcon,
  OpenAIIcon,
  SlackIcon,
  StripeIcon,
} from "../autonomy-dial/brandIcons";

const researcher: AgentTreeNode = {
  id: "researcher", name: "Researcher", model: "Sonnet 5.5", icon: <ClaudeIcon />, status: "running",
  task: "Compare the pricing of five competitors", tools: [<NotionIcon />, <SlackIcon />], costPerSecond: 0.0039,
};
const writer: AgentTreeNode = {
  id: "writer", name: "Writer", model: "Sonnet 5.5", icon: <ClaudeIcon />, status: "running",
  task: "Write the copy for the three plans", tools: [<NotionIcon />, <FigmaIcon />], costPerSecond: 0.0033,
};
const coder: AgentTreeNode = {
  id: "coder", name: "Coder", model: "GPT-6 Sol", icon: <OpenAIIcon />, status: "running",
  task: "Build the page and wire up checkout", tools: [<GitHubIcon />, <StripeIcon />, <FigmaIcon />], costPerSecond: 0.0061,
};
const scraper: AgentTreeNode = {
  id: "scraper", name: "Scraper", model: "Gemini 3.8 Flash", icon: <GeminiIcon />, status: "running",
  task: "Read the pricing pages of Linear, Notion and three more", tools: [<NotionIcon />], costPerSecond: 0.0014,
};
const analyst: AgentTreeNode = {
  id: "analyst", name: "Analyst", model: "Sonnet 5.5", icon: <ClaudeIcon />, status: "running",
  task: "Summarize 120 G2 reviews that mention price", tools: [<HubSpotIcon />, <NotionIcon />], costPerSecond: 0.0022,
};
const tester: AgentTreeNode = {
  id: "tester", name: "Tester", model: "GPT-6 Mini", icon: <OpenAIIcon />, status: "running",
  task: "Write and run the checkout tests", tools: [<GitHubIcon />], costPerSecond: 0.0016,
};

const orchestrator: AgentTreeNode = {
  id: "orchestrator", name: "Orchestrator", model: "Opus 5.5", icon: <ClaudeIcon />, status: "running",
  task: "Launch the new pricing page by Friday", tools: [<SlackIcon />, <NotionIcon />, <GitHubIcon />],
  cost: 0.055, costPerSecond: 0.0114, seconds: 5,
};

/** The recording runs the agents' clocks at about 6.9× real time; one agent-second is 145ms. */
const at = (agentSecond: number) => Math.round((agentSecond - 5) * 145);
const events: AgentTreeEvent[] = [
  { afterMs: at(6), type: "spawn", parentId: "orchestrator", node: researcher },
  { afterMs: at(11), type: "spawn", parentId: "orchestrator", node: writer },
  { afterMs: at(14), type: "spawn", parentId: "researcher", node: scraper },
  { afterMs: at(16), type: "spawn", parentId: "orchestrator", node: coder },
  { afterMs: at(20), type: "spawn", parentId: "researcher", node: analyst },
  { afterMs: at(28), type: "spawn", parentId: "coder", node: tester },
  { afterMs: at(36), type: "update", id: "scraper", patch: { status: "done" } },
  { afterMs: at(47), type: "update", id: "writer", patch: { status: "needs-you" } },
];

/** End state of the recording as static data. */
const finished: AgentTreeNode = {
  ...orchestrator, cost: 0.52, seconds: 47,
  children: [
    {
      ...researcher, cost: 0.16, seconds: 41,
      children: [
        { ...scraper, status: "done", cost: 0.03, seconds: 22 },
        { ...analyst, cost: 0.08, seconds: 27 },
      ],
    },
    { ...writer, status: "needs-you", cost: 0.12, seconds: 36 },
    { ...coder, cost: 0.19, seconds: 31, children: [{ ...tester, cost: 0.03, seconds: 19 }] },
  ],
};

const meta = {
  title: "Agents/Agent Tree",
  component: AgentTree,
  tags: ["autodocs"],
  args: { title: "Agents", icon: <Sparkles className="fill-current" />, root: finished, live: false, clockSpeed: 1, onNeedsYouClick: fn(), onCollapsedIdsChange: fn() },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof AgentTree>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-tree-dark.mp4`): the orchestrator spawns six sub-agents while costs and clocks run. */
export const Overview: Story = {
  args: { root: orchestrator, live: true, clockSpeed: 6.9, events },
  render: (args) => (
    <div className="min-h-[550px] max-w-full">
      <AgentTree {...args} />
    </div>
  ),
};

export const Finished: Story = {};
export const Collapsed: Story = { args: { defaultCollapsedIds: ["researcher", "coder"] } };
export const SingleAgent: Story = { args: { root: orchestrator } };

/** The app owns which agents are collapsed. */
export const Controlled: Story = {
  render: (args) => {
    const [collapsedIds, setCollapsedIds] = useState<string[]>(["researcher"]);
    return <AgentTree {...args} collapsedIds={collapsedIds} onCollapsedIdsChange={setCollapsedIds} />;
  },
};

/** Every UI text replaced through `labels`, money formatted for a Portuguese locale and euros. */
export const Translated: Story = {
  args: {
    title: "Agentes",
    locale: "pt-PT",
    currency: "EUR",
    labels: {
      status: { running: "A executar", done: "Concluído", "needs-you": "Precisa de si", failed: "Falhou", queued: "Na fila" },
      card: (name, status) => `${name}, ${status}`,
      agents: (n) => `${n} ${n === 1 ? "agente" : "agentes"}`,
      running: (n) => `${n} em execução`,
      needYou: (n) => `${n} ${n === 1 ? "precisa" : "precisam"} de si`,
      seconds: (s) => `${s}s`,
      lessThan: (formatted) => `<${formatted}`,
      toggle: (open, count, name) => `${open ? "Ocultar" : "Mostrar"} ${count} subagentes de ${name}`,
    },
  },
};
