import type { Meta, StoryObj } from "@storybook/react-vite";
import { FrostCloud } from "./FrostCloud";

const meta = {
  title: "Illustrations/Frost Cloud",
  component: FrostCloud,
  tags: ["autodocs"],
  parameters: { stage: false },
  argTypes: {
    floatDuration: { control: { type: "range", min: 0, max: 12, step: 0.5 } },
    floatAmplitude: { control: { type: "range", min: 0, max: 24, step: 1 } },
    core: { control: "color" },
    rim: { control: "color" },
  },
} satisfies Meta<typeof FrostCloud>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/frost-cloud-dark.mp4`). */
export const Overview: Story = {};

export const Still: Story = { args: { floatDuration: 0, eyes: { x: [0, 0], times: [0, 1], duration: 1 } } };

export const SlowFloat: Story = { args: { floatDuration: 10, floatAmplitude: 14 } };
