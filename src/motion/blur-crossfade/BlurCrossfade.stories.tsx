import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@/components/button";
import { cn } from "@/lib/cn";
import { BlurCrossfade } from "./BlurCrossfade";

// Reuses: Button (Publish / Next).
const Entry = ({ tag, children }: { tag: string; children: ReactNode }) => (
  <div className="rounded-[10px] bg-[#262628] px-3.5 py-3">
    <span className="inline-flex h-[22px] items-center rounded-full bg-[#17382c] px-2.5 text-xs font-medium text-[#3fd69b]">{tag}</span>
    <p className="m-0 mt-2 text-[13px] leading-[18px] text-fg-soft">{children}</p>
  </div>
);

// The recording shows only the first entry (and three pager dots). Slides 2 and 3 are generic stand-ins so the dots can cycle.
const items = [
  <Entry key="a" tag="Shipped">Dark mode is live for everyone.</Entry>,
  <Entry key="b" tag="Slide 2">Generic second slide.</Entry>,
  <Entry key="c" tag="Slide 3">Generic third slide.</Entry>,
];

const meta = {
  title: "Motion/Blur Crossfade",
  component: BlurCrossfade,
  tags: ["autodocs"],
  args: { items, duration: 0.45, blur: 8, distance: 6 },
  argTypes: {
    items: { control: false },
    duration: { control: { type: "range", min: 0.1, max: 1.5, step: 0.05 } },
    blur: { control: { type: "range", min: 0, max: 20, step: 1 } },
    distance: { control: { type: "range", min: 0, max: 24, step: 1 } },
    interval: { control: { type: "number" } },
  },
} satisfies Meta<typeof BlurCrossfade>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { interval: 2400 }, render: (args) => <div className="w-[325px]"><BlurCrossfade {...args} /></div> };

/** Mirrors the reference recording (`videos/motion/blur-crossfade-dark.mp4`). Press Next to cycle. */
export const Overview: Story = {
  render: (args) => {
    const [i, setI] = useState(0);
    return (
      <div className="flex w-[360px] flex-col gap-3 rounded-2xl border border-line bg-[#222224] p-4">
        <div className="flex h-10 items-center justify-between">
          <div>
            <p className="m-0 text-sm font-semibold leading-5 text-fg">Release 2.4</p>
            <p className="m-0 text-[13px] leading-5 text-muted">3 changes · draft</p>
          </div>
          <Button variant="primary" className="h-[30px]">Publish</Button>
        </div>
        <BlurCrossfade {...args} index={i} />
        <div className="flex h-8 items-center justify-between">
          <div className="flex items-center gap-[5px]" role="presentation">
            {args.items.map((_, n) => (
              <span key={n} className={cn("h-1.5 rounded-full transition-all duration-300", n === i ? "w-4 bg-fg" : "w-1.5 bg-faint")} />
            ))}
          </div>
          <Button className="h-8 border border-line-strong bg-transparent" onClick={() => setI((v) => (v + 1) % args.items.length)}>
            Next
          </Button>
        </div>
      </div>
    );
  },
};

export const SlowAndSoft: Story = { args: { duration: 1, blur: 16 }, render: Overview.render };
