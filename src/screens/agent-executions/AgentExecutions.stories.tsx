import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentExecutionsScreen, type ExecJob } from "./AgentExecutionsScreen";

const jobs: ExecJob[] = [
  { id: "digest", name: "Weekly support digest", color: "#e8923a", glyph: ["111", "111", "111"], start: 16.4, duration: 9 },
  { id: "t4821", name: "Ticket #4821 · Refund request", color: "#2f7fe4", glyph: ["000", "000", "101"], start: 21.4, duration: 2, detail: { agent: "Triage agent · Claude Haiku", trigger: "Webhook", cost: "<$0.01", tokens: "1k tokens", steps: ["Read ticket", "Classify", "Route"] } },
  { id: "lookup", name: "Look up order #1043", color: "#8b5cf6", glyph: ["101", "010", "101"], start: 23.4, duration: 4.5, detail: { agent: "Research agent · Claude Sonnet", trigger: "Handoff", cost: "$0.02", tokens: "2.1k tokens", steps: ["Plan search", "Call tools", "Summarize"], handoffFrom: "Ticket #4821 · Refund request" } },
  { id: "review", name: "Review digest", color: "#e0457b", glyph: ["010", "010", "101"], start: 25.4, duration: 4 },
  { id: "t4822", name: "Ticket #4822 · Parcel missing", color: "#2f7fe4", glyph: ["000", "000", "101"], start: 26.4, duration: 2, detail: { agent: "Triage agent · Claude Haiku", trigger: "Webhook", cost: "<$0.01", tokens: "1k tokens", steps: ["Read ticket", "Classify", "Route"] } },
  { id: "refund", name: "Refund $240 · order #1043", color: "#2cb59a", glyph: ["101", "010", "101"], start: 28, needsYou: true, detail: { agent: "Billing agent · GPT-4.1", trigger: "Handoff", cost: "$0.02", tokens: "1.7k tokens", steps: ["Check policy", "Approve refund", "Issue refund"], handoffFrom: "Look up order #1043", approval: "The refund is $240 – over the $200 an agent may give on its own." } },
  { id: "carrier", name: "Carrier tracking #4822", color: "#8b5cf6", glyph: ["101", "010", "101"], start: 28.9, duration: 5.2 },
];

const meta = {
  title: "Screens/Agent Executions",
  component: AgentExecutionsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    title: "Support Ops",
    jobs,
    startTime: 24.15,
    endTime: 33,
    speed: 1.43,
    autoPlay: true,
    labels: {
      live: "Live",
      runNow: "Run now",
      now: "now",
      inSeconds: (n: number) => `in ${n}s`,
      needsYou: "Needs you",
      running: "Running",
      started: "Started",
      took: "Took",
      soFar: (s: number) => `${s}s so far`,
      trigger: "Trigger",
      cost: "Cost",
      steps: "Steps",
      handoffs: "Handoffs",
      ago: (s: number) => `${s}s ago`,
      reject: "Reject",
      approve: "Approve",
    },
    onApprove: fn(),
    onReject: fn(),
    onRunNow: fn(),
    onSelectJob: fn(),
    onSelectedIdChange: fn(),
    onCloseDetail: fn(),
    onTogglePanel: fn(),
  },
  argTypes: { jobs: { control: false }, labels: { control: false } },
} satisfies Meta<typeof AgentExecutionsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-executions-dark.mp4`): jobs stream in, one needs approval. */
export const Overview: Story = {};
/** Frozen while Look up order is running. */
export const Running: Story = { args: { autoPlay: false, startTime: 24.9 } };
/** Frozen once the refund needs you. */
export const NeedsYou: Story = { args: { autoPlay: false, startTime: 31.6 } };

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Overview: "Visão geral", Agents: "Agentes", Executions: "Execuções", Workflows: "Fluxos", Tools: "Ferramentas" },
    },
  },
};

/** The app owns which job the detail panel shows. */
export const Controlled: Story = {
  args: { autoPlay: false, startTime: 31.6 },
  render: (args) => {
    const [selectedId, setSelectedId] = useState<string | null>("lookup");
    return <AgentExecutionsScreen {...args} selectedId={selectedId} onSelectedIdChange={setSelectedId} />;
  },
};

/** Every fixed text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    startTime: 31.6,
    title: "Operações de suporte",
    labels: {
      live: "Em direto",
      runNow: "Executar agora",
      now: "agora",
      inSeconds: (n: number) => `em ${n}s`,
      needsYou: "Precisa de si",
      running: "A executar",
      started: "Início",
      took: "Duração",
      soFar: (s: number) => `${s}s até agora`,
      trigger: "Gatilho",
      cost: "Custo",
      steps: "Passos",
      handoffs: "Passagens",
      ago: (s: number) => `há ${s}s`,
      reject: "Rejeitar",
      approve: "Aprovar",
      closeTab: "Fechar separador",
      togglePanel: "Alternar painel",
    },
  },
};
