import type { Meta, StoryObj } from "@storybook/react-vite";
import { ApricotGradient } from "./ApricotGradient";

const meta = {
  title: "Motion/Apricot Gradient",
  component: ApricotGradient,
  tags: ["autodocs"],
  parameters: { stage: false },
  args: { speed: 1, className: "h-[520px] w-full rounded-[18px]" },
  argTypes: {
    colors: { control: "object" },
    speed: { control: { type: "range", min: 0, max: 4, step: 0.1 } },
    scale: { control: { type: "range", min: 0.5, max: 4, step: 0.1 } },
    warp: { control: { type: "range", min: 0, max: 2, step: 0.1 } },
    topFade: { control: { type: "range", min: 0, max: 1, step: 0.05 } },
  },
} satisfies Meta<typeof ApricotGradient>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/motion/apricot-gradient-dark.mp4`). */
export const Overview: Story = {};

export const Slow: Story = { args: { speed: 0.4 } };

export const Frozen: Story = { args: { paused: true } };
