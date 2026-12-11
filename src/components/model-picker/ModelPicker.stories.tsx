import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Globe, Lightbulb, Sparkle } from "lucide-react";
import { ModelPicker } from "./ModelPicker";

const meta = {
  title: "AI/Model Picker",
  component: ModelPicker,
  tags: ["autodocs"],
  args: {
    placeholder: "Ask anything...",
    metrics: [
      { id: "speed", label: "Speed" },
      { id: "quality", label: "Quality" },
      { id: "cost", label: "Cost" },
    ],
    models: [
      { id: "opus", name: "Opus 5.5", description: "Hardest problems", badge: "O", scores: { speed: 2, quality: 5, cost: 5 }, latency: 2.1, price: 25 },
      { id: "sonnet", name: "Sonnet 5.5", description: "Everyday work", badge: "S", scores: { speed: 4, quality: 4, cost: 3 }, latency: 0.9, price: 15 },
      { id: "haiku", name: "Haiku 5.5", description: "Quick and light", badge: "H", scores: { speed: 5, quality: 3, cost: 1 }, latency: 0.4, price: 4 },
      { id: "auto", name: "Auto", description: "Picks per message", badge: <Sparkle fill="currentColor" /> },
    ],
    defaultValue: "sonnet",
    options: [
      { id: "thinking", label: "Extended thinking", icon: <Lightbulb /> },
      { id: "web", label: "Web search", icon: <Globe /> },
    ],
    onValueChange: fn(),
    onOptionChange: fn(),
    onSubmit: fn(),
  },
  argTypes: { models: { control: false }, options: { control: false } },
  decorators: [
    (Story) => (
      <div className="flex min-h-[424px] flex-col self-center pt-[17px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ModelPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: the composer with the model menu open. */
export const Overview: Story = { args: { defaultOpen: true } };

export const Closed: Story = {};

export const Disabled: Story = { args: { disabled: true } };
