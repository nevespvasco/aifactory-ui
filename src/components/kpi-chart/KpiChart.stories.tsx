import type { Meta, StoryObj } from "@storybook/react-vite";
import { KpiChart } from "./KpiChart";

const fmt = (v: number) => (v < 1 ? `$${Math.round(v * 1000)}` : `$${Number.isInteger(v) ? v : v.toFixed(1)}k`);

const meta = {
  title: "Charts/Kpi Chart",
  component: KpiChart,
  tags: ["autodocs"],
  args: {
    title: "Revenue",
    value: "$96.4k",
    delta: "+$7.9k",
    trend: "up",
    labels: ["Mar 3", "Mar 4", "Mar 5", "Mar 6", "Mar 7", "Mar 8", "Mar 9"],
    tooltipLabels: ["Mon, Mar 3", "Tue, Mar 4", "Wed, Mar 5", "Thu, Mar 6", "Fri, Mar 7", "Sat, Mar 8", "Sun, Mar 9"],
    animate: true,
    xTicks: [0, 3, 6],
    yTicks: [0, 3, 6],
    formatValue: fmt,
    footer: "Top 5 channels",
    series: [
      { id: "organic", label: "Organic", color: "#4fb0fe", values: [4.2, 4.7, 3.9, 4.6, 5.4, 5.1, 5.9] },
      { id: "paid", label: "Paid ads", color: "#ee3e9e", values: [3.6, 3.3, 4.4, 4.8, 4.0, 4.5, 4.2] },
      { id: "referral", label: "Referral", color: "#a651f0", values: [1.8, 2.3, 2.0, 1.5, 2.4, 2.2, 2.7] },
      { id: "email", label: "Email", color: "#13b3a0", values: [1.2, 1.1, 1.7, 2.1, 1.6, 1.3, 1.5] },
      { id: "direct", label: "Direct", color: "#a3a3a3", values: [0.6, 0.9, 0.7, 0.8, 1.0, 1.4, 1.1] },
    ],
  },
  argTypes: { trend: { control: "inline-radio", options: ["up", "down", "neutral"] } },
} satisfies Meta<typeof KpiChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/kpi-chart-dark.mp4`). */
export const Overview: Story = {};
export const Down: Story = { args: { delta: "−$2.1k", trend: "down" } };
export const NoFooter: Story = { args: { footer: undefined } };
/** `width` sets the plot width in px; the SVG viewBox scales with it. */
export const Narrow: Story = { args: { width: 300 } };
/** `width="full"` fills the parent and re-measures on resize. */
export const FullWidth: Story = { args: { width: "full" }, decorators: [(S) => <div className="w-[680px]"><S /></div>] };
