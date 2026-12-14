import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentOverlapMap, type AgentOverlap, type OverlapAgent } from "./AgentOverlapMap";
import { ClaudeGlyph, GeminiGlyph } from "@/components/agent-lanes/story-icons";

const claude = <ClaudeGlyph size={14} />;
const codex = (
  <svg width={14} height={14} viewBox="0 0 16 16" fill="none" aria-hidden className="text-white">
    <g stroke="currentColor" strokeWidth="1.1">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} d="M8 2.2c1.9 0 3.3 1.3 3.3 3v3.4L8 10.5" transform={`rotate(${a} 8 8)`} strokeLinecap="round" />
      ))}
    </g>
  </svg>
);
const gemini = <GeminiGlyph size={14} />;

const agents: OverlapAgent[] = [
  { id: "lena", name: "Lena", fullName: "Lena Vogel", task: "Billing emails", side: "left", tool: "Codex", toolIcon: codex, glyph: { color: "rgb(166 81 240 / 0.85)", cells: [0, 1, 2, 3, 5, 6, 7, 8] }, overlaps: ["o3", "o1"] },
  { id: "priya", name: "Priya", fullName: "Priya Nair", task: "Pricing page and plan limits", side: "left", tool: "Claude Code", toolIcon: claude, glyph: { color: "rgb(77 141 255 / 0.85)", lightColor: "#3883e8", cells: [1, 3, 4, 5, 6, 8] }, overlaps: ["o3", "o7", "o2"] },
  { id: "ava", name: "Ava", fullName: "Ava Chen", task: "Design tokens", side: "left", tool: "Claude Code", toolIcon: claude, glyph: { color: "rgb(238 62 158 / 0.78)", cells: [0, 1, 2, 4, 6, 7, 8] } },
  { id: "elif", name: "Elif", fullName: "Elif Demir", task: "Billing docs", side: "left", tool: "Gemini CLI", toolIcon: gemini, glyph: { color: "rgb(166 81 240 / 0.85)", cells: [0, 2, 6, 7, 8] }, overlaps: ["o8", "o4"] },
  { id: "sam-l", name: "Sam", fullName: "Sam Ortiz", task: "Moving checkout to the new API", side: "left", tool: "Claude Code", toolIcon: claude, glyph: { color: "rgb(95 200 138 / 0.8)", cells: [3, 4, 5, 6, 8] } },
  { id: "marco", name: "Marco", fullName: "Marco Rossi", task: "Invoice PDFs", side: "right", tool: "Gemini CLI", toolIcon: gemini, glyph: { color: "rgb(242 138 46 / 0.82)", cells: [0, 1, 2, 4, 7] } },
  { id: "sam-r", name: "Sam", fullName: "Sam Ortiz", task: "Moving checkout to the new API", side: "right", tool: "Codex", toolIcon: codex, glyph: { color: "rgb(20 179 240 / 0.8)", cells: [3, 4, 5, 6, 8] } },
  { id: "tom", name: "Tom", fullName: "Tom Becker", task: "Dashboard theming", side: "right", tool: "Claude Code", toolIcon: claude, glyph: { color: "rgb(20 179 240 / 0.8)", cells: [0, 2, 4, 6, 8] } },
  { id: "noah", name: "Noah", fullName: "Noah Kim", task: "Usage-based billing", side: "right", tool: "Codex", toolIcon: codex, glyph: { color: "rgb(77 141 255 / 0.85)", lightColor: "#3883e8", cells: [0, 1, 2, 6, 7, 8] } },
];

const overlaps: AgentOverlap[] = [
  { id: "o1", label: "Same files", severity: "decision", agents: ["lena", "marco", "sam-r"], detail: "Three agents are editing billing/invoice.ts at the same time" },
  { id: "o2", label: "Out of sync", severity: "heads-up", agents: ["priya", "marco"], detail: "Marco\u2019s agent still uses the old price IDs Priya\u2019s agent replaced this morning" },
  { id: "o3", label: "Contradicts", severity: "decision", agents: ["lena", "priya"], detail: "Priya\u2019s agent raises the Pro limit to 50 seats while Lena\u2019s keeps 25 in the emails" },
  { id: "o4", label: "Contradicts", severity: "decision", agents: ["elif", "marco"], detail: "Elif\u2019s agent rounds invoice totals per line while Marco\u2019s rounds once per invoice" },
  { id: "o5", label: "Same files", severity: "minor", agents: ["ava", "sam-r"], detail: "Sam\u2019s and Ava\u2019s agents both touched tokens/colors.css" },
  { id: "o6", label: "Same files", severity: "minor", agents: ["ava", "tom"], detail: "Tom\u2019s and Ava\u2019s agents both changed tailwind.config.ts" },
  { id: "o7", label: "Same work", severity: "heads-up", agents: ["priya", "sam-l"], detail: "Sam\u2019s and Priya\u2019s agents are both building the plan comparison table" },
  { id: "o8", label: "Same work", severity: "heads-up", agents: ["elif", "noah"], detail: "Noah\u2019s and Elif\u2019s agents are both writing the usage-based billing guide" },
];

const meta = {
  title: "Agents/Agent Overlap Map",
  component: AgentOverlapMap,
  tags: ["autodocs"],
  args: {
    title: "Agent overlaps",
    agents,
    overlaps,
    inSync: ["Jonas"],
    animate: true,
    onOverlapSelect: fn(),
    onAgentSelect: fn(),
    onSelectedAgentChange: fn(),
    onSelectedOverlapChange: fn(),
  },
  argTypes: { inSyncIcon: { control: false } },
} satisfies Meta<typeof AgentOverlapMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-overlap-map-dark.mp4`). */
export const Overview: Story = {};

/** Only the overlaps that need a decision. */
export const DecisionsOnly: Story = {
  args: { animate: false, overlaps: overlaps.filter((o) => o.severity === "decision") },
};

/** Ava selected: her card with the task and what overlaps, her links lit, everything unrelated receding. */
export const DetailOpen: Story = {
  args: { animate: false, selectedAgent: "ava", onSelectedAgentChange: fn() },
};

/** An overlap pill activated: its card with the detail, its agents lit. */
export const OverlapOpen: Story = {
  args: { animate: false, selectedOverlap: "o1" },
};

export const AllInSync: Story = {
  args: { animate: false, overlaps: [], inSync: ["Lena", "Priya", "Marco", "Jonas"] },
};

/** Every UI text replaced through `labels`, with Ava's card open. */
export const Translated: Story = {
  args: {
    animate: false,
    selectedAgent: "ava",
    title: "Sobreposições de agentes",
    inSync: ["Jonas"],
    labels: {
      severities: { decision: "Precisa de decisão", "heads-up": "Aviso", minor: "Menor" },
      inSync: (names) => (names.length === 1 ? `${names[0]} está sincronizado` : `${names.join(", ")} estão sincronizados`),
      overlap: (label, names, detail) => (detail ? `${label} \u2013 ${detail}` : `${label}: ${names.join(", ")}`),
      agent: (name, tool, n) => `${tool ? `${tool} de ${name}` : name}, ${n} ${n === 1 ? "sobreposição" : "sobreposições"}`,
      card: (name, tool) => (tool ? `${tool} de ${name}` : name),
      overlapList: "Sobreposições",
      close: "Fechar",
    },
  },
};
