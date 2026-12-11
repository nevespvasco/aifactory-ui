import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentOverlapMap, type AgentOverlap, type OverlapAgent } from "./AgentOverlapMap";
import { ClaudeGlyph, GeminiGlyph, OpenAIGlyph } from "@/components/agent-lanes/story-icons";

const Dots = ({ color, cells }: { color: string; cells: [number, number][] }) => (
  <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden>
    {cells.map(([x, y], i) => (
      <rect key={i} x={0.500 + x * 4.500} y={0.500 + y * 4.500} width="3" height="3" rx="0.600" fill={color} />
    ))}
  </svg>
);
const all: [number, number][] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y] as [number, number]));
const claude = <ClaudeGlyph size={14} />;
const codex = <OpenAIGlyph size={14} />;
const gemini = <GeminiGlyph size={13} />;

const agents: OverlapAgent[] = [
  { id: "lena", name: "Lena", side: "left", tool: "Codex", toolIcon: codex, icon: <Dots color="#a05be0" cells={all.filter(([x, y]) => !(x === 1 && y === 1))} /> },
  { id: "priya", name: "Priya", side: "left", tool: "Claude Code", toolIcon: claude, icon: <Dots color="#4f86f0" cells={[[1, 0], [0, 1], [2, 1], [0, 2], [1, 2], [2, 2]]} /> },
  { id: "ava", name: "Ava", fullName: "Ava Chen", task: "Design tokens", side: "left", tool: "Claude Code", toolIcon: claude, icon: <Dots color="#d6457f" cells={[[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]} /> },
  { id: "elif", name: "Elif", side: "left", tool: "Gemini CLI", toolIcon: gemini, icon: <Dots color="#9a55e8" cells={[[0, 0], [2, 0], [0, 2], [1, 2], [2, 2]]} /> },
  { id: "sam-l", name: "Sam", side: "left", tool: "Claude Code", toolIcon: claude, icon: <Dots color="#4fae6c" cells={[[0, 1], [1, 1], [2, 1], [0, 2], [2, 2]]} /> },
  { id: "marco", name: "Marco", side: "right", tool: "Gemini CLI", toolIcon: gemini, icon: <Dots color="#e8873a" cells={[[0, 0], [1, 0], [2, 0], [1, 1], [1, 2]]} /> },
  { id: "sam-r", name: "Sam", side: "right", tool: "Codex", toolIcon: codex, icon: <Dots color="#2f9fe0" cells={[[0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]} /> },
  { id: "tom", name: "Tom", side: "right", tool: "Claude Code", toolIcon: claude, icon: <Dots color="#2f9fe0" cells={[[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]} /> },
  { id: "noah", name: "Noah", side: "right", tool: "Codex", toolIcon: codex, icon: <Dots color="#4f86f0" cells={[[0, 0], [1, 0], [2, 0], [0, 2], [1, 2], [2, 2]]} /> },
];

const overlaps: AgentOverlap[] = [
  { id: "o1", label: "Same files", severity: "decision", agents: ["lena", "marco", "sam-r"] },
  { id: "o2", label: "Out of sync", severity: "heads-up", agents: ["priya", "marco"] },
  { id: "o3", label: "Contradicts", severity: "decision", agents: ["lena", "priya"] },
  { id: "o4", label: "Contradicts", severity: "decision", agents: ["elif", "marco"] },
  { id: "o5", label: "Same files", severity: "minor", agents: ["ava", "sam-r"], detail: "Sam\u2019s and Ava\u2019s agents both touched tokens/colors.css" },
  { id: "o6", label: "Same files", severity: "minor", agents: ["ava", "tom"], detail: "Tom\u2019s and Ava\u2019s agents both changed tailwind.config.ts" },
  { id: "o7", label: "Same work", severity: "heads-up", agents: ["priya", "sam-l"] },
  { id: "o8", label: "Same work", severity: "heads-up", agents: ["elif", "noah"] },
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
    inSyncIcon: <Dots color="#77777c" cells={all} />,
    animate: true,
    onOverlapSelect: fn(),
    onAgentSelect: fn(),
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

/** Ava selected (reference screenshot): her card with the task and what overlaps, her links dashed, everything unrelated receding. */
export const DetailOpen: Story = {
  args: { animate: false, selectedAgent: "ava", onSelectedAgentChange: fn() },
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
      overlap: (label, names) => `${label}: ${names.join(", ")}`,
      close: "Fechar",
    },
  },
};
