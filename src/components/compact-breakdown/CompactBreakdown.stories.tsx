import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CompactBreakdown, type BreakdownItem, type BreakdownRange } from "./CompactBreakdown";

const items: BreakdownItem[] = [
  { id: "direct", label: "Direct", color: "#4fb0fe", lightColor: "#3c85e9" },
  { id: "organic", label: "Organic search", color: "rgb(77 141 255 / 0.62)", lightColor: "rgb(50 128 232 / 0.62)" },
  { id: "referrals", label: "Referrals", color: "rgb(77 141 255 / 0.4)", lightColor: "rgb(50 128 232 / 0.4)" },
  { id: "social", label: "Social", color: "rgb(77 141 255 / 0.22)", lightColor: "rgb(50 128 232 / 0.22)" },
  { id: "email", label: "Email", color: "rgb(255 255 255 / 0.16)", lightColor: "rgb(0 0 0 / 0.14)" },
];

const ranges: BreakdownRange[] = [
  { id: "7d", label: "7d", delta: 12.4, values: { direct: 4820, organic: 3910, referrals: 2240, social: 1680, email: 940 } },
  { id: "30d", label: "30d", delta: 8.1, values: { organic: 18400, direct: 16900, social: 9800, referrals: 7300, email: 5200 } },
  { id: "90d", label: "90d", delta: -3.2, values: { organic: 51200, social: 38600, direct: 36100, email: 21400, referrals: 16900 } },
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
export const Overview: Story = { args: { autoPlay: true, duration: 850 } };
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
