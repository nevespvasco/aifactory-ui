import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentSequence, type SequenceMessage, type SequenceParticipant } from "./AgentSequence";
import { GitHubGlyph } from "@/components/agent-lanes/story-icons";

const Dots = ({ color, cells }: { color: string; cells: [number, number][] }) => (
  <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden>
    {cells.map(([x, y], i) => (
      <rect key={i} x={0.500 + x * 4.500} y={0.500 + y * 4.500} width="3" height="3" rx="0.600" fill={color} />
    ))}
  </svg>
);
const all: [number, number][] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y] as [number, number]));

const participants: SequenceParticipant[] = [
  { id: "you", name: "You", icon: <Dots color="#ececee" cells={all} /> },
  { id: "lead", name: "Lead", color: "#4f7fe8", icon: <Dots color="#4f7fe8" cells={all} /> },
  { id: "researcher", name: "Researcher", color: "#a45be8", icon: <Dots color="#a45be8" cells={all} /> },
  { id: "coder", name: "Coder", color: "#2fa8d8", icon: <Dots color="#2fa8d8" cells={[[0, 0], [2, 0], [0, 1], [2, 1], [1, 2]]} /> },
  { id: "github", name: "GitHub", icon: <GitHubGlyph size={14} color="#fff" /> },
  { id: "vercel", name: "Vercel", icon: <svg width="13" height="13" viewBox="0 0 16 16" aria-hidden><path d="M8 2 15 14H1L8 2Z" fill="#fff" /></svg> },
];

// The recording shows the first seven messages; the rest continue the same run.
const messages: SequenceMessage[] = [
  { id: "m1", from: "you", to: "lead", label: "Fix the checkout crash", time: "0:00" },
  { id: "m2", from: "lead", to: "lead", label: "Plan: find, patch, preview", time: "0:02" },
  { id: "m3", from: "lead", to: "researcher", label: "Find the cause", time: "0:03", frame: "PAR" },
  { id: "m4", from: "lead", to: "coder", label: "Prepare a branch", time: "0:03", frame: "PAR" },
  { id: "m5", from: "researcher", to: "github", label: 'search_code("emptyCart")', time: "0:05", frame: "PAR" },
  { id: "m6", from: "github", to: "researcher", label: "3 matches", time: "0:06", kind: "return", frame: "PAR" },
  { id: "m7", from: "coder", to: "lead", label: "fix/empty-cart ready", time: "0:08", kind: "return", frame: "PAR" },
];

const meta = {
  title: "Agents/Agent Sequence",
  component: AgentSequence,
  tags: ["autodocs"],
  args: { title: "Fix the checkout crash", participants, messages, autoPlay: true, startDelay: 0.6, interval: 0.75, onMessageSelect: fn(), className: "mb-auto" },
} satisfies Meta<typeof AgentSequence>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-sequence-dark.mp4`). */
export const Overview: Story = {};

/** Everything revealed, no animation. */
export const Complete: Story = { args: { autoPlay: false } };

/** First four messages (recording at ~3s). */
export const Partial: Story = { args: { autoPlay: false, visibleCount: 4 } };

export const Empty: Story = { args: { autoPlay: false, visibleCount: 0 } };
