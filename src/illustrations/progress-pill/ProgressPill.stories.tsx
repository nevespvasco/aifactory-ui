import type { Meta, StoryObj } from "@storybook/react-vite";
import { ProgressPill } from "./ProgressPill";

const stages = [
  { from: 0, label: "Read 24 sources" },
  { from: 35, label: "Pull the numbers" },
  { from: 60, label: "Draft the report" },
];

const meta = {
  title: "Illustrations/Progress Pill",
  component: ProgressPill,
  tags: ["autodocs"],
  args: { title: "Q3 revenue report", agent: "Analyst", stages, autoPlay: true },
  argTypes: { progress: { control: { type: "range", min: 0, max: 100 } } },
} satisfies Meta<typeof ProgressPill>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/progress-pill-dark.mp4`). */
export const Overview: Story = {};
export const Midway: Story = { args: { progress: 44 } };
export const Drafting: Story = { args: { progress: 76 } };
