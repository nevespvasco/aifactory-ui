import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { NumberInput } from "./NumberInput";

const narrow = (Story: () => React.ReactElement) => <div className="w-[320px]"><Story /></div>;

const meta = {
  title: "Forms/Number Input",
  component: NumberInput,
  tags: ["autodocs"],
  args: {
    label: "Max tokens per run",
    defaultValue: 32000,
    step: 1000,
    largeStep: 10000,
    min: 0,
    max: 200000,
    suffix: "tokens",
    hint: "The answer stops here – Page Up adds 10,000.",
    onValueChange: fn(),
  },
  argTypes: {
    disabled: { control: "boolean" },
    invalid: { control: "boolean" },
    prefix: { control: "text" },
    suffix: { control: "text" },
  },
} satisfies Meta<typeof NumberInput>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/number-input-dark.mp4`). */
export const Playground: Story = {
  args: { animateHint: true },
  render: (args) => (
    <div className="flex w-[360px] max-w-full flex-col gap-4 rounded-[0.625rem] bg-sunken p-5 ring-card">
      <NumberInput {...args} />
      <NumberInput
        label="Budget per run"
        defaultValue={25}
        min={0}
        max={100}
        step={5}
        prefix="$"
        suffix={undefined}
        formatOptions={{ minimumFractionDigits: 2, maximumFractionDigits: 2 }}
        hint="Your plan allows up to $100."
        animateHint={args.animateHint}
        onValueChange={args.onValueChange}
      />
      <div className="grid grid-cols-2 gap-3">
        <NumberInput label="Parallel agents" defaultValue={3} min={1} max={8} step={1} hint="Up to 8" animateHint={args.animateHint} onValueChange={args.onValueChange} />
        <NumberInput label="Temperature" defaultValue={0.7} min={0} max={2} step={0.1} hint="0 to 2" animateHint={args.animateHint} onValueChange={args.onValueChange} />
      </div>
    </div>
  ),
};

/** A single field. */
export const Single: Story = {
  decorators: [narrow],
};

export const Controlled: Story = {
  decorators: [narrow],
  render: (args) => {
    const [v, setV] = useState<number | null>(3);
    return (
      <NumberInput {...args} label="Parallel agents" suffix={undefined} min={1} max={8} step={1} largeStep={2} value={v} onValueChange={(n) => { setV(n); args.onValueChange?.(n); }} hint={`Value: ${v ?? "empty"}`} />
    );
  },
};

export const Invalid: Story = {
  decorators: [narrow],
  args: { invalid: true, defaultValue: 250000, hint: "Maximum is 200,000." },
};

export const Disabled: Story = { decorators: [narrow], args: { disabled: true } };
