import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { StatCard, StatGrid, type StatGridProps } from "./StatCard";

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
    chart: "line",
    animate: true,
    className: "w-[314px]",
  },
  argTypes: { chart: { control: "inline-radio", options: ["line", "bars"] }, format: { control: false } },
} satisfies Meta<typeof StatCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const week: StatGridProps["stats"] = [
  {
    id: "spend",
    label: "Spend",
    value: 2.7,
    format: (n) => `$${n.toFixed(1)}k`,
    delta: { label: "16.5%", direction: "up", tone: "good" },
    deltaCaption: "vs last week",
    data: [62, 58, 46, 55, 39, 35, 59],
  },
  {
    id: "tokens",
    label: "Tokens",
    value: 257.7,
    format: (n) => `${n.toFixed(1)}M`,
    delta: { label: "8.2%", direction: "up", tone: "good" },
    deltaCaption: "vs last week",
    data: [64, 59, 60, 51, 51, 62, 65],
    chart: "bars",
  },
  {
    id: "latency",
    label: "Avg. latency",
    value: 1.18,
    format: (n) => `${n.toFixed(2)}s`,
    delta: { label: "6.1%", direction: "down", tone: "good" },
    deltaCaption: "vs last week",
    data: [60, 51, 34, 36, 49, 43, 53],
  },
  {
    id: "errors",
    label: "Error rate",
    value: 0.35,
    format: (n) => `${n.toFixed(2)}%`,
    delta: { label: "12.3%", direction: "up", tone: "bad" },
    deltaCaption: "vs last week",
    data: [42, 31, 35, 46, 42, 47, 54],
  },
];

const month: StatGridProps["stats"] = [
  { ...week[0], value: 11.4, delta: { label: "9.8%", direction: "up", tone: "good" }, deltaCaption: "vs last month", data: [40, 44, 39, 48, 52, 50, 58, 61, 57, 66] },
  { ...week[1], value: 1084.2, delta: { label: "11.0%", direction: "up", tone: "good" }, deltaCaption: "vs last month", data: [48, 52, 50, 58, 61, 57, 66] },
  { ...week[2], value: 1.21, delta: { label: "2.4%", direction: "down", tone: "good" }, deltaCaption: "vs last month", data: [58, 55, 57, 50, 46, 49, 44, 47, 42, 45] },
  { ...week[3], value: 0.31, delta: { label: "4.0%", direction: "down", tone: "good" }, deltaCaption: "vs last month", data: [50, 46, 49, 41, 44, 38, 40, 36, 39, 35] },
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
  args: { label: "Gasto", deltaCaption: "vs semana passada", labels: { up: "Subida", down: "Descida" } },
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
        labels={{ range: "Período", up: "Subida", down: "Descida" }}
        stats={range === "7d" ? week : month}
      />
    );
  },
};
