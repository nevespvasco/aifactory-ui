import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CircleDot, Clock, Hourglass, LayoutGrid } from "lucide-react";
import { AgentWorkloadScreen, type WorkloadAgent } from "./AgentWorkloadScreen";

const SLOTS = 48;
/** Deterministic pseudo-load: base level per agent with a daytime bump, empty after "now" (slot 23). */
function heat(seed: number, level: number, from = 0): number[] {
  return Array.from({ length: SLOTS }, (_, i) => {
    if (i > 23) return i > 26 ? -1 : 0.15 * level;
    const wave = (Math.sin((i + seed) * 1.7) + Math.sin((i * seed) / 5) + 2) / 4;
    const day = i >= 16 ? 1 : 0.45;
    return i < from ? 0.05 : Math.min(1, wave * level * day * 1.25 + 0.22);
  });
}
const glyph = (c: string) => <span className="inline-block size-3 rounded-[3px]" style={{ background: c }} />;
const agents: WorkloadAgent[] = [
  { id: "support", name: "Support agent", icon: glyph("#8a7ad6"), note: "1h at limit", heat: heat(1, 1.1), now: 91, peak: 100, peakAt: "11:00", runs: 502 },
  { id: "research", name: "Research agent", icon: glyph("#8a7ad6"), heat: heat(2, 0.5), now: 24, peak: 60, peakAt: "02:00", runs: 255 },
  { id: "code", name: "Code reviewer", icon: glyph("#3fa66b"), heat: heat(3, 0.9), now: 70, peak: 90, peakAt: "11:00", runs: 107 },
  { id: "triage", name: "Triage agent", icon: glyph("#e8b04a"), heat: heat(4, 0.8), now: 66, peak: 85, peakAt: "08:00", runs: 467 },
  { id: "billing", name: "Billing agent", icon: glyph("#d6566e"), heat: heat(5, 0.6), now: 44, peak: 70, peakAt: "00:00", runs: 72 },
  { id: "report", name: "Report writer", icon: glyph("#5b8def"), heat: heat(6, 0.3, 14), now: 2, peak: 40, peakAt: "07:00", runs: 43 },
];

const meta = {
  title: "Screens/Agent Workload",
  component: AgentWorkloadScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Northwind",
    nav: [{ items: ["Overview", "Agents", "Executions", "Workload", "Guardrails"] }],
    activeNav: "Workload",
    title: "Workload",
    todayTitle: "Today",
    today: [
      { icon: <CircleDot />, label: "Runs", value: "1,446", hint: "+12 % on yesterday" },
      { icon: <Clock />, label: "Busiest hour", value: "11:00", hint: "240 runs" },
      { icon: <Hourglass />, label: "Longest wait", value: "2m 30s", hint: "Support agent · 11:00" },
    ],
    activityTitle: "Activity",
    legend: { less: "Less", limit: "At limit" },
    hours: [{ label: "00:00", at: 0 }, { label: "06:00", at: 12 }, { label: "18:00", at: 36 }],
    nowSlot: 23,
    nowLabel: "11:50",
    summary: "1,446 runs today · 6 agents",
    expected: "Paler squares are expected",
    agentsTitle: "Agents",
    columns: { now: "Now", peak: "Peak", runs: "Runs" },
    agents,
    onTogglePanel: fn(),
  },
  argTypes: { nav: { control: false }, agents: { control: false }, today: { control: false } },
} satisfies Meta<typeof AgentWorkloadScreen>;
export default meta;
type Story = StoryObj<typeof meta>;
void LayoutGrid;

/** Mirrors `videos/screens/agent-workload-dark.mp4`. */
export const Overview: Story = {};

/** The sidebar wired to the app (navigation, search, user, translated labels) and Portuguese screen text. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Overview: "Visão geral", Agents: "Agentes", Executions: "Execuções", Workload: "Carga", Guardrails: "Limites" },
    },
    labels: { togglePanel: "Mostrar ou ocultar painel", agentLoad: (name: string) => `Carga de ${name}`, noAgents: "Sem agentes" },
  },
};
