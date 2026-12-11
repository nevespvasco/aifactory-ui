import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ExperimentCard, type ExperimentMetric, type ExperimentVariant } from "./ExperimentCard";

const variants: ExperimentVariant[] = [
  { id: "a", letter: "A", name: "Start free trial", color: "#6d6d6f", badgeBg: "#252527", badgeFg: "#959597" },
  { id: "b", letter: "B", name: "Try it free", color: "#4fb0fd", badgeBg: "#25313d", badgeFg: "#92c8f6" },
  { id: "c", letter: "C", name: "Get started – $0", color: "#b48aeb", badgeBg: "#302c3d", badgeFg: "#cdb5f1" },
];

const metrics: ExperimentMetric[] = [
  { id: "conversion", label: "Conversion", format: { suffix: "%", decimals: 1 }, values: { a: 4.2, b: 4.7, c: 4.0 } },
  { id: "revenue", label: "Revenue", format: { prefix: "$", decimals: 2 }, values: { a: 18.4, b: 19.1, c: 21.6 } },
  {
    id: "bounce",
    label: "Bounce",
    format: { suffix: "%", decimals: 1 },
    lowerIsBetter: true,
    values: { a: 41.3, b: 38.2, c: 43.9 },
  },
];

const meta = {
  title: "Agents/Experiment Card",
  component: ExperimentCard,
  tags: ["autodocs"],
  args: {
    title: "Signup button copy",
    status: "running",
    statusLabel: "Running",
    progressLabel: "Day 9 of 14",
    variants,
    metrics,
    baseLabel: "Base",
    pickWinnerLabel: "Pick a winner",
    onExpandedChange: fn(),
    onMetricChange: fn(),
    onPickWinner: fn(),
  },
  argTypes: {
    status: { control: "inline-radio", options: ["running", "paused", "concluded"] },
    variants: { control: "object" },
    metrics: { control: "object" },
  },
  decorators: [
    (Story) => (
      <div className="flex h-[342px] flex-col items-center">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ExperimentCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/experiment-card-dark.mp4`): expands, then steps through the metrics. */
export const Overview: Story = { args: { autoPlay: true } };

export const Collapsed: Story = {};
export const Conversion: Story = { args: { defaultExpanded: true, defaultMetric: "conversion" } };
export const Revenue: Story = { args: { defaultExpanded: true, defaultMetric: "revenue" } };
export const Bounce: Story = { args: { defaultExpanded: true, defaultMetric: "bounce" } };
export const Paused: Story = { args: { defaultExpanded: true, status: "paused", statusLabel: "Paused" } };

/** The app owns the expanded state and the active metric. */
export const Controlled: Story = {
  render: (args) => {
    const [expanded, setExpanded] = useState(true);
    const [metric, setMetric] = useState("revenue");
    return <ExperimentCard {...args} expanded={expanded} onExpandedChange={setExpanded} metric={metric} onMetricChange={setMetric} />;
  },
};

/** Every UI text replaced through `labels` and the label props. */
export const Translated: Story = {
  args: {
    title: "Texto do botão de registo",
    statusLabel: undefined,
    progressLabel: "Dia 9 de 14",
    baseLabel: "Base",
    pickWinnerLabel: "Escolher vencedor",
    defaultExpanded: true,
    labels: { metric: "Métrica", statuses: { running: "A decorrer", paused: "Em pausa", concluded: "Concluída" } },
  },
};
