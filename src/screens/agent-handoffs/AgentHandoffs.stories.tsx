import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentHandoffsScreen, type HandoffEdge, type HandoffLane, type HandoffStep } from "./AgentHandoffsScreen";

const g = { you: ["111", "111", "111"], planner: ["000", "111", "111"], researcher: ["101", "111", "101"], coder: ["111", "111", "111"], tester: ["111", "101", "111"], writer: ["101", "000", "101"] };
const lanes: HandoffLane[] = [
  { id: "you", name: "You", role: "Owner", color: "#f4f4f6", glyph: g.you },
  { id: "planner", name: "Planner", role: "Splits the w…", color: "#4a7ce4", glyph: g.planner },
  { id: "researcher", name: "Researcher", role: "Finds causes", color: "#8e4ad6", glyph: g.researcher },
  { id: "coder", name: "Coder", role: "Writes code", color: "#17a1d7", glyph: g.coder },
  { id: "tester", name: "Tester", role: "Runs the tests", color: "#52b97f", glyph: g.tester },
  { id: "writer", name: "Writer", role: "Docs & cha…", color: "#e0457b", glyph: g.writer },
  { id: "vercel", name: "Vercel", role: "Deploys", color: "#ececee", glyph: g.you, icon: <svg viewBox="0 0 12 10.4" width={14} height={12} aria-hidden><path d="M6 0l6 10.4H0z" fill="#f4f4f6" /></svg> },
];
const steps: HandoffStep[] = [
  { id: "start", lane: "you", kind: "start", x: 142, startAt: 0.2, duration: 0.7 },
  { id: "split", lane: "planner", label: "Split into tasks", x: 187, startAt: 1, duration: 1 },
  { id: "trace", lane: "researcher", label: "Trace the rounding bug", x: 311, startAt: 2, duration: 1.2 },
  { id: "draft", lane: "writer", label: "Draft the changelog", x: 311, startAt: 2, duration: 1.2 },
  { id: "fix", lane: "coder", label: "Fix invoice rounding", x: 436, startAt: 3.2, duration: 600 },
  { id: "run", lane: "tester", label: "Run the test suite", x: 560, startAt: 603.2, duration: 2 },
  { id: "update", lane: "coder", label: "Update the old tests", x: 686, startAt: 605.2, duration: 2 },
  { id: "rerun", lane: "tester", label: "Rerun the tests", x: 810, startAt: 607.2, duration: 2 },
  { id: "approve", lane: "you", kind: "gate", label: "Approve deploy", x: 944, startAt: 609.2, duration: 2 },
  { id: "publish", lane: "writer", label: "Publish the changelog", x: 1000, startAt: 611.2, duration: 2 },
  { id: "deploy", lane: "vercel", label: "Deploy to production", x: 1000, startAt: 611.2, duration: 2 },
  { id: "end", lane: "you", kind: "end", x: 1155, startAt: 613.2, duration: 2 },
];
const edges: HandoffEdge[] = [
  { from: "start", to: "split", bendX: 170 },
  { from: "split", to: "trace", bendX: 296 },
  { from: "split", to: "draft", bendX: 296 },
  { from: "trace", to: "fix", bendX: 422 },
  { from: "fix", to: "run", bendX: 545 },
  { from: "run", to: "update", bendX: 670 },
  { from: "update", to: "rerun", bendX: 795 },
  { from: "rerun", to: "approve", bendX: 915 },
  { from: "draft", to: "approve", bendX: 884 },
  { from: "approve", to: "publish", bendX: 985 },
  { from: "approve", to: "deploy", bendX: 985 },
  { from: "publish", to: "end", bendX: 1128 },
  { from: "deploy", to: "end", bendX: 1128 },
];

const meta = {
  title: "Screens/Agent Handoffs",
  component: AgentHandoffsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    title: "Ship the billing fix",
    lanes,
    steps,
    edges,
    rows: [
      { id: "w", from: { name: "Planner", color: "#4a7ce4", glyph: g.planner }, to: { name: "Writer", color: "#e0457b", glyph: g.writer }, what: "2 tasks", state: "Handed over", stateTone: "done", at: "14:02:26", appearAt: 2.1 },
      { id: "r", from: { name: "Planner", color: "#4a7ce4", glyph: g.planner }, to: { name: "Researcher", color: "#8e4ad6", glyph: g.researcher }, what: "2 tasks", state: "In progress", stateTone: "live", at: "14:02:26", appearAt: 2.1 },
      { id: "p", from: { name: "You", color: "#f4f4f6", glyph: g.you }, to: { name: "Planner", color: "#4a7ce4", glyph: g.planner }, what: "The request", state: "Handed over", stateTone: "done", at: "14:02:12", appearAt: 1.1 },
    ],
    columns: { from: "From", to: "To", what: "What changed hands", state: "State", at: "At" },
    labels: { stop: "Stop run", more: "More" },
    footer: {
      promo: { tab: "New in Northwind", eyebrow: "New in Northwind", title: "Shared folders", link: "Full changelog" },
      progress: { title: "Getting started", percent: 13, status: "13% done", cta: "Great start!" },
    },
    autoPlay: true,
    onStop: fn(),
    onMore: fn(),
  },
  argTypes: { lanes: { control: false }, steps: { control: false }, edges: { control: false }, rows: { control: false }, footer: { control: false } },
} satisfies Meta<typeof AgentHandoffsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-handoffs-dark.mp4`): the plan unfolds and Fix is running. */
export const Overview: Story = {};
/** Frozen once the first hand-offs are done. */
export const Running: Story = { args: { autoPlay: false, time: 4 } };

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    autoPlay: false,
    time: 4,
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Overview: "Visão geral", Agents: "Agentes", Runs: "Execuções", Workflows: "Fluxos", Tools: "Ferramentas" },
    },
  },
};

/** Every fixed text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    time: 4,
    title: "Publicar a correção de faturação",
    columns: { from: "De", to: "Para", what: "O que mudou de mãos", state: "Estado", at: "Às" },
    labels: { stop: "Parar execução", more: "Mais" },
  },
};
