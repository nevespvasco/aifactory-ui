import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FanOutGrid, type FanOutCellStatus, type FanOutTaskTiming } from "./FanOutGrid";

/** The reference run's first 44 tasks: [start, retryAt, doneAt] in seconds after mount (100 ms steps). */
const RECORDED: [number, number | undefined, number | undefined][] = [
  [0.1, undefined, 1.6], [0.1, undefined, 0.6], [0.1, undefined, 0.9], [0.1, undefined, 0.5], [0.1, undefined, 1.6],
  [0.1, undefined, 0.6], [0.1, undefined, 1.1], [0.1, undefined, 1.1], [0.1, 0.2, 1.3], [0.1, undefined, 0.5],
  [0.1, undefined, 1.4], [0.1, undefined, 1.6], [0.1, undefined, 1.6], [0.1, undefined, 1.2], [0.1, undefined, 1.3],
  [0.1, undefined, 1.4], [0.6, undefined, 2.4], [0.6, undefined, 2.0], [0.7, undefined, 1.6], [0.7, undefined, 1.4],
  [1.0, 1.8, 4.6], [1.1, undefined, 2.0], [1.2, undefined, 1.9], [1.2, undefined, 2.7], [1.4, 2.3, 5.1],
  [1.4, undefined, 2.3], [1.4, 2.4, 5.4], [1.5, undefined, 2.1], [1.5, undefined, 2.1], [1.6, undefined, 2.8],
  [1.6, undefined, 3.0], [1.7, undefined, 2.3], [1.7, undefined, 2.4], [1.7, undefined, 2.4], [2.0, undefined, 3.1],
  [2.0, undefined, 3.3], [2.1, undefined, 2.9], [2.2, undefined, 3.4], [2.2, undefined, 3.2], [2.4, undefined, 3.6],
  [2.4, undefined, 3.5], [2.4, undefined, 3.9], [2.5, undefined, 3.7], [2.5, undefined, 3.8],
];

/** The recorded start, then the rest of the run at 16 in flight, on the same 100 ms steps. */
function referenceRun(total: number): FanOutTaskTiming[] {
  const out: FanOutTaskTiming[] = RECORDED.map(([start, retryAt, doneAt]) => ({ start, retryAt, doneAt }));
  const free = (t: number) => out.filter((r) => r.start <= t && (r.doneAt ?? Infinity) > t).length;
  let t = 2.6;
  while (out.length < total) {
    for (let n = 16 - free(t); n > 0 && out.length < total; n--) {
      const i = out.length;
      const run = 0.6 + ((i * 37) % 13) / 10;
      const retry = i % 11 === 5;
      out.push(
        retry
          ? { start: t, retryAt: +(t + 0.4).toFixed(1), doneAt: +(t + run + 2).toFixed(1) }
          : { start: t, doneAt: +(t + run).toFixed(1) },
      );
    }
    t = +(t + 0.1).toFixed(1);
  }
  return out;
}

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
    onFilterChange: fn(),
    onSelectedTaskChange: fn(),
  },
  argTypes: {
    concurrency: { control: { type: "range", min: 1, max: 48 } },
    retryRate: { control: { type: "range", min: 0, max: 1, step: 0.05 } },
    cells: { control: false },
    timings: { control: false },
  },
} satisfies Meta<typeof FanOutGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference: the recorded run replayed on its own schedule. */
export const Overview: Story = {
  args: { timings: referenceRun(240), taskSeconds: 1.15, costPerTask: 0, costPerSecond: 0.0125 },
};

/** The seeded simulation instead of a recorded run. */
export const Simulated: Story = {};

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

/** Narrowed to the tasks that are retrying. */
export const FilteredRetrying: Story = {
  args: { autoPlay: false, cells: midRun, cost: 0.46, timeLabel: "~15s left", defaultFilter: "retrying" },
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
