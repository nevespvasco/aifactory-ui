import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RegionDach } from "./RegionDach";

const meta = {
  title: "Illustrations/Region DACH",
  component: RegionDach,
  tags: ["autodocs"],
  args: {
    regions: [
      { value: "dach", label: "DACH" },
      { value: "europe", label: "Europe" },
    ],
    defaultValue: "dach",
    period: 6,
    traced: true,
    onValueChange: fn(),
  },
  argTypes: { period: { control: { type: "range", min: 1, max: 15, step: 0.5 } } },
} satisfies Meta<typeof RegionDach>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Untraced: Story = { args: { traced: false } };
