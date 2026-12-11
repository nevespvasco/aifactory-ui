import type { Meta, StoryObj } from "@storybook/react-vite";
import { GradientFloor } from "./GradientFloor";

const meta = {
  title: "Motion/Gradient Floor",
  component: GradientFloor,
  tags: ["autodocs"],
  args: { duration: 3, className: "h-[360px] w-full max-w-[802px] rounded-2xl" },
  argTypes: {
    colors: { control: "object" },
    duration: { control: { type: "range", min: 1, max: 12, step: 0.5 } },
    background: { control: "color" },
  },
} satisfies Meta<typeof GradientFloor>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/motion/gradient-floor-dark.mp4`). */
export const Overview: Story = {};

export const Mint: Story = {
  args: { colors: { warm: "#7cf0c4", cool: "#3fb6a8", band: "#1f7a6a", haze: "#9fe6d4" } },
};

export const Slow: Story = { args: { duration: 8 } };

/** Frozen on the loop's first frame. */
export const Paused: Story = { args: { paused: true } };
