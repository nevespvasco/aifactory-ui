import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CoverFlow, type CoverFlowItem } from "./CoverFlow";

// Only "Blush" and its hex pair are readable in the recording; the other swatch names and
// colours are neutral placeholders sampled from the side covers.
// placeholder: not shown in recording (swatch names/colours other than "Blush").
const items: CoverFlowItem[] = [
  { name: "Graphite", from: "#c4c4c4", to: "#8a8a8d" },
  { name: "Sage", from: "#cfe0d9", to: "#9db8ae" },
  { name: "Periwinkle", from: "#cdd3e4", to: "#9aa6c4" },
  { name: "Moss", from: "#d4dfd2", to: "#9aaa9a" },
  { name: "Blush", from: "#FDF2F8", to: "#F5B5D6" },
  { name: "Sand", from: "#e2ddcc", to: "#aaa48e" },
  { name: "Lavender", from: "#d6d2ea", to: "#a19dc4" },
  { name: "Mist", from: "#cfe0e6", to: "#9fbcc8" },
  { name: "Clay", from: "#e2cfc2", to: "#b39a8c" },
  { name: "Ink", from: "#5a5a5e", to: "#343437" },
];

const meta = {
  title: "Illustrations/Cover Flow",
  component: CoverFlow,
  tags: ["autodocs"],
  parameters: { stage: false },
  args: { items, defaultIndex: 4, onActiveChange: fn() },
  argTypes: { items: { control: false }, activeIndex: { control: { type: "number", min: 0, max: 9 } } },
} satisfies Meta<typeof CoverFlow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/cover-flow-dark.mp4`). */
export const Overview: Story = {};

export const FirstCover: Story = { args: { defaultIndex: 0 } };

export const LastCover: Story = { args: { defaultIndex: 9 } };

/** State owned by the app: `activeIndex` + `onActiveChange`. */
export const Controlled: Story = {
  render: (args) => {
    const [index, setIndex] = useState(2);
    return <CoverFlow {...args} activeIndex={index} onActiveChange={setIndex} />;
  },
};

export const Translated: Story = {
  args: { labels: { covers: "Capas", previous: "Anterior", next: "Seguinte", cover: (n, s) => `${n}${s ? " (selecionada)" : ""}`, show: (n) => `Mostrar ${n}`, empty: "Sem capas" } },
};

export const Empty: Story = { args: { items: [], defaultIndex: 0 } };
