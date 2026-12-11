import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Check, Clock, Files, Globe, Percent, Workflow, Sparkles } from "lucide-react";
import { ClaudeIcon, GmailIcon, LinearIcon, NotionIcon, SlackIcon, StripeIcon } from "@/components/autonomy-dial/brandIcons";
import { AgentToolCallsScreen, type ToolCallRow } from "./AgentToolCallsScreen";

const web = <Globe className="text-[#4c9eeb]" />;
const files = <Files className="text-[#6aa6e8]" />;
const row = (id: string, time: string, tool: string, icon: React.ReactNode, input: string, status: ToolCallRow["status"], label: string, duration: string, tokens: string): ToolCallRow =>
  ({ id, time, tool, icon, input, status, statusLabel: label, duration, tokens, run: "run_8f3a2c" });

const meta = {
  title: "Screens/Agent Tool Calls",
  component: AgentToolCallsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Northwind",
    nav: [
      { items: ["Orchestrations", { label: "Runs", count: 3 }, "Agents", "Traces", "Tools"] },
      { label: "Workspace", items: ["Knowledge", "Settings"] },
    ],
    activeNav: "Agents",
    agent: { name: "Ops agent", live: "LIVE", model: "Sonnet 5.5", modelIcon: <ClaudeIcon />, icon: <Workflow />, status: "Needs you" },
    range: "Today",
    connectTool: "Connect tool",
    pauseAgent: "Pause agent",
    toolsTop: [
      { id: "web", name: "Web", icon: web, calls: "4 calls", detail: "5.9s" },
      { id: "files", name: "Files", icon: files, calls: "2 calls", detail: "300ms" },
      { id: "notion", name: "Notion", icon: <NotionIcon />, calls: "2 calls", detail: "900ms" },
      { id: "stripe", name: "Stripe", icon: <StripeIcon />, calls: "3 calls", detail: "553ms" },
    ],
    toolsBottom: [
      { id: "linear", name: "Linear", icon: <LinearIcon />, calls: "2 calls", detail: "790ms" },
      { id: "slack", name: "Slack", icon: <SlackIcon />, calls: "2 calls", detail: "Ask first", marker: "ask" },
      { id: "gmail", name: "Gmail", icon: <GmailIcon />, calls: "No calls", idle: true, marker: "off" },
    ],
    tabs: [{ id: "all", label: "Tool calls" }, { id: "failed", label: "Failed", count: 2 }],
    stats: [
      { icon: <Check />, value: "15" },
      { icon: <Percent />, value: "87%" },
      { icon: <Clock />, value: "2.3s" },
      { icon: <Sparkles />, value: "10.8K", suffix: "tokens" },
    ],
    columns: ["Time", "Tool", "Input", "Status", "Duration", "Tokens", "Run"],
    calls: [
      row("1", "09:40:58", "Web", web, 'query="commerzbank card payments declined today"', "done", "Done", "4.4s", "1.8K"),
      row("2", "09:40:22", "Slack", <SlackIcon />, 'channel="#ops" text="Card payments from DE fail since 09:12…', "needs", "Needs you", "–", "–"),
      row("3", "09:40:08", "Files", files, 'path="exports/failed-payments-2026-11-19.csv"', "done", "Done", "420ms", "2.1K"),
      row("4", "09:39:50", "Linear", <LinearIcon />, 'title="Card payments failing since 09:12" team="Pay…', "done", "Done", "820ms", "140"),
      row("5", "09:39:20", "Stripe", <StripeIcon />, 'payment_id="pi_3QK8xL2eZvKYlo2C1"', "done", "Done", "640ms", "410"),
      row("6", "09:38:55", "Stripe", <StripeIcon />, 'payment_id="pi_3QK8xL2eZvKYl"', "failed", "Failed", "380ms", "60"),
      row("7", "09:38:20", "Notion", <NotionIcon />, 'query="card declined do_not_honor" top_k=3', "done", "Done", "920ms", "1.2K"),
    ],
    onTabChange: fn(),
    onConnectTool: fn(),
    onPauseAgent: fn(),
  },
  argTypes: { nav: { control: false }, toolsTop: { control: false }, toolsBottom: { control: false }, calls: { control: false } },
} satisfies Meta<typeof AgentToolCallsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors `videos/screens/agent-tool-calls-dark.mp4`. */
export const Overview: Story = {};
/** Only failed calls. */
export const FailedOnly: Story = {
  render: (a) => <AgentToolCallsScreen {...a} tabs={[{ id: "failed", label: "Failed", count: 2 }, { id: "all", label: "Tool calls" }]} />,
};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Orchestrations: "Orquestrações", Runs: "Execuções", Agents: "Agentes", Traces: "Rastreios", Tools: "Ferramentas", Knowledge: "Conhecimento", Settings: "Definições" },
      sectionLabels: { g1: "Espaço de trabalho" },
    },
  },
};

/** The tab is owned by the app. */
export const Controlled: Story = {
  render: (a) => {
    const [tab, setTab] = useState("failed");
    return <AgentToolCallsScreen {...a} tab={tab} onTabChange={setTab} />;
  },
};

/** Portuguese text. */
export const Translated: Story = {
  args: {
    labels: { toolCalls: "Chamadas de ferramentas", noCalls: "Sem chamadas" },
    connectTool: "Ligar ferramenta",
    pauseAgent: "Pausar agente",
    range: "Hoje",
    tabs: [{ id: "all", label: "Chamadas" }, { id: "failed", label: "Falhadas", count: 2 }],
  },
};
