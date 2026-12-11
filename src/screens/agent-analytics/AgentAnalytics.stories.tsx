import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CheckCircle2, Coins, Repeat2 } from "lucide-react";
import { ClaudeIcon, OpenAIIcon, GeminiIcon } from "@/components/autonomy-dial/brandIcons";
import { AgentAnalyticsScreen } from "./AgentAnalyticsScreen";

const C = { sonnet: "#0a84ff", opus: "#e8795a", gpt: "#12b5a0", gemini: "#a855f7", haiku: "#ec4899", deepseek: "#4f6bff" };
const ant = <ClaudeIcon style={{ color: "#e8795a" }} />;

const meta = {
  title: "Screens/Agent Analytics",
  component: AgentAnalyticsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    agentName: "Support Copilot",
    tabs: ["Overview", "Agents", "Models", "Runs", "Tools"],
    activeTab: "Models",
    ranges: ["Last 7d", "Last 14d", "Last 30d", "Custom"],
    range: "Last 7d",
    kpis: [
      { id: "runs", label: "Agent runs", icon: <Repeat2 />, value: "12.4k", delta: "+8%" },
      { id: "success", label: "Success rate", icon: <CheckCircle2 />, value: "94.9%", delta: "+1.3%" },
      { id: "tokens", label: "Tokens used", icon: <Coins />, value: "48.3M", delta: "+2.9M" },
      { id: "top", label: "Most used model", icon: <span />, value: <span className="inline-flex items-center gap-2">{ant}Sonnet 5.5</span> },
    ],
    chart: {
      title: "Tokens by model",
      total: "48,300,000",
      delta: "+2.9M",
      viewAll: "View all",
      yMax: 5,
      yTicks: [{ value: 5, label: "5M" }, { value: 2.5, label: "2.5M" }, { value: 0, label: "0" }],
      xLabels: ["Nov 19", "Nov 22", "Today"],
      series: [
        { id: "sonnet", name: "Sonnet 5.5", color: C.sonnet, area: true, values: [3.9, 3.85, 3.6, 3.5, 3.0, 2.9, 3.05] },
        { id: "opus", name: "Opus 5.5", color: C.opus, area: true, values: [1.45, 1.6, 2.2, 2.8, 2.65, 2.55, 2.25] },
        { id: "gpt", name: "GPT-6", color: C.gpt, area: true, values: [1.1, 1.35, 1.38, 1.72, 1.7, 1.35, 1.2] },
        { id: "gemini", name: "Gemini 3.8 Pro", color: C.gemini, values: [0.58, 0.48, 0.5, 0.45, 0.22, 0.35, 0.5] },
        { id: "haiku", name: "Haiku 5.5", color: C.haiku, values: [0.17, 0.06, 0.03, 0.11, 0.08, 0.18, 0.17] },
        { id: "deepseek", name: "DeepSeek V4", color: C.deepseek, values: [0.04, 0.02, 0.02, 0.03, 0.03, 0.04, 0.05] },
      ],
    },
    table: {
      headers: { model: "Model", runs: "Runs", tokens: "Tokens", cost: "Cost", success: "Success", lastUsed: "Last used" },
      rows: [
        { id: "sonnet", name: "Sonnet 5.5", vendor: "Anthropic", icon: ant, color: C.sonnet, runs: "6.2k", runsDelta: "+520", runsShare: 1, tokens: "21.4M", tokensDelta: "+1.9M", tokensShare: 1, cost: "$642", success: "96.2%", lastUsed: "2 mins ago" },
        { id: "opus", name: "Opus 5.5", vendor: "Anthropic", icon: ant, color: C.opus, runs: "1.9k", runsDelta: "+210", runsShare: 0.3, tokens: "14.2M", tokensDelta: "+1.1M", tokensShare: 0.66, cost: "$1.1k", success: "94.8%", lastUsed: "4 mins ago" },
        { id: "gpt", name: "GPT-6", vendor: "OpenAI", icon: <OpenAIIcon style={{ color: "#ececee" }} />, color: C.gpt, runs: "2.3k", runsDelta: "−140", runsShare: 0.37, tokens: "7.1M", tokensDelta: "−400k", tokensShare: 0.33, cost: "$213", success: "93.1%", lastUsed: "13 mins ago" },
        { id: "gemini", name: "Gemini 3.8 Pro", vendor: "Google", icon: <GeminiIcon />, color: C.gemini, runs: "1.4k", runsDelta: "+90", runsShare: 0.22, tokens: "4.3M", tokensDelta: "+300k", tokensShare: 0.2, cost: "$99", success: "91.7%", lastUsed: "21 mins ago" },
        // Haiku row is clipped at the bottom of the recording (top half of glyphs only): cost "$4.10" is the best readable; success digits are ambiguous (placeholder: unreadable in recording)
        { id: "haiku", name: "Haiku 5.5", vendor: "Anthropic", icon: ant, color: C.haiku, runs: "410", runsDelta: "+60", runsShare: 0.06, tokens: "1M", tokensDelta: "+100k", tokensShare: 0.05, cost: "$4.10", success: "88.5%", lastUsed: "1 hour ago" },
      ],
    },
    labels: { export: "Export", runs: "Runs", settings: "Settings" },
    footer: {
      promo: { tab: "New in Northwind", eyebrow: "New in Northwind", title: "Shared folders", link: "Full changelog" },
      progress: { title: "Getting started", percent: 13, status: "13% done", cta: "Great start!" },
    },
    onRangeChange: fn(),
    onTabChange: fn(),
    onAgentClick: fn(),
    onSettings: fn(),
    onExport: fn(),
    onOpenRuns: fn(),
    onViewAll: fn(),
  },
  argTypes: { kpis: { control: false }, chart: { control: false }, table: { control: false }, footer: { control: false } },
} satisfies Meta<typeof AgentAnalyticsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-analytics-dark.mp4`): the Models tab, static. */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Overview: "Visão geral", Agents: "Agentes", "Model usage": "Uso de modelos", Runs: "Execuções", Tools: "Ferramentas" },
    },
  },
};

/** The app owns the active range and tab. */
export const Controlled: Story = {
  render: (args) => {
    const [range, setRange] = useState("Last 30d");
    const [tab, setTab] = useState("Models");
    return (
      <AgentAnalyticsScreen
        {...args}
        activeRange={range}
        onRangeChange={(r) => {
          setRange(r);
          args.onRangeChange?.(r);
        }}
        tab={tab}
        onTabChange={setTab}
      />
    );
  },
};

/** Every fixed text replaced through `labels`. */
export const Translated: Story = { args: { labels: { export: "Exportar", runs: "Execuções", settings: "Definições", range: "Intervalo" } } };
