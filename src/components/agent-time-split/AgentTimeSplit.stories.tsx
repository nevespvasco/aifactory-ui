import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Timer } from "lucide-react";
import { AgentTimeSplit, type TimeSplitSegment } from "./AgentTimeSplit";

const segments: TimeSplitSegment[] = [
  { id: "working", label: "Working", color: "#2f9bff", minutes: 24 * 60 + 28 },
  { id: "tools", label: "Tool calls", color: "#b77cf5", minutes: 6 * 60 + 12 },
  { id: "waiting", label: "Waiting on you", color: "#f45cae", minutes: 10 * 60 + 41 },
  { id: "idle", label: "Idle", color: "#f0c23a", minutes: 3 * 60 + 39 },
];

const live = { intervalMs: 1400, increments: { working: 7, tools: 3 } };

const meta = {
  title: "Agents/Agent Time Split",
  component: AgentTimeSplit,
  tags: ["autodocs"],
  args: {
    title: "Support agent this week",
    icon: <Timer />,
    segments,
    activeSegmentId: "working",
    ticks: 60,
    actionLabel: "Open",
    onAction: fn(),
    animate: true,
  },
  argTypes: { icon: { control: false }, ticks: { control: { type: "range", min: 20, max: 80, step: 1 } } },
} satisfies Meta<typeof AgentTimeSplit>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-time-split-dark.mp4`): ticks stagger in, then time accrues live. */
export const Overview: Story = { args: { live } };

export const Static: Story = { args: { animate: false, activeSegmentId: undefined } };
export const WaitingOnYou: Story = { args: { activeSegmentId: "waiting", animate: false } };
export const ThreeStates: Story = { args: { segments: segments.slice(0, 3), animate: false } };
