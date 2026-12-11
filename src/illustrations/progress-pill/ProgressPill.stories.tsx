import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ProgressPill } from "./ProgressPill";

const stages = [
  { from: 0, label: "Read 24 sources" },
  { from: 35, label: "Pull the numbers" },
  { from: 60, label: "Draft the report" },
];

const meta = {
  title: "Illustrations/Progress Pill",
  component: ProgressPill,
  tags: ["autodocs"],
  args: { title: "Q3 revenue report", agent: "Analyst", stages, autoPlay: true, onProgressChange: fn() },
  argTypes: { progress: { control: { type: "range", min: 0, max: 100 } } },
} satisfies Meta<typeof ProgressPill>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/progress-pill-dark.mp4`). */
export const Overview: Story = {};
export const Midway: Story = { args: { progress: 44 } };
export const Drafting: Story = { args: { progress: 76 } };

/** State owned by the app: the slider drives the pill. */
export const Controlled: Story = {
  render: (args) => {
    const [progress, setProgress] = useState(30);
    return (
      <div className="flex flex-col gap-4">
        <ProgressPill {...args} progress={progress} />
        <input type="range" min={0} max={100} value={progress} onChange={(e) => setProgress(Number(e.target.value))} aria-label="Progress" />
      </div>
    );
  },
};

export const Translated: Story = {
  args: {
    title: "Relatório de receitas do T3",
    agent: "Analista",
    progress: 44,
    stages: [
      { from: 0, label: "A ler 24 fontes" },
      { from: 35, label: "A obter os números" },
      { from: 60, label: "A redigir o relatório" },
    ],
  },
};
