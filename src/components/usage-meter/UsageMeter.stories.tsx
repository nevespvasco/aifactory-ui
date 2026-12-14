import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { UsageMeter, type UsagePeriod } from "./UsageMeter";

const CHAT = "#4fb0fe";
const SEARCH = "rgb(77 141 255 / 0.62)";
const IMAGE = "rgb(77 141 255 / 0.4)";
const API = "rgb(77 141 255 / 0.22)";

/** Names of the days, a 30-day window starting on Nov 23. */
const dayLabels = Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 10, 23 + i)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" }));

const periods: UsagePeriod[] = [
  {
    id: "month",
    label: "This month",
    used: 7420,
    limit: 10000,
    breakdown: [
      { label: "Chat", value: 3980, color: CHAT },
      { label: "Search", value: 1640, color: SEARCH },
      { label: "Image", value: 1120, color: IMAGE },
      { label: "API", value: 680, color: API },
    ],
    daily: [...[257, 357, 149, 124, 465, 365, 398, 390, 398, 158, 158, 473, 332, 398, 465, 531, 191, 158, 382, 531, 498, 490], ...Array<null>(8).fill(null)],
    dayLabels,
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
      { label: "Chat", value: 5210, color: CHAT },
      { label: "Search", value: 2140, color: SEARCH },
      { label: "Image", value: 1690, color: IMAGE },
      { label: "API", value: 960, color: API },
    ],
    daily: [100, 174, 407, 290, 324, 307, 315, 174, 174, 266, 274, 266, 274, 257, 174, 158, 365, 315, 299, 490, 299, 224, 133, 514, 415, 357, 456, 531, 141, 174],
    dayLabels: Array.from({ length: 30 }, (_, i) => new Date(Date.UTC(2026, 9, 24 + i)).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" })),
    quotas: [
      { label: "Seats", used: 10, limit: 10 },
      { label: "Storage", used: 2.9, limit: 5, unit: "GB", precision: 1 },
      { label: "Projects", used: 11, limit: null },
    ],
  },
  {
    id: "7d",
    label: "7 days",
    used: 2140,
    limit: 10000,
    breakdown: [
      { label: "Chat", value: 1260, color: CHAT },
      { label: "Search", value: 540, color: SEARCH },
      { label: "API", value: 340, color: API },
    ],
    daily: [284, 466, 520, 408, 240, 171, 439],
    dayLabels: dayLabels.slice(15, 22),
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
    description: ["Pro plan", "Resets in 9 days"],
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
    description: ["Plano Pro", "Renova em 9 dias"],
    unit: "créditos",
    locale: "pt-PT",
    defaultPeriod: "month",
    labels: {
      period: "Período",
      used: (unit) => `${unit} usados`,
      ofLimit: (limit, unit) => `de ${limit} ${unit}`,
      perDay: "Por dia",
      average: (value) => <>Média {value} / dia</>,
      categories: (used, limit, unit) => `${used} de ${limit} ${unit} usados – as setas leem cada categoria`,
      dailyUsage: (avg, name, unit) => `${name}, por dia, média de ${avg} ${unit} – as setas leem cada dia`,
      amount: (value, unit) => `${value} ${unit}`,
      quotas: "Limites do plano",
      unlimitedQuota: (label, used) => `${label}: ${used}, ilimitado`,
      limitAnnouncement: (name, used, limit, unit) => `${name}: limite atingido, ${used} de ${limit} ${unit} usados`,
      atLimit: "No limite",
      quotaOf: "de",
      limitReached: "Limite atingido",
      nearLimit: "Perto do limite",
      left: (amount, unit) => `Restam ${amount} ${unit}`,
      upgrade: "Atualizar",
      addCredits: "Adicionar créditos",
    },
  },
};
