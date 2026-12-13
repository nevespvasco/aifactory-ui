import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { TrendChart, type TrendChartType, type TrendRange } from "./TrendChart";

const day = (month: number, date: number) => {
  const d = new Date(2026, month, date);
  return {
    label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
    fullLabel: d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" }),
  };
};

const weekValues = [
  [436, 378],
  [416, 344],
  [365, 270],
  [403, 284],
  [334, 344],
  [319, 322],
  [421, 370],
];

const week: TrendRange = {
  id: "7d",
  label: "7D",
  total: "$2.7k",
  delta: "+16.5%",
  yMax: 500,
  points: weekValues.map(([value, previous], i) => ({ ...day(2, 3 + i), value, previous })),
  metrics: [
    { label: "Tokens", value: "257.7M", data: [66, 40, 45, 2, 3, 56, 67].map((s) => 31.48 + 0.16 * s), format: (n) => `${n.toFixed(1)}M` },
    { label: "Requests", value: "144.6k", data: [31, 2, 13, 44, 33, 48, 67].map((s) => 11.4 + 0.25 * s), format: (n) => `${n.toFixed(1)}k` },
    { label: "Cost per 1k requests", value: "$18.60", data: [37, 67, 38, 21, 14, 2, 12].map((s) => 15.86 + 0.1 * s), format: (n) => `$${n.toFixed(2)}` },
  ],
};

const wave = (i: number, base: number, amp: number, phase: number) =>
  base + amp * Math.sin(i / 2.3 + phase) + amp * 0.5 * Math.cos(i * 1.7 + phase);

const month: TrendRange = {
  id: "30d",
  label: "30D",
  total: "$13.4k",
  delta: "+24.6%",
  yMax: 600,
  points: Array.from({ length: 30 }, (_, i) => ({
    ...day(1, 8 + i),
    value: i === 0 ? 436 : Math.round(wave(i, 470, 70, 0)),
    previous: i === 0 ? 378 : Math.round(wave(i, 370, 60, 1.4)),
  })),
  metrics: [
    { label: "Tokens", value: "1.3B", data: Array.from({ length: 30 }, (_, i) => wave(i, 43, 8, 0.3)), format: (n) => `${n.toFixed(1)}M` },
    { label: "Requests", value: "740.4k", data: Array.from({ length: 30 }, (_, i) => wave(i, 24.7, 5, 1)), format: (n) => `${n.toFixed(1)}k` },
    { label: "Cost per 1k requests", value: "$18.07", data: Array.from({ length: 30 }, (_, i) => wave(i, 18, 3.2, 2)), format: (n) => `$${n.toFixed(2)}` },
  ],
};

const meta = {
  title: "Charts/Trend Chart",
  component: TrendChart,
  tags: ["autodocs"],
  args: {
    title: "AI spend",
    ranges: [week, month],
    defaultType: "area",
    onRangeChange: fn(),
    onTypeChange: fn(),
  },
  argTypes: {
    ranges: { control: false },
    type: { control: "inline-radio", options: ["line", "area", "bar"] },
    defaultType: { control: "inline-radio", options: ["line", "area", "bar"] },
  },
} satisfies Meta<typeof TrendChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/trend-chart-dark.mp4`). */
export const Overview: Story = { args: { intro: true } };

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
      thisPeriod: "Este período",
      lastPeriod: "Período anterior",
      group: (name) => `${name} por dia – use as setas para ler os valores`,
      summary: ({ title, points }) => `${title}: ${points.map((p) => `${p.label} ${p.value}`).join(", ")}`,
      empty: "Sem dados",
    },
  },
};
