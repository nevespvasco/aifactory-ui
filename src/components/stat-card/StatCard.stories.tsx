import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { StatCard, StatGrid, type StatGridProps } from "./StatCard";

const monthNames = ["Jan", "Feb", "Mar"];
const dayLabel = (count: number, i: number) => {
  const d = new Date(2025, 2, 9 - (count - 1 - i));
  return `${monthNames[d.getMonth()]} ${d.getDate()}`;
};
const readings = (data: number[], read: (v: number) => string) =>
  data.map((v, i) => ({ label: dayLabel(data.length, i), value: read(v) }));
const meta = {
  title: "Data/Stat Card",
  component: StatCard,
  tags: ["autodocs"],
  args: {
    label: "Spend",
    value: 2.7,
    format: (n: number) => `$${n.toFixed(1)}k`,
    delta: { label: "16.5%", direction: "up", tone: "good" },
    deltaCaption: "vs last week",
    data: [62, 58, 46, 55, 39, 35, 59],
    points: [62, 58, 46, 55, 39, 35, 59].map((v, i, all) => ({ label: dayLabel(all.length, i), value: `$${Math.round(v * 7.33)}` })),
    chartLabel: "Spend per day",
    chart: "line",
    animate: true,
    className: "w-[314px]",
  },
  argTypes: { chart: { control: "inline-radio", options: ["line", "bars"] }, format: { control: false } },
} satisfies Meta<typeof StatCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const wave = (n: number, base: number, amp: number, phase: number) =>
  Array.from({ length: n }, (_, i) => Math.round(base + amp * Math.sin(i * 0.7 + phase) + (i * amp) / n));

const spendWeek = [62, 58, 46, 55, 39, 35, 59];
const tokensWeek = [64, 59, 60, 51, 51, 62, 65];
const latencyWeek = [60, 51, 34, 36, 49, 43, 53];
const errorsWeek = [42, 31, 35, 46, 42, 47, 54];
const spendMonth = wave(30, 40, 12, 0);
const tokensMonth = [54, 49, 50, 42, 43, 52, 54, 59, 54, 49, 40, 45, 57, 57, 66, 67, 58, 42, 47, 61, 55, 62, 70, 65, 46, 52, 74, 64, 63, 71];
const latencyMonth = wave(30, 40, 10, 2);
const errorsMonth = wave(30, 36, 9, 3);

const week: StatGridProps["stats"] = [
  {
    id: "spend",
    label: "Spend",
    value: 2.7,
    format: (n) => `$${n.toFixed(1)}k`,
    delta: { label: "16.5%", direction: "up", tone: "good" },
    deltaCaption: "vs last week",
    data: spendWeek,
    points: readings(spendWeek, (v) => `$${Math.round(v * 7.33)}`),
    chartLabel: "Spend per day",
    color: "#0190fe",
  },
  {
    id: "tokens",
    label: "Tokens",
    value: 257.7,
    format: (n) => `${n.toFixed(1)}M`,
    delta: { label: "8.2%", direction: "up", tone: "good" },
    deltaCaption: "vs last week",
    data: tokensWeek,
    points: readings(tokensWeek, (v) => `${(v * 0.6235).toFixed(1)}M`),
    chartLabel: "Tokens per day",
    chart: "bars",
  },
  {
    id: "latency",
    label: "Avg. latency",
    value: 1.18,
    format: (n) => `${n.toFixed(2)}s`,
    delta: { label: "6.1%", direction: "down", tone: "good" },
    deltaCaption: "vs last week",
    data: latencyWeek,
    points: readings(latencyWeek, (v) => `${(0.54 + v / 75).toFixed(2)}s`),
    chartLabel: "Latency per day",
    color: "#0190fe",
  },
  {
    id: "errors",
    label: "Error rate",
    value: 0.35,
    format: (n) => `${n.toFixed(2)}%`,
    delta: { label: "12.3%", direction: "up", tone: "bad" },
    deltaCaption: "vs last week",
    data: errorsWeek,
    points: readings(errorsWeek, (v) => `${(v / 121).toFixed(2)}%`),
    chartLabel: "Errors per day",
    color: "#0190fe",
  },
];

const month: StatGridProps["stats"] = [
  {
    ...week[0],
    value: 13.4,
    delta: { label: "24.1%", direction: "up", tone: "good" },
    deltaCaption: "vs last month",
    data: spendMonth,
    points: readings(spendMonth, (v) => `$${Math.round(v * 7.33)}`),
  },
  {
    ...week[1],
    value: 1250,
    format: (n) => `${(n / 1000).toFixed(2)}B`,
    delta: { label: "11.7%", direction: "up", tone: "good" },
    deltaCaption: "vs last month",
    data: tokensMonth,
    points: readings(tokensMonth, (v) => `${(v * 0.6235).toFixed(1)}M`),
  },
  {
    ...week[2],
    value: 1.14,
    delta: { label: "9.4%", direction: "down", tone: "good" },
    deltaCaption: "vs last month",
    data: latencyMonth,
    points: readings(latencyMonth, (v) => `${(0.54 + v / 75).toFixed(2)}s`),
  },
  {
    ...week[3],
    value: 0.4,
    delta: { label: "0%", direction: "flat", tone: "neutral" },
    deltaCaption: "vs last month",
    data: errorsMonth,
    points: readings(errorsMonth, (v) => `${(v / 121).toFixed(2)}%`),
  },
];

function UsageDemo({ onRangeChange }: { onRangeChange: (v: string) => void }) {
  const [range, setRange] = useState("7d");
  return (
    <StatGrid
      title="Usage"
      ranges={[
        { value: "7d", label: "7D" },
        { value: "30d", label: "30D" },
      ]}
      range={range}
      onRangeChange={(v) => {
        setRange(v);
        onRangeChange(v);
      }}
      stats={range === "7d" ? week : month}
    />
  );
}

/** Mirrors the reference recording (`videos/components/stat-card-dark.mp4`). */
export const Overview: Story = { render: () => <UsageDemo onRangeChange={fn()} /> };

export const Line: Story = {};
export const Bars: Story = { args: { ...week[1] } };
export const NegativeChange: Story = { args: { ...week[3] } };
export const Static: Story = { args: { animate: false } };

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: { label: "Gasto", deltaCaption: "vs semana passada", labels: { up: "subida", down: "descida", chartHint: "use as setas para ler os valores" } },
};

/** The app owns the selected range (the grid also works uncontrolled with `defaultRange`). */
export const GridControlled: Story = {
  render: () => {
    const [range, setRange] = useState("30d");
    return (
      <StatGrid
        title="Utilização"
        ranges={[
          { value: "7d", label: "7D" },
          { value: "30d", label: "30D" },
        ]}
        range={range}
        onRangeChange={setRange}
        labels={{ range: "Período", up: "subida", down: "descida", flat: "sem alteração" }}
        stats={range === "7d" ? week : month}
      />
    );
  },
};
