import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentFinder, type FinderAgent, type FinderStat, type FinderView } from "./AgentFinder";

const agents: FinderAgent[] = [
  {
    id: "planner",
    name: "Planner",
    pattern: ["000", "111", "111"],
    status: "running",
    progress: 0.37,
    progressStep: 0.016,
    detail: "Breaking the launch into tasks for the other agents",
    stats: [
      { label: "Tool calls", value: 4 },
      { label: "Failed calls", value: 0 },
      { label: "Tokens", value: 61204, increment: 640 },
    ],
  },
  {
    id: "coder",
    name: "Coder",
    pattern: ["101", "101", "010"],
    status: "running",
    progress: 0.49,
    progressStep: 0.014,
    detail: "Implementing the changes behind the release flag",
    stats: [
      { label: "Tool calls", value: 7 },
      { label: "Failed calls", value: 1, tone: "danger" },
      { label: "Tokens", value: 118340, increment: 1132 },
    ],
  },
  {
    id: "writer",
    name: "Writer",
    pattern: ["111", "000", "111"],
    status: "waiting",
    detail: "Waiting for the plan before drafting the changelog",
    stats: [
      { label: "Tool calls", value: 2 },
      { label: "Tokens", value: 38110 },
    ],
  },
  {
    id: "reviewer",
    name: "Reviewer",
    pattern: ["101", "010", "101"],
    status: "waiting",
    detail: "Waiting for the first pull request",
    stats: [
      { label: "Tool calls", value: 1 },
      { label: "Tokens", value: 21766 },
    ],
  },
  {
    id: "release",
    name: "Release",
    pattern: ["111", "101", "000"],
    status: "idle",
    detail: "Runs once the review has passed",
    stats: [
      { label: "Tool calls", value: 0 },
      { label: "Tokens", value: 9120 },
    ],
  },
  {
    id: "support",
    name: "Support Agent",
    pattern: ["111", "111", "000"],
    status: "idle",
    detail: "Answers customer questions after the launch",
    stats: [
      { label: "Tool calls", value: 1 },
      { label: "Tokens", value: 18280 },
    ],
  },
];

const stats: FinderStat[] = [
  { label: "Agents", value: 15 },
  { label: "Tool calls", value: 15 },
  { label: "Failed calls", value: 1, tone: "danger" },
  { label: "Tokens", value: 266820, increment: 1772 },
];

const meta = {
  title: "Agents/Agent Finder",
  component: AgentFinder,
  tags: ["autodocs"],
  args: {
    title: "Launch v2.4",
    subtitle: "Started today, 08:52 · running for 1 h 48 min",
    pattern: ["111", "111", "010"],
    agents,
    stats,
    statsLabel: "This run",
    autoPlay: true,
    tickMs: 1500,
    onViewChange: fn(),
    onSelect: fn(),
    onOpen: fn(),
    onQueryChange: fn(),
  },
  argTypes: {
    view: { control: "inline-radio", options: ["grid", "list"] },
    tickMs: { control: { type: "range", min: 400, max: 4000, step: 100 } },
    icon: { control: false },
  },
  // The recording's stage is 600px tall; keep the window where the recording has it.
  decorators: [
    (Story) => (
      <div className="flex min-h-[500px] w-full items-center justify-center">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AgentFinder>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-finder-dark.mp4`): two agents running, tokens counting up. */
export const Overview: Story = {};

/** An agent is selected: the inspector and the path bar follow the selection. */
export const Selected: Story = { args: { defaultSelectedId: "coder" } };

/** List view. */
export const ListView: Story = { args: { defaultView: "list", defaultSelectedId: "planner" } };

/** Static snapshot: no pulsing, progress and counters stay put. */
export const Paused: Story = { args: { autoPlay: false } };

/** Search with no match. */
export const NoResults: Story = { args: { query: "deploy" } };

/** History buttons enabled and one agent disabled. */
export const WithHistory: Story = {
  args: {
    onBack: fn(),
    onForward: fn(),
    agents: agents.map((a) => (a.id === "release" ? { ...a, disabled: true } : a)),
  },
};

function ControlledDemo(args: ComponentProps<typeof AgentFinder>) {
  const [view, setView] = useState<FinderView>("list");
  const [selectedId, setSelectedId] = useState<string | null>("coder");
  const [query, setQuery] = useState("");
  return <AgentFinder {...args} view={view} onViewChange={setView} selectedId={selectedId} onSelect={setSelectedId} query={query} onQueryChange={setQuery} />;
}

/** The app owns the view, the selection and the search text. */
export const Controlled: Story = { args: { autoPlay: false }, render: (args) => <ControlledDemo {...args} /> };

/** Portuguese UI text, numbers grouped the Portuguese way. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    defaultSelectedId: "coder",
    title: "Lançamento v2.4",
    subtitle: "Começou hoje, 08:52 · a correr há 1 h 48 min",
    statsLabel: "Esta execução",
    searchPlaceholder: "Pesquisar",
    locale: "pt-PT",
    labels: {
      back: "Voltar",
      forward: "Avançar",
      view: "Vista",
      icons: "Ícones",
      list: "Lista",
      agentsOf: (title) => `Agentes de ${title}`,
      noMatch: (q) => `Nenhum agente corresponde a “${q}”.`,
      name: "Nome",
      statusColumn: "Estado",
      progress: "Progresso",
      status: (s) => ({ running: "A correr", waiting: "À espera", idle: "Inativo", done: "Concluído", failed: "Falhou" })[s],
      agentStatus: (name, status) => `${name}${status ? `, ${status.toLowerCase()}` : ""}`,
      details: "Detalhes",
      agent: "Agente",
      thisAgent: "Este agente",
      agentSummary: (n, running) => `${n} ${n === 1 ? "agente" : "agentes"}, ${running} a correr`,
      itemSummary: (n, running, shown) => `${shown === undefined ? "" : `${shown} de `}${n} ${n === 1 ? "item" : "itens"}, ${running} a correr`,
    },
  },
};
