import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { NumberInput } from "./NumberInput";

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
  decorators: [(Story) => <div className="w-[320px]"><Story /></div>],
} satisfies Meta<typeof NumberInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** Mirrors the reference recording (`videos/components/number-input-dark.mp4`). */
export const Overview: Story = {
  decorators: [],
  render: (args) => (
    <div className="flex w-[364px] max-[400px]:max-w-full flex-col gap-4 rounded-xl bg-sunken p-5 shadow-card">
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
        onValueChange={args.onValueChange}
      />
      <div className="grid grid-cols-2 gap-2">
        <NumberInput label="Parallel agents" defaultValue={3} min={1} max={8} step={1} hint="Up to 8" onValueChange={args.onValueChange} />
        <NumberInput label="Temperature" defaultValue={0.7} min={0} max={2} step={0.1} hint="0 to 2" onValueChange={args.onValueChange} />
      </div>
    </div>
  ),
};

export const Controlled: Story = {
  render: (args) => {
    const [v, setV] = useState<number | null>(3);
    return (
      <NumberInput {...args} label="Parallel agents" suffix={undefined} min={1} max={8} step={1} largeStep={2} value={v} onValueChange={(n) => { setV(n); args.onValueChange?.(n); }} hint={`Value: ${v ?? "empty"}`} />
    );
  },
};

export const Invalid: Story = {
  args: { invalid: true, defaultValue: 250000, hint: "Maximum is 200,000." },
};

export const Disabled: Story = { args: { disabled: true } };
