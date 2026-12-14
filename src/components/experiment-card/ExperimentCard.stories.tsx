import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { cn } from "@/lib/cn";
import { ExperimentCard, type ExperimentMetric, type ExperimentVariant } from "./ExperimentCard";

/** The demo's variant colours, per theme (the card takes any CSS colour). */
const VARIANT_COLORS = cn(
  "[--xc-a:rgb(255_255_255/0.3)] [--xc-a-bg:rgb(255_255_255/0.04)] [--xc-a-fg:rgb(255_255_255/0.48)]",
  "[--xc-b:#4fb0fe] [--xc-b-bg:rgb(79_176_254/0.14)] [--xc-b-fg:#7bc4fe]",
  "[--xc-c:#b98af0] [--xc-c-bg:rgb(185_138_240/0.14)] [--xc-c-fg:#cba7f4]",
  "light:[--xc-a:rgb(0_0_0/0.22)] light:[--xc-a-bg:rgb(0_0_0/0.03)] light:[--xc-a-fg:rgb(0_0_0/0.38)]",
  "light:[--xc-b:rgb(0_96_226/0.77)] light:[--xc-b-bg:rgb(0_96_226/0.11)] light:[--xc-b-fg:rgb(0_72_170/0.81)]",
  "light:[--xc-c:#a651f0] light:[--xc-c-bg:rgb(166_81_240/0.14)] light:[--xc-c-fg:#8541c0]",
);

const variants: ExperimentVariant[] = [
  {
    id: "a",
    letter: "A",
    name: "Start free trial",
    color: "var(--xc-a)",
    badgeBg: "var(--xc-a-bg)",
    badgeFg: "var(--xc-a-fg)",
    visitors: 4790,
  },
  {
    id: "b",
    letter: "B",
    name: "Try it free",
    color: "var(--xc-b)",
    badgeBg: "var(--xc-b-bg)",
    badgeFg: "var(--xc-b-fg)",
    visitors: 4812,
    confidence: 96,
  },
  {
    id: "c",
    letter: "C",
    name: "Get started – $0",
    color: "var(--xc-c)",
    badgeBg: "var(--xc-c-bg)",
    badgeFg: "var(--xc-c-fg)",
    visitors: 4755,
    confidence: 62,
  },
];

const metrics: ExperimentMetric[] = [
  {
    id: "conversion",
    label: "Conversion",
    format: { suffix: "%", decimals: 1 },
    values: { a: 4.2, b: 4.7, c: 4.0 },
  },
  {
    id: "revenue",
    label: "Revenue",
    format: { prefix: "$", decimals: 2 },
    values: { a: 18.4, b: 19.1, c: 21.6 },
  },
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
    onVariantChange: fn(),
    onPickWinner: fn(),
  },
  argTypes: {
    status: {
      control: "inline-radio",
      options: ["running", "paused", "concluded"],
    },
    variants: { control: "object" },
    metrics: { control: "object" },
  },
  decorators: [
    (Story) => (
      <div className={cn("flex h-[300px] flex-col items-center", VARIANT_COLORS)}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ExperimentCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference demo: expands, then steps through the metrics. Hover a variant to preview it, click it to pick it. */
export const Overview: Story = { args: { autoPlay: true } };

export const Collapsed: Story = {};
export const Conversion: Story = {
  args: { defaultExpanded: true, defaultMetric: "conversion" },
};
export const Revenue: Story = {
  args: { defaultExpanded: true, defaultMetric: "revenue" },
};
export const Bounce: Story = {
  args: { defaultExpanded: true, defaultMetric: "bounce" },
};
/** A variant picked: the footer shows its numbers and the action to ship it. */
export const Picked: Story = {
  args: { defaultExpanded: true, defaultVariant: "b" },
};
export const Paused: Story = {
  args: { defaultExpanded: true, status: "paused", statusLabel: "Paused" },
};

/** The app owns the expanded state and the active metric. */
export const Controlled: Story = {
  render: (args) => {
    const [expanded, setExpanded] = useState(true);
    const [metric, setMetric] = useState("revenue");
    return (
      <ExperimentCard {...args} expanded={expanded} onExpandedChange={setExpanded} metric={metric} onMetricChange={setMetric} />
    );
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
    defaultVariant: "b",
    locale: "pt-PT",
    labels: {
      metric: "Métrica",
      winner: "Vencedor",
      statuses: {
        running: "A decorrer",
        paused: "Em pausa",
        concluded: "Concluída",
      },
      ahead: (variant, percent) => `${variant} está à frente por ${percent} por cento`,
      variantRow: (name, value, change) => `${name}: ${value}, ${change}`,
      baseline: "base",
      up: (percent) => `mais ${percent} por cento`,
      down: (percent) => `menos ${percent} por cento`,
      stats: (visitors, confidence) =>
        `· ${visitors} visitantes · ${confidence === undefined ? "base" : `${confidence}% de confiança`}`,
      ship: (letter) => `Lançar ${letter}`,
    },
  },
};
