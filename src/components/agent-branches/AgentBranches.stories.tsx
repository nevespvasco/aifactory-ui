import { useState, type ComponentProps } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentBranches, type BranchAgent, type BranchFork, type BranchStep } from "./AgentBranches";

const agents: BranchAgent[] = [
  {
    id: "lead",
    name: "Report lead",
    color: "#0190fe",
    pattern: ["000", "111", "101"],
    context: [[0.5, 2000], [6.5, 7000], [33.1, 7000], [35, 14000], [38, 18000], [41, 22000], [44, 25000], [53.75, 25000], [56, 31000], [62, 36000]],
  },
  {
    id: "market",
    name: "Market research",
    color: "#a651f0",
    pattern: ["000", "111", "111"],
    context: [[8.5, 0], [14.5, 62000], [22, 112000], [25.5, 119000]],
  },
  {
    id: "competitors",
    name: "Competitors",
    color: "#13b3a0",
    pattern: ["000", "111", "111"],
    context: [[8.5, 0], [18.5, 52000], [22, 64000], [26, 73000], [29, 78000], [32.6, 81000]],
  },
  {
    id: "voice",
    name: "Customer voice",
    color: "#f28a2e",
    pattern: ["000", "111", "101"],
    context: [[8.5, 0], [13.5, 22000], [22, 49000], [23.5, 55000]],
  },
  { id: "facts", name: "Fact check", color: "#ee3e9e", pattern: ["111", "101", "000"], context: [[46, 0], [53, 38000]] },
  { id: "style", name: "Style edit", color: "#5fc88a", pattern: ["101", "000", "111"], context: [[46, 0], [50, 21000]] },
];

const steps: BranchStep[] = [
  { label: "Plan", start: 0.5, end: 6.5 },
  { label: "Write the draft", start: 35.5, end: 44 },
  { label: "Final edit", start: 56, end: 62 },
];

const forks: BranchFork[] = [
  {
    at: 7,
    mergeAt: 33.1,
    lanes: [
      {
        agentId: "market",
        steps: [
          { label: "Search", start: 8.5, end: 14.5 },
          { label: "Read 12 sources", start: 14.5, end: 22.5 },
          { label: "Sum up", start: 22.5, end: 25.5 },
        ],
      },
      {
        agentId: "competitors",
        steps: [
          { label: "Crawl 5 sites", start: 8.5, end: 18.5 },
          { label: "Compare pricing", start: 18.5, end: 28.5 },
          { label: "Sum up", start: 28.5, end: 32.6 },
        ],
      },
      {
        agentId: "voice",
        steps: [
          { label: "Query CRM", start: 8.5, end: 13.5 },
          { label: "Cluster 1,284 tickets", start: 13.5, end: 23.5 },
        ],
      },
    ],
  },
  {
    at: 44.5,
    mergeAt: 53.75,
    lanes: [
      { agentId: "facts", steps: [{ label: "Check 18 claims", start: 46, end: 53 }] },
      { agentId: "style", steps: [{ label: "Tone", start: 46, end: 50 }] },
    ],
  },
];

const meta = {
  title: "Agents/Agent Branches",
  component: AgentBranches,
  tags: ["autodocs"],
  args: {
    title: "Q4 market report",
    agents,
    leadId: "lead",
    steps,
    forks,
    duration: 64,
    startAt: 20.1,
    autoPlay: true,
    speed: 4,
    loop: true,
    pxPerSecond: 15.25,
    ticks: [15, 30, 45],
    contextWindow: 200_000,
    showContext: true,
    onPlayingChange: fn(),
    onTimeChange: fn(),
    onStepSelect: fn(),
    onComplete: fn(),
  },
  argTypes: {
    startAt: { control: { type: "range", min: 0, max: 64, step: 0.5 } },
    speed: { control: { type: "range", min: 0.5, max: 16, step: 0.5 } },
    pxPerSecond: { control: { type: "range", min: 6, max: 30, step: 0.25 } },
    playing: { control: "boolean" },
  },
  decorators: [
    (Story) => (
      <div className="h-[464px] max-w-full pt-[22.5px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AgentBranches>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-branches-dark.mp4`): the run plays from 0:19 at 4x. */
export const Overview: Story = {};

/** Paused while three sub-agents are at work. */
export const Paused: Story = { args: { autoPlay: false, startAt: 26.2 } };

/** Paused after the second fan-out (fact check and style edit) has merged. */
export const Merged: Story = { args: { autoPlay: false, startAt: 58 } };

/** Single run from the start, without the previous run on the left and without the context panel. */
export const SingleRun: Story = { args: { loop: false, startAt: 0, showContext: false } };

function ControlledDemo(args: ComponentProps<typeof AgentBranches>) {
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(26.2);
  return (
    <div>
      <input
        type="range"
        aria-label="Run clock"
        min={0}
        max={64}
        step={0.1}
        value={time % 64}
        onChange={(e) => setTime(Number(e.target.value))}
        className="mb-3 w-[772px]"
      />
      <AgentBranches {...args} playing={playing} onPlayingChange={setPlaying} time={time} onTimeChange={setTime} />
    </div>
  );
}

/** The app owns the play / pause flag and the run clock (here a slider above the timeline). */
export const Controlled: Story = { render: (args) => <ControlledDemo {...args} /> };

/** Portuguese UI text. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    startAt: 26.2,
    nowLabel: "agora",
    contextLabel: "Contexto",
    labels: {
      elapsed: "Tempo decorrido",
      pause: "Pausar",
      play: "Reproduzir",
      subAgentsAtWork: (n) => `${n} sub-agente${n === 1 ? "" : "s"} a trabalhar`,
      leadAtWork: (name) => `${name} a trabalhar`,
      lead: "Líder",
      tick: (s) => `−${s}s`,
      timeline: (time, duration, status) => `Linha temporal em ${time} de ${duration}: ${status}`,
      windowEach: (k) => `${k}k de janela cada`,
      contextOf: (name) => `Contexto de ${name}`,
      notStarted: "não iniciado",
      tokensOf: (used, k) => `${used} de ${k}k`,
    },
  },
};
