import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentHandoffsScreen, type HandoffEdge, type HandoffLane, type HandoffStep } from "./AgentHandoffsScreen";

const full = ["111", "111", "111"];
const g = { you: full, planner: ["000", "111", "111"], researcher: full, coder: ["101", "010", "101"], tester: full, writer: full };
const c = { you: "#ffffff", planner: "#4d8dff", researcher: "#a651f0", coder: "#14b3f0", tester: "#5fc88a", writer: "#ee3e9e" };
const lanes: HandoffLane[] = [
  { id: "you", name: "You", role: "Owner", color: c.you, glyph: g.you, glyphOpacity: 0.9 },
  { id: "planner", name: "Planner", role: "Splits the work", color: c.planner, glyph: g.planner },
  { id: "researcher", name: "Researcher", role: "Finds causes", color: c.researcher, glyph: g.researcher },
  { id: "coder", name: "Coder", role: "Writes code", color: c.coder, glyph: g.coder },
  { id: "tester", name: "Tester", role: "Runs the tests", color: c.tester, glyph: g.tester, glyphOpacity: 0.9 },
  { id: "writer", name: "Writer", role: "Docs & changelog", color: c.writer, glyph: g.writer, glyphOpacity: 0.8 },
  { id: "vercel", name: "Vercel", role: "Deploys", color: "#ffffff", glyph: g.you, icon: <svg viewBox="0 0 12 10.4" width={14.5} height={12.5} aria-hidden><path d="M6 0l6 10.4H0z" fill="currentColor" className="text-white" /></svg> },
];
const steps: HandoffStep[] = [
  { id: "start", lane: "you", kind: "start", label: "Ship the billing fix", x: 121.2, startAt: 0.2, duration: 0.7 },
  { id: "split", lane: "planner", label: "Split into tasks", x: 166.4, startAt: 1, duration: 1 },
  { id: "trace", lane: "researcher", label: "Trace the rounding bug", x: 291, startAt: 2, duration: 1.2 },
  { id: "draft", lane: "writer", label: "Draft the changelog", x: 291, startAt: 2, duration: 1.2 },
  { id: "fix", lane: "coder", label: "Fix invoice rounding", x: 415.5, startAt: 3.2, duration: 600 },
  { id: "run", lane: "tester", label: "Run the test suite", x: 541, startAt: 603.2, duration: 2 },
  { id: "update", lane: "coder", label: "Update the old tests", x: 665.5, startAt: 605.2, duration: 2 },
  { id: "rerun", lane: "tester", label: "Rerun the tests", x: 791, startAt: 607.2, duration: 2 },
  { id: "approve", lane: "you", kind: "gate", label: "Approve deploy", x: 920.6, startAt: 609.2, duration: 2 },
  { id: "publish", lane: "writer", label: "Publish the changelog", x: 980.4, startAt: 611.2, duration: 2 },
  { id: "deploy", lane: "vercel", label: "Deploy to production", x: 980.4, startAt: 611.2, duration: 2 },
  { id: "end", lane: "you", kind: "end", label: "Shipped", x: 1134.8, startAt: 613.2, duration: 2 },
];
const edges: HandoffEdge[] = [
  { from: "start", to: "split", bendX: 144.2 },
  { from: "split", to: "trace", bendX: 267.1 },
  { from: "split", to: "draft", bendX: 267.1 },
  { from: "trace", to: "fix", bendX: 391.6 },
  { from: "fix", to: "run", bendX: 517.1 },
  { from: "run", to: "update", bendX: 641.6 },
  { from: "update", to: "rerun", bendX: 767.1 },
  { from: "rerun", to: "approve", bendX: 895.1 },
  { from: "draft", to: "approve", bendX: 866.9 },
  { from: "approve", to: "publish", bendX: 955.6 },
  { from: "approve", to: "deploy", bendX: 955.6 },
  { from: "publish", to: "end", bendX: 1105.8 },
  { from: "deploy", to: "end", bendX: 1105.8 },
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
      { id: "w", from: { name: "Planner", color: c.planner, glyph: g.planner }, to: { name: "Writer", color: c.writer, glyph: g.writer, glyphOpacity: 0.8 }, what: "2 tasks", state: "In progress", stateTone: "live", at: "14:02:26", appearAt: 2.1 },
      { id: "r", from: { name: "Planner", color: c.planner, glyph: g.planner }, to: { name: "Researcher", color: c.researcher, glyph: g.researcher }, what: "2 tasks", state: "In progress", stateTone: "live", at: "14:02:26", appearAt: 2.1 },
      { id: "p", from: { name: "You", color: c.you, glyph: g.you, glyphOpacity: 0.9 }, to: { name: "Planner", color: c.planner, glyph: g.planner }, what: "The request", state: "Handed over", stateTone: "done", at: "14:02:12", appearAt: 1.1 },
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
