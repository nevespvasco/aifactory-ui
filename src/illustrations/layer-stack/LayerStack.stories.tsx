import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Activity, Cpu, Database, Plug, Zap } from "lucide-react";
import { LayerStack, type LayerStackItem } from "./LayerStack";

// placeholder: not shown in recording (rows 4-5: icons Cpu/Activity and their copy are stand-ins).
// Icons for rows 4 and 5 are not readable in the recording (it ends on row 3): Cpu and Activity stand in.
const items: LayerStackItem[] = [
  { title: "Triggered by events", tag: "Webhooks", icon: Zap },
  { title: "Grounded in your data", tag: "Context", icon: Database },
  { title: "Connected to your apps", tag: "APIs", icon: Plug },
  { title: "Works with any model", tag: "Routing", icon: Cpu },
  { title: "Traced at every step", tag: "Logs", icon: Activity },
];

const meta = {
  title: "Illustrations/Layer Stack",
  component: LayerStack,
  tags: ["autodocs"],
  args: { items, autoPlay: true, interval: 2500, onActiveChange: fn() },
  argTypes: {
    activeIndex: { control: { type: "number", min: 0, max: 4 } },
    interval: { control: { type: "range", min: 800, max: 6000, step: 100 } },
    accent: { control: "color" },
    items: { control: false },
  },
} satisfies Meta<typeof LayerStack>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/layer-stack-dark.mp4`). */
export const Overview: Story = {};

export const Manual: Story = { args: { autoPlay: false, defaultIndex: 3 } };

export const Violet: Story = { args: { autoPlay: false, defaultIndex: 1, accent: "#b196ff" } };

/** State owned by the app: `activeIndex` + `onActiveChange` (autoPlay is ignored while controlled). */
export const Controlled: Story = {
  render: (args) => {
    const [index, setIndex] = useState(2);
    return <LayerStack {...args} activeIndex={index} onActiveChange={setIndex} />;
  },
};

export const Translated: Story = {
  args: {
    autoPlay: false,
    labels: { layers: "Camadas" },
    items: [
      { title: "Acionado por eventos", tag: "Webhooks", icon: Zap },
      { title: "Baseado nos teus dados", tag: "Contexto", icon: Database },
      { title: "Ligado às tuas apps", tag: "APIs", icon: Plug },
    ],
  },
};
