import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Database, Search } from "lucide-react";
import { AgentGraph, type AgentGraphEdge, type AgentGraphNode, type AgentGraphPulse } from "./AgentGraph";
import { ClaudeGlyph, GeminiGlyph, GitHubGlyph, HubSpotGlyph, NotionGlyph, OpenAIGlyph, SlackGlyph, YouGlyph } from "./story-icons";

const nodes: AgentGraphNode[] = [
  { id: "orchestrator", kind: "orchestrator", label: "Orchestrator", sublabel: "Opus 5.5", icon: <ClaudeGlyph />, x: 378, y: 243, status: "working", activity: "Splitting the launch into four jobs", cost: 0.02 },
  { id: "researcher", kind: "agent", label: "Researcher", sublabel: "Sonnet 5.5", icon: <ClaudeGlyph />, x: 474, y: 172 },
  { id: "analyst", kind: "agent", label: "Analyst", sublabel: "Gemini 3.8 Pro", icon: <GeminiGlyph />, x: 474, y: 314 },
  { id: "coder", kind: "agent", label: "Coder", sublabel: "GPT-6 Sol", icon: <OpenAIGlyph />, x: 282, y: 314 },
  { id: "writer", kind: "agent", label: "Writer", sublabel: "Sonnet 5.5", icon: <ClaudeGlyph />, x: 282, y: 172 },
  { id: "web", kind: "tool", label: "Web search", detail: "Search API", icon: <Search color="#4fb0fe" strokeWidth={1.75} />, x: 640, y: 172 },
  { id: "notion", kind: "tool", label: "Notion", detail: "Launch workspace", icon: <NotionGlyph />, x: 474, y: 65.5, labelPosition: "top" },
  { id: "hubspot", kind: "tool", label: "HubSpot", detail: "CRM", icon: <HubSpotGlyph />, x: 643, y: 314 },
  { id: "database", kind: "tool", label: "Database", detail: "Postgres, read-only", icon: <Database color="#13b3a0" strokeWidth={1.75} />, x: 474, y: 419.5 },
  { id: "github", kind: "tool", label: "GitHub", detail: "acme/web", icon: <GitHubGlyph />, x: 214, y: 396 },
  { id: "slack", kind: "tool", label: "Slack", detail: "#pricing-launch", icon: <SlackGlyph />, x: 65, y: 172 },
  { id: "you", kind: "user", label: "You", icon: <YouGlyph />, activity: "Asked for the pricing launch", x: 210, y: 91, labelPosition: "top" },
];

const edges: AgentGraphEdge[] = [
  { id: "you-orch", from: "you", to: "orchestrator", fromSide: "right", toSide: "top" },
  { id: "you-writer", from: "you", to: "writer", fromSide: "bottom", toSide: "left", toOffset: -4 },
  { id: "orch-writer", from: "orchestrator", to: "writer", fromSide: "top", toSide: "right", fromOffset: -8 },
  { id: "orch-researcher", from: "orchestrator", to: "researcher", fromSide: "top", toSide: "left", fromOffset: 8 },
  { id: "orch-coder", from: "orchestrator", to: "coder", fromSide: "bottom", toSide: "right", fromOffset: -4 },
  { id: "orch-analyst", from: "orchestrator", to: "analyst", fromSide: "bottom", toSide: "left", fromOffset: 4 },
  { id: "writer-notion", from: "writer", to: "notion", fromSide: "top", toSide: "left" },
  { id: "researcher-notion", from: "researcher", to: "notion" },
  { id: "writer-slack", from: "writer", to: "slack", fromOffset: 4, toOffset: 4 },
  { id: "orch-slack", from: "orchestrator", to: "slack", fromSide: "left", toSide: "bottom" },
  { id: "researcher-web", from: "researcher", to: "web" },
  { id: "coder-github", from: "coder", to: "github", fromSide: "left", toSide: "top" },
  { id: "analyst-hubspot", from: "analyst", to: "hubspot" },
  { id: "analyst-database", from: "analyst", to: "database" },
];

const activity: AgentGraphPulse[] = [
  { edge: "you-orch", label: "Ship the new pricing page" },
  { edge: "orch-researcher", delay: 400, label: "Compare competitor pricing", starts: "Reading the pricing pages of five competitors" },
  { edge: "orch-coder", delay: 100, label: "Build the page and checkout", starts: "Building the pricing page on a new branch", startsDelay: 125 },
  { edge: "orch-analyst", delay: 100, label: "Pull plan usage numbers" },
  { edge: "researcher-web", delay: 100, label: "pricing linear.app" },
  { edge: "orch-writer" },
  { edge: "coder-github" },
  { edge: "researcher-web", kind: "answer" },
  { edge: "writer-notion" },
  { edge: "orch-coder", kind: "answer" },
  { edge: "analyst-database" },
  { edge: "writer-notion", kind: "answer" },
  { edge: "researcher-web" },
  { edge: "analyst-hubspot" },
  { edge: "orch-researcher", kind: "answer" },
  { edge: "researcher-notion" },
  { edge: "analyst-database", kind: "answer" },
  { edge: "writer-slack" },
  { edge: "orch-analyst", kind: "answer" },
  { edge: "analyst-hubspot", kind: "answer" },
  { edge: "orch-writer", kind: "answer" },
];

const meta = {
  title: "Agents/Agent Graph",
  component: AgentGraph,
  tags: ["autodocs"],
  args: {
    title: "Agent graph",
    nodes,
    edges,
    activity,
    autoPlay: true,
    interval: 270,
    startDelay: 1700,
    pulseDuration: 0.25,
    initialCalls: 0,
    initialCost: 0.02,
    costPerCall: 0.01,
    onNodeSelect: fn(),
    onSelectedChange: fn(),
    onPulse: fn(),
  },
  argTypes: {
    nodes: { control: false },
    edges: { control: false },
    activity: { control: false },
    icon: { control: false },
    interval: { control: { type: "range", min: 100, max: 1500, step: 10 } },
    pulseDuration: { control: { type: "range", min: 0.2, max: 2, step: 0.05 } },
  },
} satisfies Meta<typeof AgentGraph>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-graph-dark.mp4`): intro, then live calls and answers. */
export const Overview: Story = {};

/** No intro and no traffic: the resting layout. */
export const Static: Story = { args: { autoPlay: false, initialCalls: 10, initialCost: 0.12 } };

/** A run that stalls on the user and a tool that fails. */
export const NeedsYouAndFailed: Story = {
  args: {
    interval: 600,
    activity: [
      { edge: "orch-coder" },
      { edge: "coder-github" },
      { edge: "coder-github", kind: "failed", reverse: true },
      { edge: "orch-coder", kind: "failed", reverse: true },
      { edge: "you-orch", kind: "needs-you", reverse: true },
      { edge: "you-orch" },
    ],
  },
};

export const Disabled: Story = { args: { disabled: true, initialCalls: 0 } };

/** Every UI text replaced through `labels`, with Portuguese number formats. */
export const Translated: Story = {
  args: {
    title: undefined,
    autoPlay: false,
    initialCalls: 10,
    initialCost: 1234.5,
    locale: "pt-PT",
    currency: "EUR",
    labels: {
      title: "Grafo de agentes",
      agents: "agentes",
      tools: "ferramentas",
      callsPerMinute: "chamadas/min",
      cost: "Custo",
      legend: { call: "Chamada", answer: "Resposta", "needs-you": "Precisa de si", failed: "Falhou" },
    },
  },
};
