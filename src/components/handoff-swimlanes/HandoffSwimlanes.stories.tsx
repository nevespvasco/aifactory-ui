import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import {
  HandoffSwimlanes,
  type SwimlaneAgent,
  type SwimlaneEdge,
  type SwimlaneStep,
} from "./HandoffSwimlanes";

/** Vercel-style mark: solid triangle in the text colour. */
const VercelMark = () => (
  <svg viewBox="0 0 14 14" width={14} height={14} aria-hidden>
    <path d="M7 2.5l5.2 9H1.8z" fill="currentColor" />
  </svg>
);

const agents: SwimlaneAgent[] = [
  { id: "you", name: "You", role: "Owner", color: "var(--color-fg)", glyph: "111111111", kind: "person" },
  {
    id: "planner",
    name: "Planner",
    role: "Splits the work",
    color: "rgb(77 141 255 / 0.85)",
    lightColor: "rgb(21 109 228 / 0.85)",
    glyph: "000111111",
    description: "Turns a request into tasks and hands each to the agent that fits it best.",
  },
  {
    id: "coder",
    name: "Coder",
    role: "Writes code",
    color: "rgb(166 81 240 / 0.85)",
    glyph: "101101010",
    description: "Claude Code on the billing repo – opens a pull request per task.",
  },
  {
    id: "writer",
    name: "Writer",
    role: "Docs & changelog",
    color: "rgb(20 179 240 / 0.85)",
    glyph: "111000111",
    description: "Keeps the changelog and the help center in step with what ships.",
  },
  {
    id: "reviewer",
    name: "Reviewer",
    role: "Reviews PRs",
    color: "rgb(95 200 138 / 0.9)",
    glyph: "101010101",
    description: "Reads every pull request against the team's checklist before a person looks at it.",
  },
  { id: "vercel", name: "Vercel", role: "Deploys", color: "var(--color-fg)", icon: <VercelMark />, kind: "tool" },
];

const steps: SwimlaneStep[] = [
  { id: "start", lane: "you", kind: "start", x: 118.5 },
  { id: "split", lane: "planner", label: "Split into tasks", description: "Two tasks: fix the rounding in invoice totals, and a changelog entry for it.", x: 162.5, duration: 2.2, elapsed: 14 },
  { id: "fix", lane: "coder", label: "Fix invoice rounding", description: "Rounds once per invoice instead of per line – PR #482, 3 files, tests added.", x: 285, duration: 4.4 },
  { id: "changelog", lane: "writer", label: "Draft the changelog", description: "“Invoice totals now match your line items to the cent.”", x: 285, duration: 2.23 },
  { id: "review", lane: "reviewer", label: "Review PR #482", x: 407, duration: 1.8 },
  { id: "approve", lane: "you", kind: "gate", label: "Approve deploy", x: 534, requiresApproval: true },
  { id: "deploy", lane: "vercel", label: "Deploy to production", x: 593, duration: 1.8 },
  { id: "end", lane: "you", kind: "end", label: "Shipped", x: 744.5 },
];

const edges: SwimlaneEdge[] = [
  { from: "start", to: "split" },
  { from: "split", to: "fix" },
  { from: "split", to: "changelog" },
  { from: "fix", to: "review" },
  { from: "changelog", to: "approve", bendX: 495 },
  { from: "review", to: "approve", bendX: 510 },
  { from: "approve", to: "deploy", bendX: 568.5 },
  { from: "deploy", to: "end", bendX: 715 },
];

const meta = {
  title: "Agents/Handoff Swimlanes",
  component: HandoffSwimlanes,
  tags: ["autodocs"],
  args: {
    title: "Ship the billing fix",
    agents,
    steps,
    edges,
    autoPlay: true,
    entrance: true,
    speed: 1,
    runningLabel: "Running",
    waitingLabel: "Waiting",
    doneLabel: "Done",
    onStepComplete: fn(),
    onApprove: fn(),
    onComplete: fn(),
    onPlayingChange: fn(),
    onTimeChange: fn(),
  },
  argTypes: {
    agents: { control: false },
    steps: { control: false },
    edges: { control: false },
    formatProgress: { control: false },
    speed: { control: { type: "range", min: 0.25, max: 4, step: 0.25 } },
    initialTime: { control: { type: "number", step: 0.1 } },
  },
} satisfies Meta<typeof HandoffSwimlanes>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/handoff-swimlanes-dark.mp4`). */
export const Overview: Story = {};

/** A lane's detail panel open: what it is, its status and its hand-offs. */
export const LanePanel: Story = { args: { autoPlay: false, initialTime: 3.3, defaultSelectedAgent: "coder", entrance: false } };

/** The start step's panel open. */
export const StepPanel: Story = { args: { autoPlay: false, initialTime: 3.3, defaultSelectedStep: "start", entrance: false } };

/** Frozen mid-run: the plan is split, the coder and writer work in parallel. */
export const Parallel: Story = { args: { autoPlay: false, initialTime: 3.3 } };

/** Every agent upstream is done; the deploy waits for the owner to click "Approve deploy". */
export const AwaitingApproval: Story = { args: { autoPlay: false, initialTime: 9 } };

/** The gate was pre-approved and the run reached the end. */
export const Complete: Story = {
  args: { autoPlay: false, initialTime: 30, approvedGates: ["approve"] },
};

/** The app owns the clock and the playing state. */
export const Controlled: Story = {
  render: (args) => {
    const [time, setTime] = useState(3.3);
    const [playing, setPlaying] = useState(false);
    return (
      <div className="flex flex-col gap-3">
        <button type="button" className="w-fit rounded-md border border-line px-2 py-1 text-xs text-fg" onClick={() => setPlaying((p) => !p)}>
          {playing ? "Pause" : "Play"} ({time.toFixed(1)}s)
        </button>
        <HandoffSwimlanes {...args} time={time} onTimeChange={setTime} playing={playing} onPlayingChange={setPlaying} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels` and the label props. */
export const Translated: Story = {
  args: {
    title: "Corrigir a faturação",
    autoPlay: false,
    initialTime: 9,
    runningLabel: "A executar",
    waitingLabel: "À espera",
    doneLabel: "Concluído",
    formatProgress: (done, total) => `${done} de ${total}`,
    labels: { stepDone: " (concluído)" },
  },
};
