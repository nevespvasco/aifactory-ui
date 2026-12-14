import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Zap } from "lucide-react";
import { ToolActivity, type ToolActivityDay, type ToolActivityTool } from "./ToolActivity";

const tools: ToolActivityTool[] = [
  { id: "search", label: "Web search", color: "#2f9bff" },
  { id: "browser", label: "Browser", color: "#f45cae" },
  { id: "code", label: "Code", color: "#b77cf5" },
  { id: "files", label: "Files", color: "#14b3f0" },
  { id: "crm", label: "CRM", color: "#f28a2e" },
];

// rows = tools, columns = days 13..26 (calls per tool and day; the last column is today and starts empty)
const counts = [
  [31, 87, 48, 49, 69, 61, 46, 70, 28, 79, 54, 97, 66, 0],
  [71, 59, 69, 60, 0, 67, 62, 31, 40, 37, 47, 23, 35, 0],
  [31, 97, 0, 0, 0, 0, 0, 72, 79, 0, 66, 0, 0, 0],
  [58, 0, 0, 0, 33, 39, 0, 0, 0, 84, 0, 0, 97, 0],
  [0, 0, 91, 67, 36, 55, 91, 33, 0, 0, 0, 97, 0, 0],
];
const days: ToolActivityDay[] = Array.from({ length: 14 }, (_, c) => ({
  label: String(13 + c),
  tick: c % 4 === 1,
  counts: counts.map((row) => row[c]),
}));

const meta = {
  title: "Charts/Tool Activity",
  component: ToolActivity,
  tags: ["autodocs"],
  args: {
    title: "Research agent activity",
    icon: <Zap fill="currentColor" strokeWidth={0} />,
    tools,
    days,
    previousCalls: 1770,
    live: true,
    interval: 700,
    callsPerTick: 4,
    liveRows: [0, 0, 1, 0, 4],
    onAction: fn(),
  },
  argTypes: { icon: { control: false }, tools: { control: false }, days: { control: false } },
} satisfies Meta<typeof ToolActivity>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/tool-activity-dark.mp4`). */
export const Overview: Story = {};

export const Static: Story = {
  args: { live: false, previousCalls: 1770, days: days.map((d, i) => (i === 13 ? { ...d, counts: [8, 4, 0, 0, 0] } : d)) },
};

export const Disabled: Story = { args: { live: false, disabled: true } };

/** Every UI text replaced through props and `labels`, counts formatted for another locale. */
export const Translated: Story = {
  args: {
    live: false,
    title: "Atividade do agente de pesquisa",
    todayLabel: "Hoje",
    unit: "chamadas",
    actionLabel: "Abrir",
    locale: "pt-PT",
    previousCalls: 17_700,
    labels: {
      caption: (days, tools) => `${days} dias · ${tools} ferramentas`,
      summary: ({ total, days, tools }) => `${total} chamadas em ${days} dias com ${tools.join(", ")}`,
    },
  },
};
