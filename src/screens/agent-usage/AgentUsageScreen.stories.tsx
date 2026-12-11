import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AlertTriangle, Gauge, TrendingUp } from "lucide-react";
import { AgentUsageScreen } from "./AgentUsageScreen";

const meta = {
  title: "Screens/Agent Usage",
  component: AgentUsageScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Fieldwork",
    nav: [
      { items: ["Thread", { label: "Inbox", count: 5 }, "Tasks", "Memory"] },
      { label: "Workspace", items: ["Schedules", "Activity", "Usage", "Permissions", "Settings"] },
    ],
    activeNav: "Usage",
    title: "Usage",
    period: "November",
    spentTitle: "Spent in November",
    spent: "€270.82",
    budgetText: "of €500",
    budgetPct: "54%",
    delta: "+€0.42 · Ingest pipeline",
    onTrack: "On track for €426 by Nov 30",
    budgetLabel: "Budget €500",
    spendLine: [[0, 6], [8, 9], [16, 14], [24, 18], [32, 22], [40, 26], [48, 30], [56, 38], [64, 46], [70, 52]],
    projection: [[100, 80]],
    xLabels: ["Nov 1", "Nov 8", "Nov 15", "Nov 23", "Nov 30"],
    stats: [{ label: "Tasks", value: "186" }, { label: "Runs", value: "1,285" }, { label: "Per task", value: "€1.46" }, { label: "Tokens", value: "48.3M" }],
    whereTitle: "Where it went",
    views: [{ value: "projects", label: "Projects" }, { value: "models", label: "Models" }],
    rows: [
      { id: "nw", name: "Northwind", color: "#e08a45", bar: 1, cost: "€118.82", share: "44%", change: "↑24%", up: true },
      { id: "pf", name: "Platform", color: "#a487e0", bar: 0.7, cost: "€82.10", share: "30%", change: "↓7%", up: false },
      { id: "ek", name: "Evalkit", color: "#4fb59a", bar: 0.39, cost: "€46.30", share: "17%", change: "↑102%", up: true },
      { id: "in", name: "Internal", color: "#7e7e86", bar: 0.2, cost: "€23.60", share: "9%", change: "↓22%", up: false },
    ],
    lookTitle: "Worth a look",
    notes: [
      { id: "scan", icon: <AlertTriangle />, title: "Competitor scan cost €18.40 yesterday", text: "4× what it usually costs – it read 212 pages instead of 40", badge: "4×", open: "Open" },
      { id: "evalkit", icon: <TrendingUp />, title: "Evalkit is up 102% on October", text: "Its evals moved to Claude Opus 5.5 on Nov 12", badge: "+102%", open: "Open" },
      { id: "nw", icon: <Gauge />, title: "Northwind has used 85% of its €140", text: "At this pace it reaches it around Nov 22", badge: "85%", open: "Open" },
    ],
    detail: {
      tab: "Northwind",
      color: "#e08a45",
      spent: "€118.82",
      of: "44% of November",
      change: "↑24% vs last month",
      dayTitle: "Day by day",
      days: [4, 6, 3, 9, 7, 12, 8, 5, 10, 6, 7, 5, 9, 11, 14, 8, 22, 12, 9],
      range: "Nov 1 – Nov 19 · €118.82",
      costTitle: "What cost the most",
      costs: [
        { name: "Competitor scan", runs: "6 runs", cost: "€31.20" },
        { name: "Ingest pipeline", runs: "41 runs", cost: "€27.80" },
        { name: "Client dashboard", runs: "18 runs", cost: "€22.60" },
        { name: "Weekly update", runs: "3 runs", cost: "€4.10" },
      ],
    },
    onViewChange: fn(),
    onSelectRow: fn(),
    onOpenNote: fn(),
    onTogglePanel: fn(),
  },
  argTypes: { nav: { control: false }, rows: { control: false }, notes: { control: false }, detail: { control: false } },
} satisfies Meta<typeof AgentUsageScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors `videos/screens/agent-usage-dark.mp4`. */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    onCloseDetail: fn(),
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Schedules: "Agendas", Activity: "Atividade", Usage: "Utilização", Permissions: "Permissões", Settings: "Definições" },
      sectionLabels: { g1: "Espaço de trabalho" },
    },
  },
};

/** The breakdown view is owned by the app. */
export const Controlled: Story = {
  render: (a) => {
    const [view, setView] = useState(a.views[1]?.value ?? a.views[0]?.value);
    return <AgentUsageScreen {...a} view={view} onViewChange={setView} />;
  },
};

/** Portuguese text. */
export const Translated: Story = {
  args: {
    labels: { spendChart: "Gasto ao longo do mês", closeTab: "Fechar separador", togglePanel: "Alternar painel" },
    title: "Utilização",
    period: "Novembro",
    spentTitle: "Gasto em novembro",
  },
};
