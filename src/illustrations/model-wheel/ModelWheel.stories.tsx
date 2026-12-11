import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ModelWheel } from "./ModelWheel";
import { ClaudeIcon, DeepSeekIcon, GeminiIcon, MetaIcon, MistralIcon, OpenAIIcon, PerplexityIcon, QwenIcon } from "../_parts";

const items = [
  { label: "Gemini", icon: <GeminiIcon /> },
  { label: "ChatGPT", icon: <OpenAIIcon style={{ color: "#e8e8ea" }} /> },
  { label: "Claude", icon: <ClaudeIcon /> },
  { label: "Llama", icon: <MetaIcon /> },
  { label: "Qwen", icon: <QwenIcon /> },
  { label: "Mistral", icon: <MistralIcon /> },
  { label: "DeepSeek", icon: <DeepSeekIcon /> },
  { label: "Perplexity", icon: <PerplexityIcon /> },
];

const meta = {
  title: "Illustrations/Model Wheel",
  component: ModelWheel,
  tags: ["autodocs"],
  args: { items, initialIndex: 2, autoPlay: true, interval: 2000, onActiveChange: fn() },
  argTypes: { interval: { control: { type: "range", min: 500, max: 5000, step: 100 } } },
} satisfies Meta<typeof ModelWheel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Paused: Story = { args: { autoPlay: false, initialIndex: 4 } };
export const Controlled: Story = { args: { active: 3 } };

/** State owned by the app: `active` + `onActiveChange` (autoPlay is ignored while controlled). */
export const ControlledByApp: Story = {
  render: (args) => {
    const [index, setIndex] = useState(3);
    return (
      <div className="flex flex-col items-center gap-4">
        <ModelWheel {...args} active={index} onActiveChange={setIndex} />
        <button type="button" onClick={() => setIndex((index + 1) % args.items.length)} className="rounded-md border border-line px-2 py-1 text-[0.75rem] text-fg">
          Next model
        </button>
      </div>
    );
  },
};

/** Opt-in accessible name (the wheel is decorative without it). */
export const Translated: Story = { args: { autoPlay: false, label: "Modelos" } };
