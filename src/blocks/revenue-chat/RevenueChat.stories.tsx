import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RevenueChat, type ChatItem, type StackedBarChart, type WeeklyLineChart } from "./RevenueChat";

const line: WeeklyLineChart = {
  title: "Weekly revenue · Q3 2026 against Q3 2025 · back to school in W35",
  series: ["This year", "Last year"],
  labels: Array.from({ length: 13 }, (_, i) => `W${27 + i}`),
  current: [82, 86, 84, 89, 91, 94, 93, 97, 134, 104, 102, 106, 109],
  previous: [74, 75, 73, 77, 78, 79, 81, 80, 84, 86, 85, 88, 90],
  yTicks: [150, 100, 50],
  xTicks: [0, 6, 12],
  activeIndex: 8,
  hint: "Drag across the chart to ask about those weeks",
};

const bars: StackedBarChart = {
  period: "Q3 2026",
  total: "$1.24M",
  growth: "+18% since Q2",
  yTicks: [800, 400, 0],
  bars: [
    { label: "Europe", total: "$613k", segments: [308, 195, 110], colors: ["#0a8bff", "#14609b", "#173f66"] },
    { label: "North America", total: "$421k", segments: [225, 150, 46], colors: ["#a34cf2", "#6a3a8c", "#4a2f66"] },
    { label: "Asia-Pacific", total: "$161k", segments: [66, 60, 35], colors: ["#14b39a", "#1b7568", "#17504a"] },
    { label: "Latin America", total: "$44k", segments: [20, 14, 10], colors: ["#f0b400", "#a67f10", "#6e5410"] },
  ],
  hint: "Click a bar to ask about it",
};

const items: ChatItem[] = [
  { id: "u1", kind: "user", text: "How did revenue develop last quarter?" },
  {
    id: "a1", kind: "assistant",
    text: "Q3 closed at $1.24M – 18% more than a year ago. Growth was steady through August and jumped in the back-to-school week, then settled about 12% higher than before.",
    stats: [
      { label: "Revenue", value: "$1.24M", delta: "+18.2% vs. last year" },
      { label: "New MRR", value: "$86K", delta: "+9.4% vs. last year" },
      { label: "Churn", value: "2.1%", delta: "−0.6% vs. last year" },
    ],
    line,
    sources: ["Stripe", "HubSpot"],
    followUps: ["Split it by region", "Forecast Q4", "Why did week 35 jump?"],
  },
  { id: "u2", kind: "user", text: "Split it by region", at: 2300 },
  { id: "s2", kind: "status", text: <>Reading <span className="text-fg">Stripe</span> and HubSpot...</>, at: 2300, until: 3500 },
  {
    id: "a2", kind: "assistant", at: 3500,
    text: "Europe still brings in half, but North America grew fastest – up 31% on last quarter. Asia-Pacific is small and flat.",
    bars,
    sources: ["Stripe"],
    followUps: ["Forecast Q4", "Which plans grew in North America?"],
  },
];

const meta = {
  title: "Blocks/Revenue Chat",
  component: RevenueChat,
  tags: ["autodocs"],
  args: { items, autoPlay: true, height: 643, onAsk: fn(), onChartAsk: fn(), onMessageAction: fn() },
  argTypes: { items: { control: false } },
} satisfies Meta<typeof RevenueChat>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/revenue-chat-dark.mp4`): the follow-up question arrives after ~2s and the thread scrolls. */
export const Overview: Story = {};

/** Whole thread at once, no timeline. */
export const Static: Story = { args: { autoPlay: false, items: items.filter((i) => i.kind !== "status") } };

/** Message buttons report to the app; the chart values use another currency. */
export const Actions: Story = { args: { autoPlay: false, items: items.filter((i) => i.kind !== "status"), currency: "EUR", locale: "pt-PT" } };

/** Portuguese texts. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    items: items.filter((i) => i.kind !== "status"),
    fromLabel: "De",
    labels: { copy: "Copiar", download: "Transferir", goodAnswer: "Boa resposta", regenerate: "Gerar de novo", lineChart: (t) => `${t}. Usa as setas para mudar de semana.` },
  },
};
