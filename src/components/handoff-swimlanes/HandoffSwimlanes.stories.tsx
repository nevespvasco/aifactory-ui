import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import {
  HandoffSwimlanes,
  type SwimlaneAgent,
  type SwimlaneEdge,
  type SwimlaneStep,
} from "./HandoffSwimlanes";

/** Vercel-style mark: solid white triangle. */
const VercelMark = () => (
  <svg viewBox="0 0 12 10.4" width={12} height={10.4} aria-hidden>
    <path d="M6 0l6 10.4H0z" fill="#f4f4f6" />
  </svg>
);

const agents: SwimlaneAgent[] = [
  { id: "you", name: "You", role: "Owner", color: "#f4f4f6", glyph: "111111111" },
  { id: "planner", name: "Planner", role: "Splits the work", color: "#4a7ce4", glyph: "000111111" },
  { id: "coder", name: "Coder", role: "Writes code", color: "#8e4ad6", glyph: "101101010" },
  { id: "writer", name: "Writer", role: "Docs & changelog", color: "#17a1d7", glyph: "111000111" },
  { id: "reviewer", name: "Reviewer", role: "Reviews PRs", color: "#52b97f", glyph: "101010101" },
  { id: "vercel", name: "Vercel", role: "Deploys", color: "#ececee", icon: <VercelMark /> },
];

const steps: SwimlaneStep[] = [
  { id: "start", lane: "you", kind: "start", x: 119.5 },
  { id: "split", lane: "planner", label: "Split into tasks", x: 162.5, duration: 2.1 },
  { id: "fix", lane: "coder", label: "Fix invoice rounding", x: 284.5, duration: 4.4 },
  { id: "changelog", lane: "writer", label: "Draft the changelog", x: 284.5, duration: 2.23 },
  { id: "review", lane: "reviewer", label: "Review PR #482", x: 407, duration: 1.8 },
  { id: "approve", lane: "you", kind: "gate", label: "Approve deploy", x: 536, requiresApproval: true },
  { id: "deploy", lane: "vercel", label: "Deploy to production", x: 593.5, duration: 1.8 },
  { id: "end", lane: "you", kind: "end", x: 745.5 },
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
