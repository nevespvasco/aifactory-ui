import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentSequence, type SequenceMessage, type SequenceParticipant } from "./AgentSequence";
import { GitHubGlyph } from "@/components/agent-lanes/story-icons";

const all: [number, number][] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y] as [number, number]));

const participants: SequenceParticipant[] = [
  { id: "you", name: "You", kind: "person", description: "Asked for the fix and merges it", pixels: all },
  { id: "lead", name: "Lead", color: "#4d8dff", lightColor: "#0060e2ea", model: "Claude Opus", description: "Splits the fix into steps and hands them out", pixels: [[0, 1], [1, 1], [2, 1], [0, 2], [2, 2]], workingPixels: all },
  { id: "researcher", name: "Researcher", color: "#a651f0", model: "Claude Sonnet", description: "Finds where and why empty carts crash the checkout", pixels: all },
  { id: "coder", name: "Coder", color: "#14b3f0", model: "Claude Sonnet", description: "Writes the patch, deploys a preview and opens the pull request", pixels: [[0, 0], [2, 0], [0, 1], [2, 1], [1, 2]] },
  { id: "github", name: "GitHub", kind: "tool", description: "MCP server – code search, branches and pull requests in shop/web", icon: <GitHubGlyph size={14} color="#fff" /> },
  { id: "vercel", name: "Vercel", kind: "tool", description: "MCP server – preview deployments", icon: <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden><path d="M8 2 15 14H1L8 2Z" fill="#fff" /></svg> },
];

// The recording shows the first seven messages; the rest continue the same run.
const messages: SequenceMessage[] = [
  { id: "m1", from: "you", to: "lead", label: "Fix the checkout crash", time: "0:00", at: 0.6 },
  { id: "m2", from: "lead", to: "lead", label: "Plan: find, patch, preview", time: "0:02", at: 1.5 },
  { id: "m3", from: "lead", to: "researcher", label: "Find the cause", time: "0:03", frame: "par", at: 2.3 },
  { id: "m4", from: "lead", to: "coder", label: "Prepare a branch", time: "0:03", frame: "par", at: 3.2 },
  { id: "m5", from: "researcher", to: "github", label: 'search_code("emptyCart")', time: "0:05", frame: "par" },
  { id: "m6", from: "github", to: "researcher", label: "3 matches", time: "0:06", kind: "return", frame: "par" },
  { id: "m7", from: "coder", to: "lead", label: "fix/empty-cart ready", time: "0:08", kind: "return", frame: "par" },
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
