import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { UsageMeter, type UsagePeriod } from "./UsageMeter";

const colors = ["#4aa3f5", "#3d62b0", "#33508e", "#2a3d6b"];
const scale = (hs: number[], total: number) => {
  const k = total / hs.reduce((a, b) => a + b, 0);
  return hs.map((h) => Math.round(h * k));
};

const periods: UsagePeriod[] = [
  {
    id: "month",
    label: "This month",
    used: 7420,
    limit: 10000,
    breakdown: [
      { label: "Chat", value: 3980, color: colors[0] },
      { label: "Search", value: 1640, color: colors[1] },
      { label: "Image", value: 1120, color: colors[2] },
      { label: "API", value: 680, color: colors[3] },
    ],
    daily: [
      ...scale([15, 21.5, 9, 7.5, 28, 22, 24, 24, 24, 9, 9, 28.5, 20, 24, 28, 32, 11.5, 9, 23, 32, 30, 29.5], 7420),
      ...Array<null>(8).fill(null),
    ],
    quotas: [
      { label: "Seats", used: 8, limit: 10 },
      { label: "Storage", used: 3.2, limit: 5, unit: "GB", precision: 1 },
      { label: "Projects", used: 12, limit: null },
    ],
  },
  {
    id: "last",
    label: "Last month",
    used: 10000,
    limit: 10000,
    breakdown: [
      { label: "Chat", value: 5210, color: colors[0] },
      { label: "Search", value: 2140, color: colors[1] },
      { label: "Image", value: 1690, color: colors[2] },
      { label: "API", value: 960, color: colors[3] },
    ],
    daily: scale(
      [13.5, 23, 24.5, 17.5, 8.5, 8.5, 19, 23, 23.5, 16, 16.5, 7, 7, 15.5, 23, 20.5, 22, 19, 8, 13, 18, 29.5, 18, 31, 25, 9.5, 12.5, 32, 18.5, 23],
      10000,
    ),
    quotas: [
      { label: "Seats", used: 10, limit: 10 },
      { label: "Storage", used: 2.9, limit: 5, unit: "GB", precision: 1 },
      { label: "Projects", used: 11, limit: null },
    ],
  },
  {
    id: "7d",
    label: "7 days",
    used: 2410,
    limit: 10000,
    breakdown: [
      { label: "Chat", value: 1290, color: colors[0] },
      { label: "Search", value: 540, color: colors[1] },
      { label: "Image", value: 370, color: colors[2] },
      { label: "API", value: 210, color: colors[3] },
    ],
    daily: [410, 180, 150, 400, 520, 480, 270],
    quotas: [
      { label: "Seats", used: 8, limit: 10 },
      { label: "Storage", used: 3.2, limit: 5, unit: "GB", precision: 1 },
      { label: "Projects", used: 12, limit: null },
    ],
  },
];

const meta = {
  title: "Data/Usage Meter",
  component: UsageMeter,
  tags: ["autodocs"],
  args: {
    name: "Acme AI",
    description: "Pro plan  ·  Resets in 9 days",
    unit: "credits",
    periods,
    onPeriodChange: fn(),
    onUpgrade: fn(),
    onAddCredits: fn(),
  },
  argTypes: { periods: { control: false } },
} satisfies Meta<typeof UsageMeter>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/usage-meter-dark.mp4`): counts up on mount; switch to "Last month" for the limit state. */
export const Overview: Story = {};

/** Second half of the recording: the limit is reached. */
export const LimitReached: Story = { args: { defaultPeriod: "last" } };

export const SevenDays: Story = { args: { defaultPeriod: "7d" } };

export const NoAnimation: Story = { args: { duration: 0 } };

/** The app owns the selected period. */
export const Controlled: Story = {
  render: (args) => {
    const [period, setPeriod] = useState("7d");
    return <UsageMeter {...args} period={period} onPeriodChange={setPeriod} />;
  },
};

/** Every UI text replaced through `labels`, numbers through `locale`. */
export const Translated: Story = {
  args: {
    name: "Acme IA",
    description: "Plano Pro  ·  Renova em 9 dias",
    unit: "créditos",
    locale: "pt-PT",
    defaultPeriod: "month",
    labels: {
      period: "Período",
      used: (unit) => `${unit} usados`,
      ofLimit: (limit, unit) => `de ${limit} ${unit}`,
      perDay: "Por dia",
      average: (value) => <>Média {value} / dia</>,
      dailyUsage: (avg) => `Utilização diária, média de ${avg} por dia`,
      quotaOf: "de",
      limitReached: "Limite atingido",
      nearLimit: "Perto do limite",
      left: (amount, unit) => `Restam ${amount} ${unit}`,
      upgrade: "Atualizar",
      addCredits: "Adicionar créditos",
    },
  },
};
