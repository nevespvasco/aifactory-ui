import type { Meta, StoryObj } from "@storybook/react-vite";
import { GridBackground } from "./GridBackground";

const meta = {
  title: "Motion/Grid Background",
  component: GridBackground,
  tags: ["autodocs"],
  args: { cellSize: 48, fade: 70, speed: 12, className: "h-[360px] w-full max-w-[802px] rounded-2xl bg-surface" },
  argTypes: {
    cellSize: { control: { type: "range", min: 16, max: 96, step: 4 } },
    fade: { control: { type: "range", min: 20, max: 120, step: 5 } },
    speed: { control: { type: "range", min: 0, max: 60, step: 1 } },
    angle: { control: { type: "range", min: 0, max: 360, step: 5 } },
    lineColor: { control: "color" },
  },
} satisfies Meta<typeof GridBackground>;

export default meta;
type Story = StoryObj<typeof meta>;

const Hero = () => (
  <>
    <span className="mb-[18px] inline-flex h-5 items-center rounded-full bg-raised px-2 text-[11px] font-medium text-fg-soft">New</span>
    <h2 className="m-0 text-[32px] font-semibold leading-[38px] tracking-[-0.03em] text-fg">Build on a steady grid</h2>
    <p className="mb-0 mt-2.5 max-w-[270px] text-center text-[14.7px] leading-[22px] text-muted">
      A quiet backdrop that keeps moving, so your hero never feels static.
    </p>
  </>
);

/** Mirrors the reference recording (`videos/motion/grid-background-dark.mp4`). */
export const Overview: Story = { render: (args) => <GridBackground {...args}><Hero /></GridBackground> };

export const Dense: Story = { args: { cellSize: 24, fade: 60 }, render: Overview.render };

export const Still: Story = { args: { speed: 0 }, render: Overview.render };

/** The drift stops where it is. */
export const Paused: Story = { args: { paused: true } };
