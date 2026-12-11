import type { Meta, StoryObj } from "@storybook/react-vite";
import { TabOverload } from "./TabOverload";

const meta = {
  title: "Illustrations/Tab Overload",
  component: TabOverload,
  tags: ["autodocs"],
  argTypes: {
    count: { control: { type: "range", min: 2, max: 5, step: 1 } },
    stepX: { control: { type: "range", min: 60, max: 200, step: 4 } },
    stepY: { control: { type: "range", min: 0, max: 40, step: 1 } },
  },
} satisfies Meta<typeof TabOverload>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/tab-overload-dark.mp4`). */
export const Overview: Story = {};

export const Pair: Story = { args: { count: 2 } };

export const Dense: Story = { args: { count: 5, stepX: 90 } };

/** With `label` the pile is exposed as one image; without it it stays decorative. */
export const Labelled: Story = { args: { label: "A pile of browser windows" } };

export const Translated: Story = { args: { label: "Uma pilha de janelas do navegador" } };
