import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Database } from "lucide-react";
import {
  AgentQueue,
  type AgentQueueJob,
  type AgentQueueSample,
} from "./AgentQueue";
import {
  GitHubGlyph,
  NotionGlyph,
  SlackGlyph,
} from "@/components/agent-lanes/story-icons";

const Mark = ({ d, className }: { d: string; className?: string }) => (
  <svg
    className={className}
    viewBox="0 0 16 16"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.4"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden
  >
    <path d={d} />
  </svg>
);
const ClaudeGlyph = () => <Mark d="M8 2v12M2.8 5l10.4 6M2.8 11l10.4-6" />;
const OpenAIGlyph = () => (
  <Mark
    className="text-white"
    d="M8 2.5c1.9 0 3.3 1.3 3.3 3v3.4L8 10.5M8 13.5c-1.9 0-3.3-1.3-3.3-3V7.100L8 5.500"
  />
);
const GeminiGlyph = () => (
  <Mark d="M8 1.5c.5 3.9 3.1 6.5 7 7-3.9.5-6.5 3.1-7 7-.5-3.9-3.1-6.5-7-7 3.9-.5 6.5-3.1 7-7Z" />
);

const j = (
  title: string,
  duration: number,
  extra: Partial<AgentQueueJob> = {},
): AgentQueueJob => ({ title, duration, ...extra });
const pr = j("Open PR #500", 1.1, {
  tone: "blue",
  app: "GitHub",
  icon: <GitHubGlyph size={11} color="#fff" />,
});
const score = j("Score lead – Tailspin", 1.71, { app: "HubSpot" });

// 96 seconds of depth history: three bursts, each following a rate-limited window.
const depths = [
  13.5, 13.5, 13.5, 15, 16, 15.5, 15, 14.5, 12.5, 12, 11.5, 9.5, 8.5, 8, 7, 7,
  5, 4, 4.5, 3.5, 2.5, 2, 1, 0, 2.5, 4, 3, 1.5, 0, 0, 0, 0.5, 1.5, 2.5, 8, 11,
  12, 13, 14, 13, 13, 13, 10.5, 10, 10, 8.5, 7, 7, 6, 5, 4.5, 4, 3, 2, 1.5, 2,
  1.5, 3, 5, 4.5, 3, 3, 3, 3.5, 4, 4.5, 6, 11.5, 16, 16.5, 17.5, 18.5, 20, 20,
  19, 17, 16, 15.5, 14, 13, 12, 11, 10.5, 10, 9, 8.5, 7, 6.5, 5.5, 4.5, 4, 3.5,
  3, 3, 3, 2,
];
const history: AgentQueueSample[] = depths.map((depth, i) => ({
  depth,
  limited: i < 6 || (i >= 30 && i < 40) || (i >= 64 && i < 74),
}));

const meta = {
  title: "Agents/Agent Queue",
  component: AgentQueue,
  tags: ["autodocs"],
  args: {
    name: "agent-jobs",
    workers: [
      { id: "sonnet", name: "Sonnet 5.5", icon: <ClaudeGlyph /> },
      { id: "gpt", name: "GPT-6 Sol", icon: <OpenAIGlyph /> },
      { id: "gemini", name: "Gemini 3.8 Flash", icon: <GeminiGlyph /> },
      { id: "haiku", name: "Haiku 5", icon: <ClaudeGlyph /> },
      { id: "mini", name: "GPT-6 mini", icon: <OpenAIGlyph /> },
    ],
    initialRunning: [
      {
        ...j("Update roadmap page", 1.3, {
          tone: "blue",
          app: "Notion",
          icon: <NotionGlyph size={11} />,
        }),
        elapsed: 0.28,
      },
      {
        ...j("Embed 240 docs · 5/5", 1.6, {
          tone: "blue",
          icon: <Database className="size-[10px]" />,
        }),
        elapsed: 0.56,
      },
      {
        ...j("Embed 240 docs · 4/5", 1.5, {
          tone: "blue",
          icon: <Database className="size-[10px]" />,
        }),
        elapsed: 1.28,
      },
      {
        ...j("Draft reply – Acme VIP", 1.82, { priority: true, app: "Gmail" }),
        elapsed: 0.4,
      },
    ],
    initialQueue: [
      { ...pr, waited: 1.6 },
      { ...score, waited: 1.05 },
    ],
    jobs: [
      j("Post digest to #support", 1.0, {
        tone: "blue",
        app: "Slack",
        icon: <SlackGlyph size={11} />,
      }),
      j("Classify 12 support emails", 2.16, { app: "Gmail" }),
      j("Summarize ticket #4964", 2.0, { app: "Zendesk" }),
      j("Draft reply – Hooli", 1.7, { app: "Gmail" }),
      j("Extract invoice fields", 1.4),
      pr,
      score,
      j("Sync CRM contacts", 1.2, { fails: true, app: "HubSpot", attempt: 3 }),
    ],
    history,
    initialDone: 131,
    initialFailed: 3,
    throughput: 77,
    waitP95: "13s",
    defaultConcurrency: 4,
    arrivalInterval: 0.75,
    arrivalTimes: [0.14, 0.65, 1.68, 3.1],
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
export const RateLimited: Story = {
  args: { rateLimits: [{ at: 0, duration: 30 }] },
};

/** Two of four workers in use. */
export const ReducedConcurrency: Story = {
  args: { rateLimits: [], defaultConcurrency: 2 },
};

/** Snapshot with the simulation stopped. */
export const Static: Story = { args: { autoPlay: false } };

/** Fed by the app: the panel renders this snapshot and the built-in simulation stays off. */
export const FromSnapshot: Story = {
  args: {
    snapshot: {
      queue: [
        { id: "q1", job: pr, waited: 2.4 },
        { id: "q2", job: score, waited: 1.1 },
      ],
      running: [
        {
          id: "r1",
          job: j("Update roadmap page", 1.3, {
            tone: "blue",
            icon: <NotionGlyph size={11} />,
          }),
          elapsed: 0.9,
        },
        null,
        {
          id: "r3",
          job: j("Draft reply – Acme VIP", 2.0, { priority: true }),
          elapsed: 2.0,
          outcome: "done",
        },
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

/** A job's details open: what it is, how long it waited, its priority and attempt. */
export const JobDetails: Story = {
  args: { autoPlay: false, defaultSelectedJob: "Draft reply – Acme VIP" },
};

/** The app owns the paused flag and the worker count. */
export const Controlled: Story = {
  args: { rateLimits: [], paused: true, concurrency: 2 },
};
