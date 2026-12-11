import type { Meta, StoryObj } from "@storybook/react-vite";
import { AnimatedGradient } from "./AnimatedGradient";

const meta = {
  title: "Motion/Animated Gradient",
  component: AnimatedGradient,
  tags: ["autodocs"],
  parameters: { stage: false },
  args: {
    colors: ["#121214", "#7a3a22", "#e8975f", "#832d5c"],
    speed: 1,
    scale: 1,
    warp: 1,
    topFade: 0.3,
    className: "h-[520px] w-full rounded-[18px]",
  },
  argTypes: {
    colors: { control: "object" },
    speed: { control: { type: "range", min: 0, max: 4, step: 0.1 } },
    scale: { control: { type: "range", min: 0.5, max: 4, step: 0.1 } },
    warp: { control: { type: "range", min: 0, max: 2, step: 0.1 } },
    topFade: { control: { type: "range", min: 0, max: 1, step: 0.05 } },
  },
} satisfies Meta<typeof AnimatedGradient>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Shared primitive behind `ApricotGradient`, `IrisGradient` and `LagoonGradient`. */
export const Playground: Story = {};

export const Frozen: Story = { args: { paused: true } };
