import type { Meta, StoryObj } from "@storybook/react-vite";
import { AgentMode } from "./AgentMode";

const meta = {
  title: "Illustrations/Agent Mode",
  component: AgentMode,
  tags: ["autodocs"],
  args: { placeholder: "Ask anything", mode: "Agent", cursor: true, autoPlay: true },
  argTypes: { colors: { control: "object" } },
  parameters: { layout: "centered" },
} satisfies Meta<typeof AgentMode>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/agent-mode-dark.mp4`). */
export const Overview: Story = {};
export const Still: Story = { args: { autoPlay: false, cursor: false } };
