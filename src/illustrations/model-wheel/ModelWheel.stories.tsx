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

/** Roll it: mouse wheel or trackpad, drag, or the arrow keys when focused. The auto-advance waits while the pointer is on it. */
export const Overview: Story = { args: { interactive: true, label: "Models" } };

/** `interactive` off (the default): a decorative loop that ignores the pointer and lets the page scroll. */
export const Decorative: Story = { args: { interactive: false, label: undefined } };

/** No auto-advance: only the person moves it. `onActiveChange` reports every row. */
export const Rollable: Story = { args: { autoPlay: false, interactive: true, label: "Models" } };
export const Paused: Story = { args: { autoPlay: false, initialIndex: 4 } };
export const Controlled: Story = { args: { active: 3 } };

/** State owned by the app: `active` + `onActiveChange` (autoPlay is ignored while controlled). */
export const ControlledByApp: Story = {
  render: (args) => {
    const [index, setIndex] = useState(3);
    return (
      <div className="flex flex-col items-center gap-4">
        <ModelWheel {...args} active={index} onActiveChange={setIndex} interactive label="Models" />
        <button type="button" onClick={() => setIndex((index + 1) % args.items.length)} className="rounded-md border border-line px-2 py-1 text-[0.75rem] text-fg">
          Next model
        </button>
      </div>
    );
  },
};

/** Opt-in accessible name (the wheel is decorative without it). */
export const Translated: Story = { args: { autoPlay: false, label: "Modelos" } };
