import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { WorldMap } from "./WorldMap";

const meta = {
  title: "Illustrations/World Map",
  component: WorldMap,
  tags: ["autodocs"],
  args: {
    regions: [
      { value: "europe", label: "Europe" },
      { value: "world", label: "World" },
    ],
    defaultValue: "europe",
    period: 5,
    onValueChange: fn(),
  },
  argTypes: { period: { control: { type: "range", min: 1, max: 15, step: 0.5 } } },
} satisfies Meta<typeof WorldMap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const NoHighlight: Story = { args: { defaultValue: "world" } };
