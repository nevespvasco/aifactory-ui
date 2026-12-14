import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Activity } from "lucide-react";
import { LatencyRange, type LatencyBucket } from "./LatencyRange";

const raw: [number, number][] = [
  [0.7, 1.33], [0.8, 1.73], [0.7, 1.51], [0.76, 1.47], [0.76, 1.59], [0.74, 1.49], [0.79, 1.79], [0.93, 1.93],
  [1.01, 2.13], [1.07, 2.46], [1.04, 2.44], [1.04, 2.44], [0.99, 3.4], [0.96, 2.17], [0.86, 1.74], [0.77, 1.63], [0.71, 1.67],
];
const data: LatencyBucket[] = raw.map(([low, high], i) => {
  const hour = (i + 3) % 24;
  const label = String(hour).padStart(2, "0");
  const live = hour === 11;
  const next = hour === 12;
  return {
    label,
    low,
    high,
    time: `${label}:00`,
    runs: live ? 663 : next ? 807 : 480 + ((i * 97) % 260),
    p95: live ? 2.7 : next ? 3.2 : +(high * 1.1).toFixed(1),
    p50: live ? 1.1 : next ? 1.2 : +(low + (high - low) * 0.25).toFixed(1),
  };
});

const meta = {
  title: "Charts/Latency Range",
  component: LatencyRange,
  tags: ["autodocs"],
  args: {
    title: "Support agent latency",
    icon: <Activity />,
    data,
    threshold: 2,
    max: 3,
    windowSize: 16,
    autoPlay: true,
    interval: 2600,
    onOpen: fn(),
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof LatencyRange>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/latency-range-dark.mp4`). */
export const Overview: Story = {};
export const Static: Story = { args: { autoPlay: false } };
export const Healthy: Story = {
  args: { autoPlay: false, data: data.map((b) => ({ ...b, high: Math.min(b.high, 1.9) })) },
};
