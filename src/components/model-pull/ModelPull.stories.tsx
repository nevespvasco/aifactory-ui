import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Braces, FileText, Layers, Type } from "lucide-react";
import { QwenIcon } from "@/illustrations/_parts/logos";
import { ModelPull, type ModelPullStage } from "./ModelPull";

const icon = { strokeWidth: 1.75 };

const meta = {
  title: "AI/Model Pull",
  component: ModelPull,
  tags: ["autodocs"],
  args: {
    model: { name: "Qwen 2.5 Coder 7B", icon: <QwenIcon /> },
    files: [
      { id: "w1", name: "Weights", part: { index: 1, count: 3 }, icon: <Layers {...icon} />, size: 1.6e9, weight: 1.054 },
      { id: "w2", name: "Weights", part: { index: 2, count: 3 }, icon: <Layers {...icon} />, size: 1.6e9, weight: 0.928, startAfter: 360 },
      { id: "w3", name: "Weights", part: { index: 3, count: 3 }, icon: <Layers {...icon} />, size: 1.5e9, startAfter: 840 },
      { id: "tokenizer", name: "Tokenizer", icon: <Type {...icon} />, size: 7e6, rate: 19.45e6 },
      { id: "template", name: "Template", icon: <Braces {...icon} />, size: 1.6e3, rate: 20e3, startAfter: 120 },
      { id: "license", name: "License", icon: <FileText {...icon} />, size: 11.3e3, rate: 120e3, startAfter: 120 },
    ],
    speed: 472e6,
    bandwidth: 498.81e6,
    autoPlay: true,
    onReceivedChange: fn(),
    onStageChange: fn(),
  },
} satisfies Meta<typeof ModelPull>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The download plays by itself: the shards fill at their own rates, the small files land first. */
export const Overview: Story = {};

/** A still frame, driven by the app. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: function Render(args) {
    const [received] = useState({ w1: 1.2e9, w2: 0.9e9, w3: 0.4e9, tokenizer: 7e6, template: 1.6e3, license: 11.3e3 });
    return <ModelPull {...args} received={received} />;
  },
};

/** Every file is in; the model is loaded. */
export const Ready: Story = {
  args: {
    autoPlay: false,
    defaultStage: "ready" satisfies ModelPullStage,
    defaultReceived: { w1: 1.6e9, w2: 1.6e9, w3: 1.5e9, tokenizer: 7e6, template: 1.6e3, license: 11.3e3 },
  },
};

export const Empty: Story = { args: { files: [], autoPlay: false } };
