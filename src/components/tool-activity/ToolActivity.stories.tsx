import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Zap } from "lucide-react";
import { ToolActivity, type ToolActivityDay, type ToolActivityTool } from "./ToolActivity";

const tools: ToolActivityTool[] = [
  { id: "search", label: "Web search", color: "#3b9af0" },
  { id: "browser", label: "Browser", color: "#ec5fa8" },
  { id: "code", label: "Code", color: "#b57bf0" },
  { id: "files", label: "Files", color: "#25b4e8" },
  { id: "crm", label: "CRM", color: "#f08a2c" },
];

// rows = tools, columns = days 13..26 (levels 0-3 from the recording, last column is today)
const levels = [
  [1, 3, 2, 2, 2, 2, 2, 2, 1, 3, 2, 3, 2, 0],
  [1, 3, 3, 3, 0, 3, 3, 2, 2, 2, 3, 1, 2, 0],
  [1, 3, 0, 0, 0, 0, 0, 3, 3, 0, 2, 0, 0, 0],
  [1, 0, 0, 0, 2, 2, 0, 0, 0, 3, 0, 0, 3, 0],
  [0, 0, 3, 2, 2, 2, 3, 1, 0, 0, 0, 3, 0, 0],
];
const days: ToolActivityDay[] = Array.from({ length: 14 }, (_, c) => ({
  label: String(13 + c),
  tick: c % 4 === 1,
  counts: levels.map((row) => row[c] * 12),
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
    interval: 190,
    onAction: fn(),
  },
  argTypes: { icon: { control: false }, tools: { control: false }, days: { control: false } },
} satisfies Meta<typeof ToolActivity>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/tool-activity-dark.mp4`). */
export const Overview: Story = {};

export const Static: Story = {
  args: { live: false, previousCalls: 1770, days: days.map((d, i) => (i === 13 ? { ...d, counts: [8, 6, 0, 0, 6] } : d)) },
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
