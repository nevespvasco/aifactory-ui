import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileText, Settings, Wrench } from "lucide-react";
import { AgentReleasesScreen, type MetricRow } from "./AgentReleasesScreen";

const s = (at: number, v14: string, v15: string, change?: string, tone?: "good" | "bad" | "flat") => ({ at, v14, v15, change, tone });
const metrics: MetricRow[] = [
  { id: "runs", label: "Runs", gate: "", series: [s(0, "1,843", "96"), s(2.5, "1,883", "98"), s(3.7, "1,907", "99"), s(5.5, "1,941", "101")] },
  { id: "success", label: "Success rate", gate: "≥ 93.0 %", series: [s(0, "94.1 %", "96.8 %", "+2.7 pts", "good"), s(2.5, "94.1 %", "96.4 %", "+2.3 pts", "good"), s(3.7, "94.1 %", "96.8 %", "+2.7 pts", "good"), s(5.5, "94.1 %", "96.8 %", "+2.7 pts", "good")] },
  { id: "thumbs", label: "Thumbs down", gate: "≤ 5.0 %", series: [s(0, "3.2 %", "2.6 %", "−0.7 pts", "good"), s(2.5, "3.2 %", "2.0 %", "−1.2 pts", "good"), s(3.7, "3.2 %", "2.0 %", "−1.2 pts", "good"), s(5.5, "3.2 %", "2.2 %", "−1.0 pts", "good")] },
  { id: "latency", label: "Latency, p95", gate: "≤ 8.0s", series: [s(0, "6.8s", "5.1s", "−24.4 %", "good"), s(2.5, "6.8s", "4.8s", "−29.2 %", "good"), s(3.7, "6.8s", "4.7s", "−31.6 %", "good"), s(5.5, "6.8s", "5.5s", "−19.2 %", "good")] },
  { id: "cost", label: "Cost per run", gate: "≤ $0.060", series: [s(0, "$0.042", "$0.051", "+22.0 %", "bad"), s(2.5, "$0.042", "$0.047", "+10.7 %", "bad"), s(3.7, "$0.042", "$0.054", "+28.7 %", "bad"), s(5.5, "$0.042", "$0.053", "+26.0 %", "bad")] },
  { id: "guard", label: "Guardrail catches", gate: "—", series: [s(0, "1.9 %", "1.7 %", "−0.2 pts", "flat"), s(2.5, "1.9 %", "1.2 %", "−0.7 pts", "flat"), s(3.7, "1.9 %", "1.9 %", "+0.0 pts", "flat"), s(5.5, "1.9 %", "1.1 %", "−0.8 pts", "flat")] },
];

const meta = {
  title: "Screens/Agent Releases",
  component: AgentReleasesScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    title: "Releases",
    release: {
      name: "v15 is rolling out",
      agent: "Support agent",
      stages: ["5 %", "25 %", "50 %", "All"],
      stagePercents: [5, 25, 50, 100],
      stageIndex: 0,
      nextText: (stage: string, sec: number) => `Next: ${stage} in ${sec}s`,
      nextInSeconds: 5.4,
    },
    metrics: { headers: { metric: "Metric", v14: "v14", v15: "v15", change: "Change", gate: "Gate" }, rows: metrics },
    allTitle: "All releases",
    releases: [
      { id: "v15", version: "v15", title: "Shorter answers, a newer model and an order lookup before every answer", owner: "Maya Chen", status: "rolling", statusLabel: "Rolling out · 5 %", age: "3h ago" },
      { id: "v14", version: "v14", title: "Clearer refund wording, and a person takes over after t…", owner: "Leo Park", status: "live", statusLabel: "Live", age: "2d ago" },
      { id: "v13", version: "v13", title: "Lower temperature for steadier answers", owner: "Maya Chen", status: "rolledBack", statusLabel: "Rolled back", age: "5d ago" },
      { id: "v12", version: "v12", title: "Answers in German, French and Spanish", owner: "Sam Rivera", status: "retired", statusLabel: "Retired", age: "9d ago" },
      { id: "v11", version: "v11", title: "Order status straight from the shop", owner: "Leo Park", status: "retired", statusLabel: "Retired", age: "14d ago" },
      { id: "v10", version: "v10", title: "First release – triage and answers from the help center", owner: "Sam Rivera", status: "retired", statusLabel: "Retired", age: "21d ago" },
    ],
    selectedId: "v15",
    detail: {
      tab: "Release v15",
      summary: "Shorter answers, a newer model and an order lookup before every answer",
      status: "Rolling out · 5 %",
      owner: "Maya Chen",
      ago: "3h ago",
      rolloutTitle: "Rollout",
      steps: [{ id: "5", label: "5 %" }, { id: "25", label: "25 %" }, { id: "50", label: "50 %" }, { id: "all", label: "Everyone" }],
      changedTitle: "What changed",
      changes: [
        { id: "model", icon: <Settings />, label: "Model", value: <><s className="text-muted">Claude Sonnet 5</s> → Claude Sonnet 5.5</> },
        { id: "prompt", icon: <FileText />, label: "Prompt", value: "Answers in at most four sentences" },
        { id: "tool", icon: <Wrench />, label: "New tool", value: <code className="font-mono text-[13px]">orders.lookup</code> },
      ],
      promptTitle: "Prompt",
      added: 2,
      removed: 1,
      prompt: [
        { kind: "same", text: "You are the support agent for Northwind." },
        { kind: "del", text: "Answer as completely as you can." },
        { kind: "add", text: "Answer in at most four sentences. Offer details on request." },
        { kind: "same", text: "Never promise a delivery date." },
        { kind: "add", text: "Look the order up before you answer anything about it." },
      ],
    },
    labels: { newRelease: "New release", pause: "Pause", rollBack: "Roll back", promote: (stage: string) => `Promote to ${stage}` },
    autoPlay: true,
    onPromote: fn(),
    onRollBack: fn(),
    onPause: fn(),
    onNewRelease: fn(),
    onSelectRelease: fn(),
    onSelectedChange: fn(),
    onCloseDetail: fn(),
    onToggleDetail: fn(),
  },
  argTypes: { metrics: { control: false }, releases: { control: false }, detail: { control: false }, release: { control: false }, labels: { control: false } },
} satisfies Meta<typeof AgentReleasesScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-releases-dark.mp4`): metrics move live while v15 rolls out at 5 %. */
export const Overview: Story = {};
/** Frozen. */
export const Static: Story = { args: { autoPlay: false } };

/** The sidebar wired to the app, with translated sidebar and screen text (partial `labels` merge over English). */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Overview: "Visão geral", Agents: "Agentes", Executions: "Execuções", Guardrails: "Salvaguardas", Releases: "Versões" },
      labels: { sidebar: "Barra lateral", toggleSidebar: "Mostrar ou ocultar a barra lateral" },
    },
    labels: { newRelease: "Nova versão", pause: "Pausar", rollBack: "Reverter", promote: (stage: string) => `Promover para ${stage}`, rolloutProgress: "Progresso da implementação", now: "agora", next: "A seguir", secondsAgo: (s: number) => `há ${s} s`, closeTab: "Fechar separador", togglePanel: "Mostrar ou ocultar o painel" },
    autoPlay: false,
  },
};

/** The selected release owned by the app. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [selected, setSelected] = useState("v14");
    return <AgentReleasesScreen {...args} selected={selected} onSelectedChange={setSelected} />;
  },
};
