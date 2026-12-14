import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CriticalPath, type CriticalPathAgent, type CriticalPathEdge, type CriticalPathSpan } from "./CriticalPath";
import { ClaudeIcon, GeminiIcon, GitHubIcon, GlobeIcon, LinearIcon, NotionIcon, OpenAIIcon, TerminalIcon } from "./story-icons";

const claude = <ClaudeIcon />;
const gemini = <GeminiIcon />;
const openai = <OpenAIIcon />;

const agents: CriticalPathAgent[] = [
  { id: "planner", name: "Planner", color: "#4d8dffd9", lightColor: "#0060e2c7", pattern: "000111111", model: claude, modelLabel: "Opus 5.5" },
  { id: "researcher", name: "Researcher", color: "#a651f0d9", pattern: "111111101", model: gemini, modelLabel: "Gemini 3 Pro" },
  { id: "coder", name: "Coder", color: "#14a096d9", pattern: "101101010", model: claude, modelLabel: "Sonnet 5" },
  { id: "linter", name: "Linter", color: "#ee3e9ecc", pattern: "111111111", model: openai, modelLabel: "GPT-5 nano" },
  { id: "tests", name: "Test Runner", color: "#de8714e0", pattern: "101111010", model: openai, modelLabel: "GPT-5 mini" },
  { id: "writer", name: "Writer", color: "#5e6ad2d9", pattern: "111000111", model: openai, modelLabel: "GPT-5 mini" },
  { id: "translator", name: "Translator", color: "#5fbe78e6", pattern: "010101101", model: gemini, modelLabel: "Gemini 3 Pro" },
  { id: "screenshot", name: "Screenshot Bot", color: "#a651f0d9", pattern: "101010111", model: claude, modelLabel: "Haiku 5" },
  { id: "reviewer", name: "Reviewer", color: "#14a096d9", pattern: "101010101", model: claude, modelLabel: "Opus 5.5" },
];

const term = <TerminalIcon />;

const spans: CriticalPathSpan[] = [
  { id: "p1", agentId: "planner", start: 0, end: 9.2, name: "plan", detail: "Split “Ship v2.4” into a code and a docs track", port: true },
  { id: "p2", agentId: "planner", start: 10, end: 14.6, kind: "tool", icon: <LinearIcon />, name: "read issue", detail: "ENG-2481 · Retries ignore the budget", port: true },
  { id: "r1", agentId: "researcher", start: 12.3, end: 23.7, kind: "tool", icon: <GitHubIcon />, name: "search_code", detail: "“retryBudget” in packages/router", port: true },
  { id: "r2", agentId: "researcher", start: 24.2, end: 29.8, kind: "tool", icon: <NotionIcon />, name: "read docs", detail: "Router docs · Retries" },
  { id: "c1", agentId: "coder", start: 26.9, end: 61.4, label: "write fix", detail: "router/retry.ts, router/budget.ts", port: true },
  { id: "c2", agentId: "coder", start: 62.08, end: 68.08, name: "update types", detail: "RetryBudget in the public types" },
  { id: "l1", agentId: "linter", start: 64.5, end: 68.7, kind: "tool", name: "lint", detail: "pnpm lint" },
  { id: "l2", agentId: "linter", start: 69.4, end: 72.2, kind: "tool", name: "format", detail: "pnpm format --check", port: true },
  { id: "t1", agentId: "tests", start: 64.8, end: 71.2, kind: "tool", icon: term, name: "type check", detail: "pnpm tsc --noEmit" },
  { id: "t2", agentId: "tests", start: 71.7, end: 96.5, kind: "tool", icon: term, label: "run tests", detail: "pnpm test router – 412 tests", port: true },
  { id: "w1", agentId: "writer", start: 12.2, end: 19, kind: "tool", icon: <NotionIcon />, name: "fetch spec", detail: "Release spec · v2.4" },
  { id: "w2", agentId: "writer", start: 20, end: 48.5, label: "draft changelog", detail: "CHANGELOG.md, docs/retries.md", port: true },
  { id: "w3", agentId: "writer", start: 49.22, end: 58.6, name: "release notes", detail: "Blog post for the release" },
  { id: "x1", agentId: "translator", start: 51.7, end: 73.7, label: "translate", detail: "Changelog into 6 languages", port: true, resizable: true },
  { id: "s1", agentId: "screenshot", start: 76.9, end: 98.1, kind: "tool", icon: <GlobeIcon />, label: "screenshots", detail: "12 screens, light and dark", port: true },
  { id: "v1", agentId: "reviewer", start: 101.25, end: 119.85, label: "review", detail: "Diff against main" },
  { id: "v2", agentId: "reviewer", start: 120.3, end: 123.5, kind: "tool", name: "merge PR", detail: "#4812 into main" },
  { id: "v3", agentId: "reviewer", start: 124.04, end: 126.14, kind: "tool", name: "post release", detail: "v2.4 on GitHub Releases" },
];

const edges: CriticalPathEdge[] = [
  { from: "p1", to: "p2", type: "seq" },
  { from: "p1", to: "r1" },
  { from: "p1", to: "r2", route: "elbow", lane: 11.8 },
  { from: "p1", to: "w1" },
  { from: "r1", to: "c1" },
  { from: "p2", to: "c1", route: "elbow", lane: 17.3 },
  { from: "p2", to: "w2", route: "elbow", lane: 17.3 },
  { from: "c1", to: "c2", type: "seq" },
  { from: "c1", to: "l1" },
  { from: "c1", to: "t1" },
  { from: "c1", to: "t2", route: "elbow", lane: 64 },
  { from: "c1", to: "s1", route: "elbow", lane: 64 },
  { from: "l1", to: "l2", type: "seq" },
  { from: "t1", to: "t2", type: "order" },
  { from: "w1", to: "w2", type: "seq" },
  { from: "w2", to: "w3", type: "seq" },
  { from: "w2", to: "x1" },
  { from: "x1", to: "s1" },
  { from: "l2", to: "v1", route: "elbow", lane: 75 },
  { from: "t2", to: "v1", route: "elbow", lane: 98.5 },
  { from: "s1", to: "v1" },
  { from: "v1", to: "v2", type: "seq" },
  { from: "v2", to: "v3", type: "seq" },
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
    scaleMax: 148.83,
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
      criticalPath: "Caminho crítico",
      subtitleStats: (n, busy, total) => `· ${n} tarefas · ${busy} de ${total}`,
      timeline: (title) => `${title} – cronologia`,
      endOf: (name) => `Fim de ${name}`,
      duration: (d) => `Duração ${d}`,
      spanTitle: (label, d, agent, status) => [label, agent, d, status].filter(Boolean).join(", "),
      slackShort: (time) => `${time} de folga`,
      onCriticalPath: "no caminho crítico",
      kind: { agent: "Chamada LLM", tool: "Chamada de ferramenta", wait: "Espera" },
      durationRow: "Duração",
      slackRow: "Folga",
      afterRow: "Depois de",
      unblocksRow: "Desbloqueia",
      slack: (time) => `Pode demorar mais ${time} sem atrasar a execução`,
      noSlack: "Nenhuma – está no caminho crítico",
      none: "Nada",
    },
  },
};

/** A span's detail card is open; the app can read and drive which one through `selectedSpan`. */
export const SpanSelected: Story = {
  args: { autoPlay: false, defaultSelectedSpan: "c1" },
};
