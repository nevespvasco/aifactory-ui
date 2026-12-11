import type { Meta, StoryObj } from "@storybook/react-vite";
import { GlowKeyboard } from "./GlowKeyboard";

const meta = {
  title: "Illustrations/Glow Keyboard",
  component: GlowKeyboard,
  tags: ["autodocs"],
  parameters: { stage: false },
  // The recording ends mid-sentence ("Find a qw"), so that is all the copy there is.
  args: { text: "Find a qw", placeholder: "Ask AI anything...", startDelay: 1650, keyInterval: 500, holdDuration: 2500 },
  argTypes: {
    startDelay: { control: { type: "range", min: 0, max: 4000, step: 50 } },
    keyInterval: { control: { type: "range", min: 100, max: 1200, step: 50 } },
    holdDuration: { control: { type: "range", min: 0, max: 6000, step: 100 } },
    colors: { control: "object" },
  },
} satisfies Meta<typeof GlowKeyboard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/glow-keyboard-dark.mp4`). */
export const Overview: Story = {};

export const PlayOnce: Story = { args: { holdDuration: 0 } };

export const Mint: Story = { args: { colors: { floor: "#8ff0d0", haze: "#58d0b0", cool: "#3fb6a8", warm: "#f0c050", band: "#1f7a6a" } } };
