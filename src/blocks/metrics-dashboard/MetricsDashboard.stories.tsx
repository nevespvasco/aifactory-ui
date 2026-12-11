import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { MetricsDashboard, type MetricTile } from "./MetricsDashboard";

const revenue = [8.24, 9.22, 11.37, 13.61, 11.95, 8.05, 8.44, 8.63, 8.1, 10.39, 13.07, 12.54, 9.61, 8.05, 8.73, 9.07, 10.24, 12.29, 12.39, 10.0, 7.8, 9.02, 8.29, 8.54, 10.39, 12.49, 12.1, 7.22, 8.15, 9.8, 10.59];
const usd = (n: number) => `$${Math.round(n).toLocaleString("en-US")}`;

const tiles: MetricTile[] = [
  { id: "revenue", label: "Revenue", value: 296117, format: usd, delta: "11.4%", series: revenue, // synthetic: not in recording (compare toggle is never switched on)
    previous: revenue.map((v, i) => v * (0.82 + 0.1 * Math.sin(i / 3))) },
  { id: "orders", label: "Orders", value: 4491, format: (n) => Math.round(n).toLocaleString("en-US"), delta: "10.5%" },
  { id: "aov", label: "Avg. order", value: 65.94, format: (n) => `$${n.toFixed(2)}`, delta: "0.83%" },
  { id: "refunds", label: "Refund rate", value: 2.1, format: (n) => `${n.toFixed(1)}%`, delta: "0.1 pts", deltaTone: "bad" },
];

const meta = {
  title: "Blocks/Metrics Dashboard",
  component: MetricsDashboard,
  tags: ["autodocs"],
  args: {
    title: "Sales",
    subtitle: "Northwind Store · Last 30 days",
    periods: [
      { value: "week", label: "Week" },
      { value: "month", label: "Month" },
      { value: "quarter", label: "Quarter" },
    ],
    exportLabel: "Export",
    tiles,
    yMax: 16,
    formatTick: (n) => (n === 0 ? "$0" : `$${n}K`),
    xLabels: ["Nov 11", "Nov 26", "Dec 10"],
    compareLabel: "Compare to previous period",
    lists: [
      {
        title: "Top products",
        caption: "Revenue",
        format: usd,
        rows: [
          { id: "linen", label: "Linen overshirt", value: 65146 },
          { id: "tote", label: "Everyday tote", value: 47379 },
          { id: "merino", label: "Merino crew", value: 38495 },
          { id: "canvas", label: "Canvas sneaker", value: 26651 },
          { id: "beanie", label: "Wool beanie", value: 17767 },
        ],
      },
      {
        title: "Channels",
        caption: "Revenue",
        format: usd,
        rows: [
          { id: "online", label: "Online store", value: 136214 },
          { id: "ig", label: "Instagram", value: 62185 },
          { id: "market", label: "Marketplace", value: 41456 },
          { id: "wholesale", label: "Wholesale", value: 32573 },
          { id: "popup", label: "Pop-up", value: 14806 },
        ],
      },
    ],
    onPeriodChange: fn(),
    onExport: fn(),
  },
  argTypes: { tiles: { control: "object" }, lists: { control: "object" } },
} satisfies Meta<typeof MetricsDashboard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/metrics-dashboard-dark.mp4`). */
export const Overview: Story = {};
