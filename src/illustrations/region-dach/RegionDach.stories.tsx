import { useState } from "react";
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

/** State owned by the app: the map follows `value` and reports picks through `onValueChange`. */
export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState("dach");
    return <RegionDach {...args} value={value} onValueChange={(v) => { setValue(v); args.onValueChange?.(v); }} />;
  },
};

/** With `label` the map is exposed as one image; the dropdown keeps its own name. */
export const Labelled: Story = { args: { label: "Map of Germany, Austria and Switzerland" } };

export const Translated: Story = {
  args: {
    label: "Mapa da Alemanha, Áustria e Suíça",
    labels: { region: "Região" },
    regions: [
      { value: "dach", label: "DACH" },
      { value: "europe", label: "Europa" },
    ],
  },
};
