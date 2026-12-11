import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FanOutGrid, type FanOutCellStatus } from "./FanOutGrid";

const meta = {
  title: "Agents/Fan Out Grid",
  component: FanOutGrid,
  tags: ["autodocs"],
  args: {
    title: "Fan-out",
    description: "Enrich 240 leads",
    total: 240,
    concurrency: 16,
    autoPlay: true,
    seed: 7,
    retryRate: 0.1,
    onComplete: fn(),
  },
  argTypes: {
    concurrency: { control: { type: "range", min: 1, max: 48 } },
    retryRate: { control: { type: "range", min: 0, max: 1, step: 0.05 } },
    cells: { control: false },
  },
} satisfies Meta<typeof FanOutGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/fan-out-grid-dark.mp4`). */
export const Overview: Story = {};

const midRun: FanOutCellStatus[] = Array.from({ length: 240 }, (_, i) => {
  if (i === 20 || i === 26 || i === 28) return "retrying";
  if (i < 30 && i !== 16) return "done";
  if (i < 44 || i === 16) return "running";
  return "pending";
});

/** A frozen snapshot partway through the run. */
export const MidRun: Story = {
  args: { autoPlay: false, cells: midRun, cost: 0.46, timeLabel: "~15s left" },
};

/** Every task finished. */
export const Complete: Story = {
  args: {
    autoPlay: false,
    cells: Array.from({ length: 240 }, () => "done" as const),
    cost: 2.94,
    timeLabel: "24.6s total",
  },
};

/** A smaller fan-out with higher concurrency and more retries. */
export const SmallBatch: Story = {
  args: { description: "Summarise 60 tickets", total: 60, concurrency: 24, retryRate: 0.3 },
};
