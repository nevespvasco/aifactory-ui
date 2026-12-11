import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Activity } from "lucide-react";
import { LatencyRange, type LatencyBucket } from "./LatencyRange";

const raw: [number, number][] = [
  [0.9, 1.5], [0.66, 1.68], [0.75, 1.44], [0.75, 1.39], [0.75, 1.52], [0.75, 1.41], [0.76, 1.73], [0.88, 1.88],
  [0.97, 2.1], [1.0, 2.45], [1.0, 2.44], [1.0, 2.44], [0.92, 3.4], [0.91, 2.14], [0.78, 1.68], [0.75, 1.56],
  [0.8, 1.62], [0.85, 1.5], [0.8, 1.45], [0.9, 1.7], [0.85, 1.9], [0.8, 1.6],
];
const data: LatencyBucket[] = raw.map(([low, high], i) => ({ label: String((i + 3) % 24).padStart(2, "0"), low, high }));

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
