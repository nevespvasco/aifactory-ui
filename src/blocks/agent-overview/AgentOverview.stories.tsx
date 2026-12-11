import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Activity, CalendarClock, Database, Route, Timer, Zap } from "lucide-react";
import type { ToolActivityDay, ToolActivityTool } from "@/components/tool-activity";
import type { TimeSplitSegment } from "@/components/agent-time-split";
import type { LatencyBucket } from "@/components/latency-range";
import type { TokenBudgetModel, TokenBudgetRun } from "@/components/token-budget";
import { AgentOverview } from "./AgentOverview";

/* Tool activity: rows = tools, columns = days 13..26 (levels 0-3 read from the recording). */
const tools: ToolActivityTool[] = [
  { id: "search", label: "Web search", color: "#3b9af0" },
  { id: "browser", label: "Browser", color: "#ec5fa8" },
  { id: "code", label: "Code", color: "#b57bf0" },
  { id: "files", label: "Files", color: "#25b4e8" },
  { id: "crm", label: "CRM", color: "#f08a2c" },
];
const levels = [
  [1, 3, 2, 2, 2, 2, 2, 2, 1, 3, 2, 3, 2, 0],
  [1, 3, 3, 3, 0, 3, 3, 2, 2, 2, 3, 1, 2, 0],
  [1, 3, 0, 0, 0, 0, 0, 3, 3, 0, 2, 0, 0, 0],
  [1, 0, 0, 0, 2, 2, 0, 0, 0, 3, 0, 0, 3, 0],
  [0, 0, 3, 2, 2, 2, 3, 1, 0, 0, 0, 3, 0, 0],
];
const days: ToolActivityDay[] = Array.from({ length: 14 }, (_, c) => ({ label: String(13 + c), tick: c % 4 === 1, counts: levels.map((row) => row[c] * 12) }));

const segments: TimeSplitSegment[] = [
  { id: "working", label: "Working", color: "#339aff", minutes: 24 * 60 + 28 },
  { id: "tools", label: "Tool calls", color: "#b77cf4", minutes: 6 * 60 + 12 },
  { id: "waiting", label: "Waiting on you", color: "#f65aad", minutes: 10 * 60 + 41 },
  { id: "idle", label: "Idle", color: "#edc339", minutes: 3 * 60 + 39 },
];

const models: TokenBudgetModel[] = [
  { id: "opus", label: "Opus 5.5", color: "#5fd49a", barColor: "#4f9b73" },
  { id: "gpt", label: "GPT-5", color: "#38b6f1", barColor: "#2d8dbd" },
  { id: "gemini", label: "Gemini Pro", color: "#b57bf0", barColor: "#6c4a94" },
  { id: "haiku", label: "Haiku 5.5", color: "#f0c23b", barColor: "#b08f33" },
];
const seq: [string, number][] = [
  ["gemini", 160], ["opus", 153], ["opus", 172], ["opus", 150], ["gpt", 186], ["haiku", 64], ["haiku", 94],
  ["opus", 181], ["opus", 144], ["haiku", 58], ["haiku", 114], ["opus", 211], ["opus", 217], ["opus", 308],
  ["gpt", 164], ["opus", 200], ["haiku", 131], ["gpt", 161], ["gpt", 136], ["gpt", 119], ["opus", 197],
  ["opus", 158], ["opus", 153], ["haiku", 100], ["opus", 211], ["opus", 164],
];
const runs: TokenBudgetRun[] = seq.map(([model, k], i) => ({ id: `r${i}`, model, tokens: Math.round(k * 1052) }));
const incoming: TokenBudgetRun[] = (
  [["opus", 211], ["opus", 172], ["gpt", 150], ["opus", 190], ["haiku", 88], ["opus", 228], ["gemini", 142], ["opus", 176]] as [string, number][]
).map(([model, k], i) => ({ id: `n${i}`, model, tokens: Math.round(k * 1052) }));

const raw: [number, number][] = [
  [0.9, 1.5], [0.66, 1.68], [0.75, 1.44], [0.75, 1.39], [0.75, 1.52], [0.75, 1.41], [0.76, 1.73], [0.88, 1.88],
  [0.97, 2.1], [1.0, 2.45], [1.0, 2.44], [1.0, 2.44], [0.92, 3.4], [0.91, 2.14], [0.78, 1.68], [0.75, 1.56],
  [0.8, 1.62], [0.85, 1.5], [0.8, 1.45], [0.9, 1.7], [0.85, 1.9], [0.8, 1.6],
];
const latency: LatencyBucket[] = raw.map(([low, high], i) => ({ label: String((i + 3) % 24).padStart(2, "0"), low, high }));

const meta = {
  title: "Blocks/Agent Overview",
  component: AgentOverview,
  tags: ["autodocs"],
  args: {
    toolActivity: { title: "Tool calls", icon: <Zap fill="currentColor" strokeWidth={0} />, tools, days, previousCalls: 1770, live: true, interval: 190, onAction: fn() },
    timeSplit: { title: "Time this week", icon: <Timer />, segments, activeSegmentId: "working", ticks: 60, actionLabel: "Open", onAction: fn(), animate: true, live: { intervalMs: 1500, increments: { working: 7, tools: 3 } } },
    tokenBudget: { title: "Tokens per run", icon: <Database />, limit: 250_000, models, runs, incoming, live: true, interval: 800, maxBars: 26, actionLabel: "Open", onAction: fn() },
    latency: { title: "Response time", icon: <Activity />, data: latency, threshold: 2, max: 3, windowSize: 16, autoPlay: true, interval: 2600, onOpen: fn() },
    transit: {
      title: "Customer migration",
      icon: <Route />,
      source: { name: "Postgres", detail: "prod-eu-1" },
      destination: { name: "Supabase", detail: "eu-central-1" },
      progress: 0,
      etaSeconds: 14 * 60,
      etaLabel: "ETA",
      autoPlay: true,
      timeScale: 52,
      openLabel: "Open",
      onOpen: fn(),
    },
    runWindow: {
      title: "Next run",
      icon: <CalendarClock />,
      rangeStart: "08:30",
      rangeEnd: "11:30",
      window: { start: "09:00", end: "10:00", label: "Indexer" },
      task: "Reindex search",
      now: "08:40",
      autoPlay: true,
      timeScale: 300,
      tickMinutes: 15,
      openLabel: "Open",
      onOpen: fn(),
    },
  },
  argTypes: {
    toolActivity: { control: false },
    timeSplit: { control: false },
    tokenBudget: { control: false },
    latency: { control: false },
    transit: { control: false },
    runWindow: { control: false },
  },
} satisfies Meta<typeof AgentOverview>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/agent-overview-dark.mp4`): six cards updating live. */
export const Overview: Story = {};

/** Every card frozen. */
export const Static: Story = {
  args: {
    toolActivity: { ...meta.args.toolActivity, live: false },
    timeSplit: { ...meta.args.timeSplit, animate: false, live: undefined, activeSegmentId: undefined },
    tokenBudget: { ...meta.args.tokenBudget, live: false },
    latency: { ...meta.args.latency, autoPlay: false },
    transit: { ...meta.args.transit, autoPlay: false, progress: 0.28, etaSeconds: 9 * 60 + 49 },
    runWindow: { ...meta.args.runWindow, autoPlay: false, now: "08:54" },
  },
};

/** Opt-in zoom: cards at 60% of their native width. */
export const Compact: Story = { args: { ...Static.args, scale: 0.6 } };
