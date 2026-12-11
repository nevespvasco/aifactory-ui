import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@/components/button";
import { TextReveal } from "./TextReveal";

// Reuses: Button (Replay).
const meta = {
  title: "Motion/Text Reveal",
  component: TextReveal,
  tags: ["autodocs"],
  args: { text: "Words that arrive one at a time.", stagger: 0.06, duration: 0.55, blur: 8, distance: 8 },
  argTypes: {
    stagger: { control: { type: "range", min: 0, max: 0.4, step: 0.01 } },
    duration: { control: { type: "range", min: 0.1, max: 2, step: 0.05 } },
    blur: { control: { type: "range", min: 0, max: 24, step: 1 } },
    distance: { control: { type: "range", min: 0, max: 32, step: 1 } },
  },
} satisfies Meta<typeof TextReveal>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { className: "text-[44px] font-semibold leading-[48px] tracking-[-0.04em] text-fg" } };

/** Mirrors the reference recording (`videos/motion/text-reveal-dark.mp4`). */
export const Overview: Story = {
  render: (args) => {
    const [n, setN] = useState(0);
    return (
      <div className="flex max-w-full flex-col items-center">
        <TextReveal
          {...args}
          as="h2"
          replayKey={n}
          className="m-0 w-[360px] max-w-full text-center text-[45px] font-semibold leading-[48px] tracking-[-0.04em] text-fg"
        />
        <TextReveal
          text="Each word fades in out of a soft blur and rises into place, so a sentence reads like it is being spoken."
          replayKey={n}
          stagger={0.025}
          delay={0.3}
          blur={6}
          distance={4}
          className="m-0 mt-[13px] w-[458px] max-w-full text-center text-[16px] leading-[25px] text-muted"
        />
        <Button size="sm" className="mt-[30px] h-6 px-3 text-xs" onClick={() => setN((v) => v + 1)}>
          Replay
        </Button>
      </div>
    );
  },
};

export const SlowStagger: Story = {
  args: { stagger: 0.18, duration: 0.9, className: "text-[32px] font-semibold tracking-[-0.03em] text-fg" },
};
