import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { TrendChart, type TrendChartType, type TrendRange } from "./TrendChart";

const week: TrendRange = {
  id: "7d",
  label: "7D",
  total: "$2.7k",
  delta: "+16.5%",
  yMax: 500,
  points: [
    { label: "Mar 3", value: 436, previous: 378 },
    { label: "Mar 4", value: 416, previous: 344 },
    { label: "Mar 5", value: 365, previous: 270 },
    { label: "Mar 6", value: 405, previous: 285 },
    { label: "Mar 7", value: 334, previous: 344 },
    { label: "Mar 8", value: 319, previous: 322 },
    { label: "Mar 9", value: 421, previous: 370 },
  ],
};

const month: TrendRange = {
  id: "30d",
  label: "30D",
  total: "$10.9k",
  delta: "+8.2%",
  yMax: 500,
  points: Array.from({ length: 30 }, (_, i) => ({
    label: i < 21 ? `Feb ${8 + i}` : `Mar ${i - 20}`,
    value: Math.round(360 + 70 * Math.sin(i / 2.3) + 30 * Math.cos(i * 1.7)),
    previous: Math.round(330 + 55 * Math.sin(i / 2.9 + 1) + 20 * Math.cos(i * 1.3)),
  })),
};

const meta = {
  title: "Charts/Trend Chart",
  component: TrendChart,
  tags: ["autodocs"],
  args: {
    title: "AI spend",
    ranges: [week, month],
    defaultType: "area",
    metrics: [
      { label: "Tokens", value: "257.7M", data: [66, 40, 45, 2, 3, 56, 67] },
      { label: "Requests", value: "144.6k", data: [31, 2, 13, 44, 33, 48, 67] },
      { label: "Cost per 1k requests", value: "$18.60", data: [37, 67, 38, 21, 14, 2, 12] },
    ],
    onRangeChange: fn(),
    onTypeChange: fn(),
  },
  argTypes: {
    ranges: { control: false },
    metrics: { control: false },
    type: { control: "inline-radio", options: ["line", "area", "bar"] },
    defaultType: { control: "inline-radio", options: ["line", "area", "bar"] },
  },
} satisfies Meta<typeof TrendChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/trend-chart-dark.mp4`). */
export const Overview: Story = {};

export const Line: Story = { args: { defaultType: "line" } };
export const Bar: Story = { args: { defaultType: "bar" } };
export const ThirtyDays: Story = { args: { defaultRange: "30d" } };

/** The app owns the range and the chart type. */
export const Controlled: Story = {
  render: function Render(args) {
    const [range, setRange] = useState("30d");
    const [type, setType] = useState<TrendChartType>("line");
    return (
      <TrendChart
        {...args}
        range={range}
        onRangeChange={(id) => { setRange(id); args.onRangeChange?.(id); }}
        type={type}
        onTypeChange={(t) => { setType(t); args.onTypeChange?.(t); }}
      />
    );
  },
};

/** Every UI text replaced through `labels`, values in euros formatted for Portuguese. */
export const Translated: Story = {
  args: {
    title: "Gasto com IA",
    currency: "EUR",
    locale: "pt-PT",
    labels: {
      chartType: "Tipo de gráfico",
      range: "Intervalo",
      line: "Linha",
      area: "Área",
      bar: "Barras",
      trend: "Tendência",
      previous: "ant.",
      summary: ({ title, points }) => `${title}: ${points.map((p) => `${p.label} ${p.value}`).join(", ")}`,
      empty: "Sem dados",
    },
  },
};
