import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ProgressTracker, type ProgressTrackerStep } from "./ProgressTracker";

const steps: ProgressTrackerStep[] = [
  { id: "tools", label: "Connect your tools" },
  { id: "notifications", label: "Turn on notifications" },
  { id: "blockers", label: "Catch up on blockers" },
  { id: "priorities", label: "Summarize priorities" },
  { id: "project", label: "Create a project", done: true },
];

const meta = {
  title: "Data/Progress Tracker",
  component: ProgressTracker,
  tags: ["autodocs"],
  args: { title: "Getting started", steps, autoPlay: false, interval: 2200, onStepChange: fn(), onComplete: fn() },
} satisfies Meta<typeof ProgressTracker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/progress-tracker-dark.mp4`): a step completes every 2.2s. */
export const Overview: Story = { args: { autoPlay: true, autoPlayDelay: 2100 } };

export const Static: Story = {};

export const Complete: Story = { args: { steps: steps.map((s) => ({ ...s, done: true })) } };
