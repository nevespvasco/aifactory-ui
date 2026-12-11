import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ChangeSummary } from "./ChangeSummary";

const meta = {
  title: "Data/Change Summary",
  component: ChangeSummary,
  tags: ["autodocs"],
  args: {
    title: "What's changed",
    period: "This week",
    animate: true,
    items: [
      { id: "users", label: "Active users", summary: "Up 6.1% to 18.2K", direction: "up", sentiment: "positive" },
      { id: "activation", label: "Activation", summary: "Climbed to 41%, up 3 pts", direction: "up", sentiment: "positive" },
      { id: "churn", label: "Churn", summary: "Down to 2.1% from 2.6%", direction: "down", sentiment: "positive" },
      { id: "tickets", label: "Support tickets", summary: "Up 14% to 312", direction: "up", sentiment: "negative" },
    ],
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof ChangeSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/change-summary-dark.mp4`). */
export const Overview: Story = {};

export const Interactive: Story = { args: { onSelect: fn() } };

export const Neutral: Story = {
  args: {
    animate: false,
    items: [
      { id: "nps", label: "NPS", summary: "Holding at 52", direction: "flat", sentiment: "neutral" },
      { id: "refunds", label: "Refunds", summary: "Down 8% to 41", direction: "down", sentiment: "positive" },
    ],
  },
};
