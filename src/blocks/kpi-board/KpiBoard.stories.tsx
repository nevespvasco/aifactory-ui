import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { KpiBoard, type KpiBoardProps } from "./KpiBoard";

const up = (label: string) => ({ label, direction: "up" as const });

const tiles: KpiBoardProps["tiles"] = [
  {
    id: "revenue",
    label: "Total revenue",
    value: "$6,061.00",
    delta: up("20.5%"),
    caption: "vs. last period",
    series: [0.195, 0.402, 0.244, 0.232, 0.207, 0.232, 0.11, 0.317, 0.22, 0.378, 0.463, 0.707, 0.573, 0.524, 0.451, 0.463, 0.5, 0.512, 0.561, 0.573, 0.646, 0.744, 0.744, 0.707, 0.817, 0.829, 0.768, 0.817, 0.866, 0.89, 0.902],
    startLabel: "13 Sep",
    endLabel: "Today",
  },
  {
    id: "emails",
    label: "Emails sent",
    value: "50,786",
    delta: up("9.9%"),
    caption: "vs. last period",
    series: [0.366, 0.341, 0.354, 0.439, 0.378, 0.22, 0.366, 0.232, 0.293, 0.171, 0.293, 0.463, 0.793, 0.72, 0.39, 0.415, 0.488, 0.402, 0.366, 0.39, 0.561, 0.561, 0.573, 0.573, 0.512, 0.524, 0.476, 0.524, 0.671, 0.72, 0.512],
    startLabel: "13 Sep",
    endLabel: "Today",
  },
  {
    id: "refunds",
    label: "Refunds",
    value: "107",
    delta: { label: "25.7%", direction: "down", tone: "good" },
    caption: "vs. last period",
    series: [0.573, 0.427, 0.573, 0.585, 0.732, 0.744, 0.524, 0.305, 0.244, 0.244, 0.488, 0.5, 0.634, 0.744, 0.683, 0.756, 0.866, 0.707, 0.646, 0.695, 0.415, 0.415, 0.415, 0.28, 0.415, 0.427, 0.573, 0.439, 0.573, 0.451, 0.183],
    startLabel: "13 Sep",
    endLabel: "Today",
  },
];

const meta = {
  title: "Blocks/Kpi Board",
  component: KpiBoard,
  tags: ["autodocs"],
  args: {
    title: "Dashboard",
    rangeLabel: "Last 30 days",
    tiles,
    sales: {
      label: "Sales overview",
      value: "$5,192.00",
      delta: up("44.9%"),
      caption: "vs. last period",
      filterLabel: "All items",
      series: [0.416, 0.437, 0.448, 0.42, 0.427, 0.437, 0.451, 0.437, 0.51, 0.531, 0.535, 0.545, 0.552, 0.563, 0.598, 0.601, 0.598, 0.601, 0.598, 0.619, 0.626, 0.65, 0.696, 0.699, 0.675, 0.689, 0.717, 0.703, 0.745, 0.797, 0.825],
      previous: [0.33, 0.34, 0.336, 0.35, 0.36, 0.364, 0.36, 0.371, 0.38, 0.385, 0.388, 0.392, 0.378, 0.395, 0.409, 0.413, 0.416, 0.427, 0.434, 0.437, 0.434, 0.423, 0.42, 0.423, 0.42, 0.43, 0.45, 0.469, 0.462, 0.472, 0.48],
      axis: ["13 Sep", "28 Sep", "Today"],
    },
    license: {
      name: "Pro license",
      kind: "One-time",
      actionLabel: "Set up",
      metricLabel: "Licenses sold",
      value: "883 licenses",
      delta: up("12%"),
      caption: "vs. last period",
      series: [0.206, 0.118, 0.224, 0.324, 0.371, 0.241, 0.312, 0.241, 0.306, 0.412, 0.353, 0.324, 0.435, 0.553, 0.653, 0.694, 0.753, 0.753, 0.694, 0.641, 0.553, 0.641, 0.765, 0.8, 0.8, 0.824, 0.9, 0.853, 0.859, 0.906, 0.906],
      lastPeriod: { label: "Last period", value: "786" },
      thisPeriod: { label: "This period", value: "883" },
      ctaLabel: "See full analytics",
    },
    onRangeClick: fn(),
    onFilterClick: fn(),
    onActionClick: fn(),
    onCtaClick: fn(),
  },
  argTypes: { tiles: { control: "object" }, sales: { control: "object" }, license: { control: "object" } },
} satisfies Meta<typeof KpiBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/kpi-board-dark.mp4`). */
export const Overview: Story = {};

/** Without the comparison line and with a bad delta. */
export const NoComparison: Story = {
  args: { sales: { ...meta.args.sales, previous: undefined, delta: { label: "4.1%", direction: "down", tone: "bad" } } },
};
