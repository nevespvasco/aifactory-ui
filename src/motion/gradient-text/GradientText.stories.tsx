import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { motion } from "motion/react";
import { Button } from "@/components/button";
import { GradientText } from "./GradientText";

// Reuses: Button (Replay).
const meta = {
  title: "Motion/Gradient Text",
  component: GradientText,
  tags: ["autodocs"],
  args: { children: "feel.", colors: ["#f472b6", "#c084fc", "#8b8cf8"], angle: 90, duration: 1.1 },
  argTypes: {
    colors: { control: "object" },
    angle: { control: { type: "range", min: 0, max: 360, step: 5 } },
    duration: { control: { type: "range", min: 0.2, max: 4, step: 0.1 } },
  },
} satisfies Meta<typeof GradientText>;

export default meta;
type Story = StoryObj<typeof meta>;

const Headline = ({ args, replay }: { args: Story["args"]; replay: number }) => (
  <motion.h2
    key={replay}
    className="m-0 max-w-[460px] text-center text-[56px] font-semibold leading-[61.6px] tracking-[-0.036em] text-fg"
    initial={{ opacity: 0, y: 6 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
  >
    Interfaces people actually{" "}
    <GradientText fromColor="#ececee" delay={0.35} replayKey={replay} {...args}>
      {args?.children}
    </GradientText>
  </motion.h2>
);

/** Mirrors the reference recording (`videos/motion/gradient-text-dark.mp4`). */
export const Overview: Story = {
  render: (args) => {
    const [n, setN] = useState(0);
    return (
      <div className="flex flex-col items-center gap-[31px]">
        <Headline args={args} replay={n} />
        <Button size="sm" className="h-6 px-3 text-xs" onClick={() => setN((v) => v + 1)}>
          Replay
        </Button>
      </div>
    );
  },
};

export const Ember: Story = {
  args: { colors: ["#fbbf24", "#fb7185", "#e879f9"] },
  render: Overview.render,
};

export const Static: Story = {
  render: (args) => (
    <p className="m-0 text-[40px] font-semibold tracking-[-0.03em] text-fg">
      Always <GradientText {...args}>painted</GradientText>
    </p>
  ),
};
