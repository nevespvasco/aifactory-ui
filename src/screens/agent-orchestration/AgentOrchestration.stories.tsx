import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { BookOpen, ChartColumn, Code, Database, FileText, Globe, Link2, Pencil, Search, ShieldCheck } from "lucide-react";
import { ClaudeIcon, GeminiIcon, OpenAIIcon } from "@/components/autonomy-dial/brandIcons";
import { AgentOrchestrationScreen, type OrchNode } from "./AgentOrchestrationScreen";

const cl = <ClaudeIcon />;
const oa = <OpenAIIcon style={{ color: "#ececee" }} />;
const gm = <GeminiIcon />;
const T = (...i: React.ReactNode[]) => i;

const nodes: OrchNode[] = [
  { id: "orch", tag: "ORCHESTRATOR", name: "Orchestrator", icon: cl, status: "running", task: "Write the Q4 market report on Eur…", tools: T(<Link2 key="a" />, <BookOpen key="b" />, <Pencil key="c" />), model: "Opus 5.5", cost: "$2.17", liveSeconds: 94, x: 516, y: 87 },
  { id: "res", tag: "RESEARCH", name: "Researcher", icon: cl, status: "done", task: "Find what each maker sold, at wha…", tools: T(<FileText key="a" />, <Globe key="b" />), model: "Sonnet 5.5", cost: "$0.41", time: "41s", x: 78, y: 222, parent: "orch" },
  { id: "ana", tag: "ANALYSIS", name: "Data analyst", icon: oa, status: "done", task: "Size the market and model its gro…", tools: T(<Database key="a" />, <Code key="b" />), model: "GPT-6 Sol", cost: "$0.62", time: "59s", x: 313, y: 222, parent: "orch" },
  { id: "wri", tag: "WRITING", name: "Writer", icon: cl, status: "needs", task: "Draft the report from the findings a…", tools: T(<FileText key="a" />, <Pencil key="b" />, <Link2 key="c" />), model: "Opus 5.5", cost: "$0.39", time: "51s", x: 527, y: 222, parent: "orch" },
  { id: "fact", tag: "REVIEW", name: "Fact-checker", icon: cl, status: "running", task: "Check every number and quote in …", tools: T(<FileText key="a" />, <Link2 key="b" />), model: "Sonnet 5.5", cost: "$0.13", liveSeconds: 23, x: 740, y: 222, parent: "orch" },
  { id: "rev", tag: "OUTPUT", name: "Reviewer", icon: cl, status: "queued", task: "Read the draft end to end and sig…", tools: T(<FileText key="a" />), model: "Opus 5.5", x: 955, y: 222, parent: "orch" },
  { id: "web", tag: "RESEARCH", name: "Web search", icon: gm, status: "done", task: "Find 2025 sales figures for the twe…", tools: T(<Globe key="a" />), model: "Gemini 3.8 Flash", cost: "$0.06", time: "12s", x: 99, y: 334, parent: "res" },
  { id: "page", tag: "RESEARCH", name: "Page reader", icon: gm, status: "done", task: "Read the 18 best sources in full an…", tools: T(<Link2 key="a" />), model: "Gemini 3.8 Flash", cost: "$0.04", time: "7.1s", x: 120, y: 444, parent: "web" },
  { id: "comp", tag: "RESEARCH", name: "Competitor scan", icon: oa, status: "done", task: "Compare price, range and channel…", tools: T(<Globe key="a" />), model: "GPT-6 Mini", cost: "$0.08", time: "36s", x: 99, y: 555, parent: "res" },
  { id: "pric", tag: "RESEARCH", name: "Pricing scraper", icon: oa, status: "done", task: "Collect list prices from the maker sites", tools: T(<Globe key="a" />), model: "GPT-6 Mini", cost: "$0.03", time: "17s", x: 99, y: 666, parent: "res" },
  { id: "fil", tag: "ANALYSIS", name: "Filings reader", icon: cl, status: "done", task: "Pull revenue and margins from se…", tools: T(<Search key="a" />, <Code key="b" />), model: "Sonnet 5.5", cost: "$0.19", time: "20s", x: 334, y: 334, parent: "ana" },
  { id: "mkt", tag: "ANALYSIS", name: "Market sizing", icon: oa, status: "done", task: "Estimate the 2025 market size for …", tools: T(<Database key="a" />, <Code key="b" />), model: "GPT-6 Mini", cost: "$0.04", time: "25s", x: 334, y: 444, parent: "ana" },
  { id: "chart", tag: "ANALYSIS", name: "Chart builder", icon: cl, status: "done", task: "Draw the six charts for the report", tools: T(<ChartColumn key="a" />), model: "Sonnet 5.5", cost: "$0.08", time: "11s", x: 334, y: 555, parent: "ana" },
  { id: "out", tag: "WRITING", name: "Outline", icon: cl, status: "done", task: "Outline six sections and the execu…", tools: T(<FileText key="a" />), model: "Sonnet 5.5", cost: "$0.05", time: "7.7s", x: 548, y: 334, parent: "wri" },
  { id: "sec", tag: "WRITING", name: "Section drafter", icon: cl, status: "queued", task: "Write sections 1–6 with a citation f…", tools: T(<FileText key="a" />, <Pencil key="b" />), model: "Sonnet 5.5", cost: "–", x: 548, y: 444, parent: "wri" },
  { id: "cl1", tag: "REVIEW", name: "Claim check", icon: oa, status: "failed", task: "Check 58 claims against their sour…", tools: T(<Globe key="a" />, <ShieldCheck key="b" />), model: "GPT-6 Mini", cost: "$0.03", time: "8.5s", x: 761, y: 334, parent: "fact" },
  { id: "cl2", tag: "REVIEW · RETRY", name: "Claim check · r…", icon: oa, status: "running", task: "Check the 17 claims that are left, w…", tools: T(<Globe key="a" />, <ShieldCheck key="b" />), model: "GPT-6 Mini", cost: "$0.01", liveSeconds: 12, x: 761, y: 444, parent: "fact" },
];

const meta = {
  title: "Screens/Agent Orchestration",
  component: AgentOrchestrationScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workflow: "Market research",
    runId: "run_8f3a2c",
    liveLabel: "LIVE",
    rootId: "orch",
    nodes,
    statusLabels: { done: "Done", running: "Running", failed: "Failed", needs: "Needs you", queued: "Queued" },
    trace: {
      tabs: [{ id: "trace", label: "Trace" }, { id: "cost", label: "Tokens & cost" }, { id: "events", label: "Events", badge: 1 }],
      header: "Agent · Call",
      axis: [{ s: 0, label: "0s" }, { s: 15, label: "15s" }, { s: 30, label: "30s" }, { s: 45, label: "45s" }, { s: 60, label: "1m" }, { s: 75, label: "1m 15s" }, { s: 90, label: "1m 30s" }, { s: 105, label: "1m 45s" }],
      rows: [
        { id: "orch", name: "Orchestrator", icon: cl, depth: 0, start: 0, duration: 94, running: true, expanded: false },
        { id: "res", name: "Researcher", icon: cl, depth: 1, start: 3, duration: 41, expanded: false },
        { id: "web", name: "Web search", icon: gm, depth: 2, start: 5, duration: 12, expanded: false },
        { id: "page", name: "Page reader", icon: gm, depth: 3, start: 17, duration: 7.1 },
        { id: "comp", name: "Competitor scan", icon: oa, depth: 2, start: 8, duration: 36 },
        { id: "pric", name: "Pricing scraper", icon: oa, depth: 3, start: 24, duration: 17 },
        { id: "ana", name: "Data analyst", icon: oa, depth: 1, start: 4, duration: 59, expanded: false },
      ],
      stats: { progress: "10/17", tokens: 578900, tokensPerSec: 300, cost: 2.17, costPerSec: 0.002, },
      runSeconds: 94,
    },
    labels: { pause: "Pause run", stop: "Stop", zoomIn: "Zoom in", zoomOut: "Zoom out", fit: "Fit to screen", center: "Center" },
    autoPlay: true,
    onPause: fn(),
    onStop: fn(),
    onCenter: fn(),
    onTabChange: fn(),
    onZoomChange: fn(),
  },
  argTypes: { nodes: { control: false }, trace: { control: false }, labels: { control: false }, statusLabels: { control: false } },
} satisfies Meta<typeof AgentOrchestrationScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-orchestration-dark.mp4`): a live run, the writer needs you. */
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
      navLabels: { Orchestrations: "Orquestrações", Runs: "Execuções", Agents: "Agentes", Traces: "Rastos", Datasets: "Conjuntos de dados", Knowledge: "Conhecimento", Settings: "Definições" },
      sectionLabels: { w: "Espaço de trabalho" },
      labels: { sidebar: "Barra lateral", toggleSidebar: "Mostrar ou ocultar a barra lateral" },
    },
    labels: { pause: "Pausar execução", stop: "Parar", zoomIn: "Aumentar", zoomOut: "Diminuir", fit: "Ajustar ao ecrã", center: "Centrar" },
    formatCost: (n: number) => `${n.toFixed(2).replace(".", ",")} €`,
    autoPlay: false,
  },
};

/** Trace tab and canvas zoom owned by the app. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [tab, setTab] = useState("cost");
    const [zoom, setZoom] = useState(90);
    return <AgentOrchestrationScreen {...args} tab={tab} onTabChange={setTab} zoom={zoom} onZoomChange={setZoom} />;
  },
};
