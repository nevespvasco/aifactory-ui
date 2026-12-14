import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import {
  AgentFinder,
  type FinderAgent,
  type FinderStat,
  type FinderView,
} from "./AgentFinder";

const Claude = (
  <svg
    aria-hidden
    viewBox="0 0 16 16"
    width={12}
    height={12}
    className="shrink-0"
    fill="none"
    stroke="#d97757"
    strokeWidth="1.4"
    strokeLinecap="round"
  >
    <path d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2" />
  </svg>
);
const OpenAI = (
  <svg
    aria-hidden
    viewBox="0 0 16 16"
    width={12}
    height={12}
    className="shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.2"
  >
    <path d="M8 1.6l5.1 2.9v5.9L8 13.3 2.9 10.4V4.5zM8 1.6v5.9m0 0l5.1-3M8 7.5l-5.1-3M8 7.5v5.8" />
  </svg>
);
const Gemini = (
  <svg
    aria-hidden
    viewBox="0 0 16 16"
    width={12}
    height={12}
    className="shrink-0"
    fill="#3b6cff"
  >
    <path d="M8 .8c.4 3.9 3.3 6.8 7.2 7.2-3.9.4-6.8 3.3-7.2 7.2C7.6 11.3 4.7 8.4.8 8 4.7 7.6 7.6 4.7 8 .8Z" />
  </svg>
);

const agents: FinderAgent[] = [
  {
    id: "planner",
    caption: "2 subagents, 2 documents",
    name: "Planner",
    pattern: ["000", "111", "111"],
    status: "running",
    progress: 0.4035,
    progressStep: 0.01,
    summary: "2 subagents, 2 documents",
    subagents: 2,
    model: "Claude Opus 5.5",
    modelIcon: Claude,
    tokens: 48522,
    detail:
      "Ship v2.4 – the invoice rounding fix, its changelog and the help article.",
    stats: [
      { label: "Tokens", value: 48522 },
      { label: "Cost", value: "$1.43" },
      { label: "Last active", value: "Just now" },
    ],
  },
  {
    id: "coder",
    caption: "3 subagents, 1 document",
    name: "Coder",
    pattern: ["101", "101", "010"],
    status: "running",
    progress: 0.519,
    progressStep: 0.01,
    summary: "3 subagents, 1 document",
    subagents: 3,
    model: "GPT-5.5 Codex",
    modelIcon: OpenAI,
    tokens: 127640,
    detail: "Round once per invoice instead of per line, with tests.",
    stats: [
      { label: "Tokens", value: 127640 },
      { label: "Cost", value: "$2.89" },
      { label: "Last active", value: "Just now" },
    ],
  },
  {
    id: "writer",
    caption: "2 subagents, 1 document",
    name: "Writer",
    pattern: ["111", "000", "111"],
    status: "waiting",
    summary: "2 subagents, 1 document, 1 failed tool call",
    subagents: 2,
    model: "Gemini 3 Pro",
    modelIcon: Gemini,
    tokens: 22650,
    detail:
      "The changelog entry and the help article – waiting for the two screenshots the Support Agent is taking.",
    stats: [
      { label: "Tokens", value: 22650 },
      { label: "Cost", value: "$0.340" },
      { label: "Last active", value: "12 min ago" },
    ],
  },
  {
    id: "reviewer",
    caption: "",
    name: "Reviewer",
    pattern: ["101", "010", "101"],
    status: "waiting",
    summary: "0 subagents",
    model: "Claude Opus 5.5",
    modelIcon: Claude,
    tokens: 0,
    detail: "Review PR #482 once the tests pass.",
    stats: [
      { label: "Tokens", value: 0 },
      { label: "Cost", value: "$0.00" },
      { label: "Last active", value: "12 min ago" },
    ],
  },
  {
    id: "release",
    caption: "1 subagent",
    name: "Release",
    pattern: ["111", "101", "000"],
    status: "idle",
    summary: "1 subagent",
    subagents: 1,
    model: "Claude Sonnet 5.5",
    modelIcon: Claude,
    tokens: 0,
    detail: "Deploy to staging, then production after sign-off.",
    stats: [
      { label: "Tokens", value: 0 },
      { label: "Cost", value: "$0.00" },
      { label: "Last active", value: "1 h ago" },
    ],
  },
  {
    id: "support",
    caption: "",
    name: "Support Agent",
    pattern: ["111", "111", "000"],
    status: "idle",
    summary: "0 subagents",
    model: "Gemini 3 Flash",
    modelIcon: Gemini,
    tokens: 0,
    detail: "Answer billing questions after the release.",
    stats: [
      { label: "Tokens", value: 0 },
      { label: "Cost", value: "$0.00" },
      { label: "Last active", value: "1 h ago" },
    ],
  },
];

const stats: FinderStat[] = [
  { label: "Agents", value: 15 },
  { label: "Tool calls", value: 15 },
  { label: "Failed calls", value: 1, tone: "danger" },
  { label: "Tokens", value: 267706, increment: 886 },
  { label: "Cost", value: 5.23, increment: 0.02, format: (v) => `$${v.toFixed(2)}` },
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
    tickMs: 1600,
    startDelayMs: 1600,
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
      <div className="flex min-h-[502px] w-full items-center justify-center">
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
export const ListView: Story = {
  args: { defaultView: "list", defaultSelectedId: "planner" },
};

/** Static snapshot: no pulsing, progress and counters stay put. */
export const Paused: Story = { args: { autoPlay: false } };

/** Search with no match. */
export const NoResults: Story = { args: { query: "deploy" } };

/** History buttons enabled and one agent disabled. */
export const WithHistory: Story = {
  args: {
    onBack: fn(),
    onForward: fn(),
    agents: agents.map((a) =>
      a.id === "release" ? { ...a, disabled: true } : a,
    ),
  },
};

function ControlledDemo(args: ComponentProps<typeof AgentFinder>) {
  const [view, setView] = useState<FinderView>("list");
  const [selectedId, setSelectedId] = useState<string | null>("coder");
  const [query, setQuery] = useState("");
  return (
    <AgentFinder
      {...args}
      view={view}
      onViewChange={setView}
      selectedId={selectedId}
      onSelect={setSelectedId}
      query={query}
      onQueryChange={setQuery}
    />
  );
}

/** The app owns the view, the selection and the search text. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => <ControlledDemo {...args} />,
};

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
      agentsOf: (title) => title,
      noMatch: (q) => `Nenhum agente corresponde a “${q}”.`,
      name: "Nome",
      statusColumn: "Estado",
      progress: "Progresso",
      status: (s) =>
        ({
          running: "A correr",
          waiting: "À espera",
          idle: "Inativo",
          done: "Concluído",
          failed: "Falhou",
        })[s],
      window: (title) => `${title} – Finder`,
      search: (title) => `Pesquisar em ${title}`,
      model: "Modelo",
      tokens: "Tokens",
      agentStatus: (name, status, summary) =>
        `${name}${status ? `, ${status}` : ""}${summary ? `, ${summary}` : ""}`,
      details: "Pré-visualização",
      agent: "Agente",
      thisAgent: "Este agente",
      agentSummary: (n, running) =>
        `${n} ${n === 1 ? "agente" : "agentes"}, ${running} a correr`,
      itemSummary: (n, running, shown) =>
        `${shown === undefined ? "" : `${shown} de `}${n} ${n === 1 ? "item" : "itens"}, ${running} a correr`,
    },
  },
};
