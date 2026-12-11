import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ClaudeIcon } from "@/components/autonomy-dial/brandIcons";
import { AgentInvestigationScreen, type InvAgent, type InvGroup, type InvSpan } from "./AgentInvestigationScreen";

const agents: InvAgent[] = [
  { id: "lead", name: "Incident lead", color: "#3b82f6", text: "#6db3ff", glyph: ["111", "111", "111"], lead: true, context: [[0, 0], [1, 5], [2.4, 6], [9.1, 6], [14, 12], [18, 16], [26.3, 16]] },
  { id: "reader", name: "Code reader", color: "#14b8a6", text: "#4fd1c0", glyph: ["101", "010", "101"], slot: 1, context: [[3, 0], [9.1, 14], [11, 18]] },
  { id: "writer", name: "Fix writer", color: "#ec4899", text: "#f472b6", glyph: ["111", "000", "111"], slot: 0, context: [[17, 0], [18, 3]] },
  { id: "tracker", name: "Error tracker", color: "#a855f7", text: "#c79bf7", glyph: ["010", "111", "010"], slot: 0, context: [[3, 0], [9.1, 13], [11, 17]] },
  { id: "db", name: "Database", color: "#f59e0b", text: "#f6b45c", glyph: ["010", "101", "111"], slot: 2, context: [[3, 0], [9.1, 4], [12, 11]] },
];
const spans: InvSpan[] = [
  { id: "plan", agent: "lead", label: "Plan", start: 0, end: 2.4 },
  { id: "ss", agent: "tracker", label: "Search Sentry", start: 3.1, end: 7.6, stat: "1,284 events" },
  { id: "sc", agent: "reader", label: "Search commits", start: 3.1, end: 6.1, stat: "3 commits" },
  { id: "q", agent: "db", label: "Query", start: 3.1, end: 5.3, failed: true },
  { id: "rd", agent: "reader", label: "Read diff", start: 6.2, end: 10.2, stat: "PR #4127" },
  { id: "qa", agent: "db", label: "Query again", start: 6.1, end: 8.9, stat: "24 rows" },
  { id: "ge", agent: "tracker", label: "Group errors", start: 7.7, end: 10.7, stat: "2 groups" },
  { id: "rsl", agent: "db", label: "Read slow log", start: 9.1, end: 12.3 },
  { id: "corr", agent: "lead", label: "Correlate", start: 13.5, end: 16.3 },
  { id: "fix", agent: "writer", label: "Draft the fix", start: 17, end: 21.6 },
  { id: "dec", agent: "lead", label: "Decide", start: 22.5, end: 26.3 },
];
const groups: InvGroup[] = [
  { forkAt: 2.55, joinAt: 12.5, joinLabel: "3/3", agents: ["tracker", "reader", "db"] },
  { forkAt: 16.5, joinAt: 21.8, joinLabel: "1/1", agents: ["writer"] },
];

const meta = {
  title: "Screens/Agent Investigation",
  component: AgentInvestigationScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    title: "Latency spike",
    status: "Needs review",
    meta: ["Today, 14:02", "5 agents", "26.4s", "1 failed step"],
    runName: "Run 4291",
    agents,
    spans,
    groups,
    period: 28.1,
    runLength: 26,
    startAt: 28.1 + 9.1,
    speed: 4,
    autoPlay: true,
    labels: {
      replay: "Replay", share: "Share", pause: "Pause", play: "Play", now: "now", context: "Context", contextHint: "200k window each",
      steps: "Steps", usage: "Usage", byAgent: "By agent",
      working: (names: string[], n: number) => (n > 0 ? `${n} sub-agent${n === 1 ? "" : "s"} at work` : `${names[0]} at work`),
      running: "Running", failed: "Failed",
    },
    usage: {
      model: "Claude Opus 5.5", vendor: "Anthropic", icon: <ClaudeIcon style={{ color: "#e8795a" }} />, total: "56.0k", totalSuffix: "tokens · $0.09",
      segments: [
        { id: "in", label: "Input", value: "16.6k", share: 16.6, color: "#3b82f6" },
        { id: "cache", label: "Cached", value: "30.2k", share: 30.2, color: "#a855f7" },
        { id: "out", label: "Output", value: "9.2k", share: 9.2, color: "#ec4899" },
      ],
      byAgent: [
        { agent: "Incident lead", value: "10.0k", share: 0.62, color: "#3b82f6" },
        { agent: "Error tracker", value: "15.0k", share: 0.93, color: "#a855f7" },
        { agent: "Code reader", value: "16.0k", share: 1, color: "#14b8a6" },
        { agent: "Database", value: "9.0k", share: 0.56, color: "#f59e0b" },
        { agent: "Fix writer", value: "6.0k", share: 0.37, color: "#ec4899" },
      ],
    },
    onReplay: fn(),
    onShare: fn(),
    onPause: fn(),
  },
  argTypes: { agents: { control: false }, spans: { control: false }, groups: { control: false }, usage: { control: false }, labels: { control: false } },
} satisfies Meta<typeof AgentInvestigationScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-investigation-dark.mp4`): the run replays in a loop. */
export const Overview: Story = {};
/** Frozen mid-run, three sub-agents at work. */
export const Fanned: Story = { args: { autoPlay: false, startAt: 9.1 } };

/** The sidebar wired to the app, with translated sidebar and screen text (partial `labels` merge over English). */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Overview: "Visão geral", Agents: "Agentes", Runs: "Execuções", Workload: "Carga", Guardrails: "Salvaguardas" },
      labels: { sidebar: "Barra lateral", toggleSidebar: "Mostrar ou ocultar a barra lateral" },
    },
    labels: { replay: "Repetir", share: "Partilhar", pause: "Pausar", now: "agora", context: "Contexto", steps: "Passos", usage: "Utilização", byAgent: "Por agente", running: "A correr", failed: "Falhou", secondsAgo: (s: number) => `−${s} s` },
  },
};
