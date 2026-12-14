import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { DeepSeekIcon, MetaIcon, MistralIcon, QwenIcon } from "@/illustrations/_parts/logos";
import { ModelFit } from "./ModelFit";

const Apple = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="currentColor">
    <path d="M11.2 8.5c0-1.6 1.3-2.4 1.4-2.4-.8-1.1-2-1.3-2.4-1.3-1-.1-2 .6-2.5.6s-1.3-.6-2.2-.6C4.4 4.8 3.3 5.5 2.7 6.6c-1.2 2.1-.3 5.2.9 6.9.6.8 1.2 1.7 2.1 1.7.8 0 1.2-.5 2.2-.5s1.3.5 2.2.5 1.4-.8 2-1.7c.6-.9.9-1.8.9-1.9 0 0-1.8-.7-1.8-3.1ZM9.6 3.6c.5-.6.8-1.4.7-2.2-.7 0-1.5.5-2 1.1-.4.5-.8 1.3-.7 2.1.8.1 1.5-.4 2-1Z" />
  </svg>
);
const Sparkle = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M8 1c.5 3.6 3.4 6.5 7 7-3.6.5-6.5 3.4-7 7-.5-3.6-3.4-6.5-7-7 3.6-.5 6.5-3.4 7-7Z" fill="#3b7bff" />
  </svg>
);

const meta = {
  title: "AI/Model Fit",
  component: ModelFit,
  tags: ["autodocs"],
  args: {
    device: { name: "MacBook Pro M3 Max", detail: "36 GB memory", icon: <Apple /> },
    freeGb: 28,
    scaleGb: 45,
    quantizations: [
      { id: "q4", label: "Q4" },
      { id: "q5", label: "Q5" },
      { id: "q8", label: "Q8" },
      { id: "f16", label: "F16" },
    ],
    models: [
      { id: "llama-3.1", name: "Llama 3.1", params: "8B", icon: <MetaIcon />, sizes: { q4: 5.4, q5: 6.3, q8: 9.1, f16: 16.6 } },
      { id: "qwen-2.5", name: "Qwen 2.5", params: "14B", icon: <QwenIcon />, sizes: { q4: 9, q5: 10.6, q8: 15.5, f16: 28.6 } },
      { id: "mistral-small-3", name: "Mistral Small 3", params: "24B", icon: <MistralIcon />, sizes: { q4: 15, q5: 17.7, q8: 26.1, f16: 48.6 } },
      { id: "gemma-2", name: "Gemma 2", params: "27B", icon: <Sparkle />, sizes: { q4: 16.8, q5: 19.8, q8: 29.3, f16: 54.6 } },
      { id: "deepseek-r1", name: "DeepSeek R1", params: "32B", icon: <DeepSeekIcon />, sizes: { q4: 19.8, q5: 23.4, q8: 34.6, f16: 64.6 } },
      { id: "llama-3.3", name: "Llama 3.3", params: "70B", icon: <MetaIcon />, sizes: { q4: 42.6, q5: 50.5, q8: 75, f16: 141 } },
    ],
    countUp: true,
    onQuantizationChange: fn(),
  },
} satisfies Meta<typeof ModelFit>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};

/** Full precision: only the smallest model still fits. */
export const FullPrecision: Story = { args: { defaultQuantization: "f16" } };

/** The quantization held by the app. */
export const Controlled: Story = {
  render: function Render(args) {
    const [q, setQ] = useState("q8");
    return (
      <ModelFit
        {...args}
        quantization={q}
        onQuantizationChange={(id) => {
          setQ(id);
          args.onQuantizationChange?.(id);
        }}
      />
    );
  },
};

export const Empty: Story = { args: { models: [] } };
