import type { Meta, StoryObj } from "@storybook/react-vite";
import { Cloud, Columns3, Server } from "lucide-react";
import { fn } from "storybook/test";
import { AgentConsensus, type ConsensusAgent, type ConsensusOption, type ConsensusRound } from "./AgentConsensus";

const agents: ConsensusAgent[] = [
  { id: "architect", name: "Architect", color: "rgb(0 96 226 / 0.78)", pattern: ["101", "101", "111"] },
  { id: "cost", name: "Cost agent", color: "#8b5cf6", pattern: ["101", "111"] },
  { id: "security", name: "Security agent", color: "#e5488e", pattern: ["111", "101"] },
  { id: "data", name: "Data agent", color: "#f08c2e", pattern: ["101", "111"] },
  { id: "ops", name: "Ops agent", color: "#14a39a", pattern: ["010", "111", "010"] },
];

const options: ConsensusOption[] = [
  { id: "clickhouse", label: "ClickHouse", detail: "column store", detailIcon: <Columns3 strokeWidth={1.5} /> },
  { id: "postgres", label: "Postgres + Timescale", detail: "self-hosted", detailIcon: <Server strokeWidth={1.5} /> },
  { id: "bigquery", label: "BigQuery", detail: "managed", detailIcon: <Cloud strokeWidth={1.5} /> },
];

const rounds: ConsensusRound[] = [
  { votes: { architect: "clickhouse", cost: "postgres", security: "postgres", data: "clickhouse", ops: "bigquery" } },
  { votes: { architect: "clickhouse", cost: "clickhouse", security: "postgres", data: "clickhouse", ops: "clickhouse" } },
];

const meta = {
  title: "Agents/Agent Consensus",
  component: AgentConsensus,
  tags: ["autodocs"],
  args: {
    title: "Consensus",
    question: "Which database for the analytics events?",
    agents,
    options,
    rounds,
    dissents: [{ agentId: "security", note: "disagrees – keeps customer events inside our own VPC" }],
    autoPlay: true,
    loop: true,
    stepMs: 900,
    holdMs: 3000,
    startAtResult: true,
    firstHoldMs: 900,
    onAgentSelect: fn(),
    onOptionSelect: fn(),
    onResolve: fn(),
  },
  argTypes: {
    stepMs: { control: { type: "range", min: 200, max: 2000, step: 50 } },
    holdMs: { control: { type: "range", min: 500, max: 6000, step: 100 } },
  },
} satisfies Meta<typeof AgentConsensus>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-consensus-dark.mp4`): round 1 splits, round 2 agrees. */
export const Overview: Story = {};

/** Final result, no animation. */
export const Agreed: Story = { args: { autoPlay: false } };

/** A single round that ends without a winner. */
export const NoConsensus: Story = { args: { autoPlay: false, rounds: [rounds[0]] } };

/** Stricter quorum: every agent has to agree. */
export const Unanimous: Story = { args: { autoPlay: false, quorum: 5 } };

/** Portuguese UI text. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    title: "Consenso",
    question: "Que base de dados para os eventos de analítica?",
    noConsensusLabel: "Sem consenso",
    consensusLabel: "Consenso",
    dissents: [{ agentId: "security", note: "discorda – mantém os eventos dos clientes na nossa VPC" }],
    labels: {
      agents: "Agentes",
      options: "Opções",
      dissentingAgents: "Agentes dissidentes",
      agentVote: (name, option) => `${name}${option ? `, votou ${option}` : ", à espera"}`,
      agree: (c, n) => `${c}/${n} concordam`,
      progress: (round, answered, n) => `Ronda ${round} · ${answered}/${n} responderam`,
      votes: (n) => `${n} ${n === 1 ? "voto" : "votos"}`,
    },
  },
};
