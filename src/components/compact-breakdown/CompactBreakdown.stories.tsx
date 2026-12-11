import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CompactBreakdown, type BreakdownItem, type BreakdownRange } from "./CompactBreakdown";

const items: BreakdownItem[] = [
  { id: "direct", label: "Direct", color: "#4eaffe" },
  { id: "organic", label: "Organic search", color: "#3b5fab" },
  { id: "referrals", label: "Referrals", color: "#2e4978" },
  { id: "social", label: "Social", color: "#26344f" },
  { id: "email", label: "Email", color: "#404042" },
];

const ranges: BreakdownRange[] = [
  { id: "7d", label: "7d", delta: 12.4, values: { direct: 4820, organic: 3910, referrals: 2240, social: 1680, email: 940 } },
  { id: "30d", label: "30d", delta: 8.1, values: { organic: 18400, direct: 16900, social: 9800, referrals: 7300, email: 5200 } },
  { id: "90d", label: "90d", delta: -3.2, values: { organic: 52400, social: 39600, direct: 36900, email: 22100, referrals: 17300 } },
];

const meta = {
  title: "Data/Compact Breakdown",
  component: CompactBreakdown,
  tags: ["autodocs"],
  args: { title: "Revenue by channel", totalLabel: "Total revenue", items, ranges, onValueChange: fn() },
  argTypes: { value: { control: "inline-radio", options: [undefined, "7d", "30d", "90d"] } },
} satisfies Meta<typeof CompactBreakdown>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/compact-breakdown-dark.mp4`). */
export const Overview: Story = {};
export const ThirtyDays: Story = { args: { defaultValue: "30d" } };
export const NegativeDelta: Story = { args: { defaultValue: "90d" } };
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the selected range. */
export const Controlled: Story = {
  render: (args) => {
    const [range, setRange] = useState("30d");
    return <CompactBreakdown {...args} value={range} onValueChange={setRange} />;
  },
};

/** Text through `labels`, money through `currency` and `locale`. */
export const Translated: Story = {
  args: {
    title: "Receita por canal",
    totalLabel: undefined,
    currency: "€",
    locale: "pt-PT",
    labels: { range: "Período", down: "descida", up: "subida", total: "Receita total", largest: "Maior" },
  },
};
