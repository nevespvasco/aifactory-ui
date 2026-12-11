import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { ArrowUp } from "lucide-react";
import { Button } from "@/components/button";
import { NumberTicker } from "./NumberTicker";

// Reuses: Button (decrease / increase).
const currency: Intl.NumberFormatOptions = { style: "currency", currency: "USD", maximumFractionDigits: 0 };

const meta = {
  title: "Motion/Number Ticker",
  component: NumberTicker,
  tags: ["autodocs"],
  args: { value: 48240, format: currency, duration: 0.9, stagger: 0.04, animateOnMount: true, className: "text-[40px] font-semibold text-fg" },
  argTypes: {
    value: { control: "number" },
    format: { control: "object" },
    duration: { control: { type: "range", min: 0.2, max: 3, step: 0.1 } },
    stagger: { control: { type: "range", min: 0, max: 0.3, step: 0.01 } },
  },
} satisfies Meta<typeof NumberTicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** Mirrors the reference recording (`videos/motion/number-ticker-dark.mp4`). */
export const Overview: Story = {
  render: (args) => {
    const [value, setValue] = useState(args.value);
    return (
      <div className="w-[300px] rounded-2xl border border-line bg-[#222224] px-5 pb-[15px] pt-5">
        <div className="flex items-center justify-between text-[13px] leading-4">
          <span className="font-medium text-fg">Revenue</span>
          <span className="text-muted">This month</span>
        </div>
        <NumberTicker {...args} value={value} className="mt-[10px] h-11 text-[36px] font-semibold leading-[44px] tracking-[-0.02em] text-fg" />
        <div className="mt-[13px] flex h-[22px] items-center gap-2 text-[13px] text-muted">
          <span className="inline-flex h-[22px] items-center gap-1 rounded-full bg-[#1c3b2b] px-2 text-[12.5px] font-medium text-[#4ade80]">
            <ArrowUp className="size-3" strokeWidth={2} />
            +12.4%
          </span>
          vs last month
        </div>
        <div className="mt-[18px] flex gap-1 border-t border-line pt-3.5">
          {/* placeholder step: the buttons are never pressed in the recording */}
          <Button className="h-8 flex-1 border border-line bg-[#262629]" aria-label="Decrease" onClick={() => setValue((v) => v - 1240)}>
            −
          </Button>
          <Button className="h-8 flex-1 border border-line bg-[#262629]" aria-label="Increase" onClick={() => setValue((v) => v + 1240)}>
            +
          </Button>
        </div>
      </div>
    );
  },
};

export const Percent: Story = {
  args: { value: 12.4, format: { style: "decimal", minimumFractionDigits: 1 }, className: "text-[32px] font-semibold text-fg" },
};

export const CustomFormat: Story = {
  args: { value: 1234, format: (n: number) => `${n} pts` },
};
