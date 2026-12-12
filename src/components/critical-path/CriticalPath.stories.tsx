import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Globe, Terminal } from "lucide-react";
import { CriticalPath, type CriticalPathAgent, type CriticalPathEdge, type CriticalPathSpan } from "./CriticalPath";
import { ClaudeIcon, GeminiIcon, GitHubIcon, LinearIcon, NotionIcon, OpenAIIcon } from "./story-icons";

const claude = <ClaudeIcon />;
const gemini = <GeminiIcon />;
const openai = <OpenAIIcon />;

const agents: CriticalPathAgent[] = [
  { id: "planner", name: "Planner", color: "#4a7fe0", pattern: "000111111", model: claude, modelLabel: "Sonnet 5" },
  { id: "researcher", name: "Researcher", color: "#9256d9", pattern: "111111101", model: gemini, modelLabel: "Gemini" },
  { id: "coder", name: "Coder", color: "#22968a", pattern: "101101010", model: claude, modelLabel: "Sonnet 5" },
  { id: "linter", name: "Linter", color: "#cf3f88", pattern: "111111111", model: openai, modelLabel: "OpenAI" },
  { id: "tests", name: "Test Runner", color: "#d98b25", pattern: "101111010", model: openai, modelLabel: "OpenAI" },
  { id: "writer", name: "Writer", color: "#5862c4", pattern: "111000111", model: openai, modelLabel: "OpenAI" },
  { id: "translator", name: "Translator", color: "#5bab70", pattern: "010101101", model: gemini, modelLabel: "Gemini" },
  { id: "screenshot", name: "Screenshot Bot", color: "#8b50d4", pattern: "101010111", model: claude, modelLabel: "Haiku 5" },
  { id: "reviewer", name: "Reviewer", color: "#22968a", pattern: "101010101", model: claude, modelLabel: "Opus 5" },
];

const term = <Terminal strokeWidth={2.5} className="!size-[9px]" />;

const spans: CriticalPathSpan[] = [
  { id: "p1", agentId: "planner", start: 0, end: 9.1, name: "plan run", detail: "ship v2.4 checklist", port: true },
  { id: "p2", agentId: "planner", start: 9.9, end: 14.7, name: "read issue", kind: "tool", icon: <LinearIcon />, port: true },
  { id: "r1", agentId: "researcher", start: 12.3, end: 23.6, kind: "tool", icon: <GitHubIcon />, name: "search_code", port: true },
  { id: "r2", agentId: "researcher", start: 24.2, end: 30, kind: "tool", icon: <NotionIcon />, name: "read notes" },
  { id: "c1", agentId: "coder", start: 27, end: 61.3, label: "write fix", detail: "router/retry.ts, router/budget.ts", port: true },
  { id: "c2", agentId: "coder", start: 62, end: 68, kind: "wait", name: "update types" },
  { id: "l1", agentId: "linter", start: 64.5, end: 68.8, kind: "tool", name: "lint" },
  { id: "l2", agentId: "linter", start: 69.3, end: 72.3, kind: "tool", name: "type check", port: true },
  { id: "t1", agentId: "tests", start: 64.8, end: 71.3, kind: "tool", icon: term, name: "build" },
  { id: "t2", agentId: "tests", start: 71.8, end: 96.5, kind: "tool", icon: term, label: "run tests", port: true },
  { id: "w1", agentId: "writer", start: 12.3, end: 19, kind: "tool", icon: <NotionIcon />, name: "read changelog" },
  { id: "w2", agentId: "writer", start: 20, end: 48.5, label: "draft changelog", port: true },
  { id: "w3", agentId: "writer", start: 49.3, end: 58.7, kind: "wait", name: "hand-off" },
  { id: "x1", agentId: "translator", start: 51.5, end: 73.4, label: "translate", port: true, resizable: true },
  { id: "s1", agentId: "screenshot", start: 76.5, end: 98.9, kind: "tool", icon: <Globe />, label: "screenshots", port: true },
  { id: "v1", agentId: "reviewer", start: 101.3, end: 120.3, label: "review", detail: "diff against main" },
  { id: "v2", agentId: "reviewer", start: 120.8, end: 123.7, kind: "tool", name: "post comments" },
  { id: "v3", agentId: "reviewer", start: 124.1, end: 126, kind: "tool", name: "approve" },
];

const edges: CriticalPathEdge[] = [
  // same-row continuations
  ...(
    [
      ["p1", "p2"],
      ["r1", "r2"],
      ["c1", "c2"],
      ["l1", "l2"],
      ["t1", "t2"],
      ["w1", "w2"],
      ["w2", "w3"],
      ["v1", "v2"],
      ["v2", "v3"],
    ] as const
  ).map(([from, to]) => ({ from, to, type: "seq" as const })),
  // hand-offs
  { from: "p2", to: "r1", lane: 11.9 },
  { from: "p2", to: "w1", lane: 14.4 },
  { from: "p2", to: "c1", route: "elbow", lane: 17, fromPort: true },
  { from: "p2", to: "w2", route: "elbow", lane: 17, fromPort: true },
  { from: "r2", to: "c1", lane: 29.2 },
  { from: "c2", to: "l1", lane: 66.4 },
  { from: "l1", to: "t1", lane: 67 },
  { from: "c2", to: "s1", route: "elbow", lane: 64.1 },
  { from: "w3", to: "x1", lane: 54.1 },
  { from: "x1", to: "s1", lane: 78.7, fromPort: true },
  { from: "s1", to: "v1", lane: 103.6, fromPort: true },
  { from: "l2", to: "v1", route: "elbow", lane: 75, fromPort: true },
  { from: "t2", to: "v1", route: "elbow", lane: 98.5, fromPort: true },
];

const meta = {
  title: "Charts/Critical Path",
  component: CriticalPath,
  tags: ["autodocs"],
  args: {
    title: "Ship v2.4",
    agents,
    spans,
    edges,
    agentColumnLabel: "Agent",
    hint: "Try it: drag the end of translate to the left",
    resetLabel: "Reset",
    tickEvery: 30,
    autoPlay: true,
    onSpanChange: fn(),
    onReset: fn(),
  },
  argTypes: {
    agents: { control: false },
    spans: { control: false },
    edges: { control: false },
    subtitle: { control: "text" },
    scaleMax: { control: { type: "number", min: 60, max: 400, step: 10 } },
  },
} satisfies Meta<typeof CriticalPath>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/critical-path-dark.mp4`). */
export const Overview: Story = {};

/** Final state without the intro sweep. */
export const Static: Story = { args: { autoPlay: false } };


/** The app owns the dragged durations and learns about every resize and reset. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [durations, setDurations] = useState<Record<string, number>>({ x1: 12 });
    return <CriticalPath {...args} durations={durations} onDurationsChange={setDurations} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    title: "Lançar v2.4",
    agentColumnLabel: "Agente",
    resetLabel: "Repor",
    hint: "Experimente: arraste o fim de translate para a esquerda",
    labels: {
      subtitle: (n, busy, total) => `Caminho crítico · ${n} tarefas · ${busy} de ${total}`,
      endOf: (name) => `Fim de ${name}`,
      duration: (d) => `Duração ${d}`,
      spanTitle: (label, d) => `${label} · ${d}`,
      kind: { agent: "Chamada LLM", tool: "Chamada de ferramenta", wait: "Espera" },
      durationRow: "Duração",
      slackRow: "Folga",
      afterRow: "Depois de",
      unblocksRow: "Desbloqueia",
      slack: (time) => `Pode demorar mais ${time} sem atrasar a execução`,
      noSlack: "No caminho crítico",
      none: "Nada",
    },
  },
};

/** A span's detail card is open; the app can read and drive which one through `selectedSpan`. */
export const SpanSelected: Story = {
  args: { autoPlay: false, defaultSelectedSpan: "c1" },
};
