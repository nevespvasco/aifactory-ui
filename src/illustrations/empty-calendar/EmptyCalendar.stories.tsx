import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { EmptyCalendar } from "./EmptyCalendar";

const meta = {
  title: "Illustrations/Empty Calendar",
  component: EmptyCalendar,
  tags: ["autodocs"],
  args: { title: "Calendar", badge: "Empty", action: "Join meeting" },
  argTypes: { glow: { control: "object" }, actionIcon: { control: false } },
} satisfies Meta<typeof EmptyCalendar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/empty-calendar-dark.mp4`). */
export const Overview: Story = {};

export const Cool: Story = { args: { glow: ["rgba(60,130,200,0.5)", "rgba(110,90,200,0.5)"] } };

/** With `onAction` the front card's button is enabled. */
export const Interactive: Story = { args: { onAction: fn(), label: "Empty calendar" } };

export const Translated: Story = { args: { title: "Calendário", badge: "Vazio", action: "Entrar na reunião", label: "Calendário vazio" } };
