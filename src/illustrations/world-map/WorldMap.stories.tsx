import { useState } from "react";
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

/** State owned by the app: the map follows `value` and reports picks through `onValueChange`. */
export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState("europe");
    return <WorldMap {...args} value={value} onValueChange={(v) => { setValue(v); args.onValueChange?.(v); }} />;
  },
};

/** With `label` the map is exposed as one image; the dropdown keeps its own name. */
export const Labelled: Story = { args: { label: "World map" } };

export const Translated: Story = {
  args: {
    label: "Mapa-múndi",
    labels: { region: "Região" },
    regions: [
      { value: "europe", label: "Europa" },
      { value: "world", label: "Mundo" },
    ],
  },
};
