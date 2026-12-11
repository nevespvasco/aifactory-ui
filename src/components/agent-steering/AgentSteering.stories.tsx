import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Sparkles } from "lucide-react";
import { AgentSteering, type SteeringStep } from "./AgentSteering";

const steps: SteeringStep[] = [
  { id: "read", title: "Read schema and 14 migrations", duration: 1.4 },
  { id: "plan", title: "Plan the split into accounts and profiles", duration: 4.6 },
  { id: "write", title: "Write migration 0042_split_users", revisedTitle: "Write migration 0042 for Postgres 16", duration: 6.5 },
  { id: "dry", title: "Dry run on staging", duration: 4.2 },
  { id: "pr", title: "Open a pull request for review", duration: 2.8 },
];

const meta = {
  title: "Agents/Agent Steering",
  component: AgentSteering,
  tags: ["autodocs"],
  args: {
    title: "Migrate users table",
    model: "Opus 5.5",
    icon: <Sparkles className="size-[15px] fill-current" strokeWidth={1.5} />,
    steps,
    initialStep: 1,
    initialStepElapsed: 0.3,
    initialElapsed: 126,
    autoPlay: true,
    onSteer: fn(),
    onPauseChange: fn(),
    onComplete: fn(),
    className: "mb-auto mt-[61px]",
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof AgentSteering>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/components/agent-steering-dark.mp4`): a note is typed, queued for
 * the next step and picked up when step 3 starts.
 */
export const Overview: Story = {
  args: {
    script: [
      { at: 0.5, type: "type", text: "Use Postgres 16 syntax – prod isn't on 17 yet", charsPerSecond: 24 },
      { at: 2.7, type: "send", mode: "next-step" },
      { at: 5.0, type: "type", text: "Keep the old column for one release", charsPerSecond: 12 },
    ],
  },
};

/** No script: type a note and press Enter (next step) or Ctrl+Enter (interrupt now). */
export const Interactive: Story = {};

/** Run frozen at mount. */
export const Static: Story = { args: { autoPlay: false } };

/** The note interrupts the running step instead of waiting. */
export const Interrupted: Story = {
  args: {
    script: [
      { at: 0.3, type: "type", text: "Stop – target the replica, not prod", charsPerSecond: 40 },
      { at: 1.4, type: "send", mode: "interrupt" },
    ],
  },
};
