import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Database } from "lucide-react";
import { AgentQueue, type AgentQueueJob, type AgentQueueSample } from "./AgentQueue";
import { ClaudeGlyph, GeminiGlyph, GitHubGlyph, NotionGlyph, OpenAIGlyph, SlackGlyph } from "@/components/agent-lanes/story-icons";

const j = (title: string, duration: number, extra: Partial<AgentQueueJob> = {}): AgentQueueJob => ({ title, duration, ...extra });
const pr = j("Open PR #500", 1.1, { tone: "blue", icon: <GitHubGlyph size={11} color="#fff" /> });
const score = j("Score lead – Tailspin", 1.6);

// 96 seconds of depth history: three bursts, each following a rate-limited window.
const history: AgentQueueSample[] = Array.from({ length: 96 }, (_, i) => {
  const bump = (c: number, h: number, w: number) => h * Math.exp(-Math.pow((i - c) / w, 2) * (i < c ? 6 : 1));
  const depth = bump(4, 16, 9) + bump(23, 14, 10) + bump(48, 20, 13) + ((i * 37) % 5 === 0 ? 1.5 : 0);
  return { depth: Math.max(0, Math.round((i > 90 ? depth * 0.3 : depth) * 2) / 2), limited: (i >= 0 && i < 4) || (i >= 14 && i < 22) || (i >= 37 && i < 46) };
});

const meta = {
  title: "Agents/Agent Queue",
  component: AgentQueue,
  tags: ["autodocs"],
  args: {
    name: "agent-jobs",
    workers: [
      { id: "sonnet", name: "Sonnet 5.5", icon: <ClaudeGlyph size={14} /> },
      { id: "gpt", name: "GPT-6 Sol", icon: <OpenAIGlyph size={15} /> },
      { id: "gemini", name: "Gemini 3.8 Flash", icon: <GeminiGlyph size={13} /> },
      { id: "haiku", name: "Haiku 5", icon: <ClaudeGlyph size={14} /> },
    ],
    initialRunning: [
      { ...j("Update roadmap page", 1.3, { tone: "blue", icon: <NotionGlyph size={11} /> }), elapsed: 0.1 },
      { ...j("Embed 240 docs · 5/5", 1.6, { tone: "blue", icon: <Database className="size-[10px]" /> }), elapsed: 0.5 },
      { ...j("Embed 240 docs · 4/5", 1.5, { tone: "blue", icon: <Database className="size-[10px]" /> }), elapsed: 1.3 },
      { ...j("Draft reply – Acme VIP", 2.0, { priority: true }), elapsed: 0.5 },
    ],
    initialQueue: [pr, score],
    jobs: [
      j("Post digest to #support", 1.5, { tone: "blue", icon: <SlackGlyph size={11} /> }),
      j("Classify 12 support emails", 1.8),
      j("Summarize ticket #4964", 1.6),
      j("Draft reply – Hooli", 1.7),
      j("Extract invoice fields", 1.4),
      pr,
      score,
      j("Sync CRM contacts", 1.2, { fails: true }),
    ],
    history,
    initialDone: 131,
    initialFailed: 3,
    throughput: 77,
    waitP95: "13s",
    arrivalInterval: 0.75,
    rateLimits: [{ at: 2.9, duration: 9 }],
    autoPlay: true,
    onPausedChange: fn(),
    onConcurrencyChange: fn(),
  },
} satisfies Meta<typeof AgentQueue>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-queue-dark.mp4`): live, then rate limited at ~3s. */
export const Overview: Story = {};

/** Never rate limited. */
export const Live: Story = { args: { rateLimits: [] } };

/** Rate limited from the start: workers hold their jobs and the queue backs up. */
export const RateLimited: Story = { args: { rateLimits: [{ at: 0, duration: 30 }] } };

/** Two of four workers in use. */
export const ReducedConcurrency: Story = { args: { rateLimits: [], defaultConcurrency: 2 } };

/** Snapshot with the simulation stopped. */
export const Static: Story = { args: { autoPlay: false } };

/** Fed by the app: the panel renders this snapshot and the built-in simulation stays off. */
export const FromSnapshot: Story = {
  args: {
    snapshot: {
      queue: [{ id: "q1", job: pr, waited: 2.4 }, { id: "q2", job: score, waited: 1.1 }],
      running: [
        { id: "r1", job: j("Update roadmap page", 1.3, { tone: "blue", icon: <NotionGlyph size={11} /> }), elapsed: 0.9 },
        null,
        { id: "r3", job: j("Draft reply – Acme VIP", 2.0, { priority: true }), elapsed: 2.0, outcome: "done" },
        null,
      ],
      done: 131,
      failed: 3,
      history,
      throughput: 77,
      waitP95: "13s",
    },
  },
};

/** The app owns the paused flag and the worker count. */
export const Controlled: Story = { args: { rateLimits: [], paused: true, concurrency: 2 } };
