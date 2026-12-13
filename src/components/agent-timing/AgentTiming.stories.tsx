import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentTiming, type TimingHandoff, type TimingLane } from "./AgentTiming";

/**
 * The recording covers 0:00–0:16 (Lead and Coder). Segments after 0:16 are an illustrative
 * continuation so the remaining lanes have data.
 */
const lanes: TimingLane[] = [
  { id: "you", name: "You", color: "#ffffff", glyphOpacity: 0.9 },
  {
    id: "lead",
    name: "Lead",
    color: "#4d8dff",
    segments: [
      { start: 0.4, end: 4, kind: "think", label: "Planning the fix" },
      { start: 4, end: 8, kind: "tool", label: "search_code" },
      { start: 8.9, end: 10.5, kind: "think", label: "Splitting the work" },
      { start: 36, end: 40, kind: "think", label: "Wrapping up" },
    ],
  },
  {
    id: "coder",
    name: "Coder",
    color: "#a651f0",
    segments: [
      { start: 9, end: 11.5, kind: "think", label: "Reading the cart code" },
      { start: 11.5, end: 15, kind: "tool", label: "read_file" },
      { start: 15, end: 18.5, kind: "think", label: "Finding the rounding bug" },
      { start: 18.5, end: 22, kind: "tool", label: "edit_file" },
    ],
  },
  {
    id: "tester",
    name: "Tester",
    color: "#14b3f0",
    segments: [
      { start: 22.5, end: 24.5, kind: "think", label: "Picking tests" },
      { start: 24.5, end: 30, kind: "tool", label: "run_tests" },
    ],
  },
  {
    id: "reviewer",
    name: "Reviewer",
    color: "#5fc88a", glyphOpacity: 0.9,
    segments: [
      { start: 30.5, end: 33, kind: "tool", label: "read_diff" },
      { start: 33, end: 35.5, kind: "think", label: "Reviewing the patch" },
    ],
  },
  {
    id: "docs",
    name: "Docs",
    color: "#ee3e9e", glyphOpacity: 0.8,
    segments: [
      { start: 30.5, end: 32.5, kind: "think", label: "Drafting the note" },
      { start: 32.5, end: 35, kind: "tool", label: "write_file" },
    ],
  },
];

const handoffs: TimingHandoff[] = [
  { from: "you", to: "lead", at: 0, task: "Fix the cart total bug" },
  { from: "lead", to: "coder", at: 8.4, task: "Fix the cart total bug" },
  { from: "coder", to: "tester", at: 22, task: "Fix the cart total bug" },
  { from: "tester", to: "reviewer", at: 30, task: "Fix the cart total bug" },
  { from: "tester", to: "docs", at: 30, task: "Fix the cart total bug" },
];

const meta = {
  title: "Agents/Agent Timing",
  component: AgentTiming,
  tags: ["autodocs"],
  args: { title: "Fix the cart total", lanes, handoffs, duration: 46, tickEvery: 10, autoPlay: false, speed: 3, onTimeChange: fn() },
  argTypes: { time: { control: { type: "range", min: 0, max: 46, step: 0.1 } } },
} satisfies Meta<typeof AgentTiming>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-timing-dark.mp4`): the playhead runs from 0:00 at about 2.8× real time. */
export const Overview: Story = { args: { autoPlay: true } };

/** Last frame of the recording. */
export const AtSixteenSeconds: Story = { args: { time: 16.4 } };
export const ToolCall: Story = { args: { time: 6.6 } };
export const Empty: Story = { args: { time: 0 } };
export const Complete: Story = {};
