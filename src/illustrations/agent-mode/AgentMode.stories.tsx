import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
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
/** With `onModeClick` the mode pill becomes a real button. */
export const Interactive: Story = { args: { onModeClick: fn(), label: "Agent composer" } };
export const Translated: Story = { args: { placeholder: "Pergunta qualquer coisa", mode: "Agente", label: "Compositor do agente" } };
export const Still: Story = { args: { autoPlay: false, cursor: false } };
