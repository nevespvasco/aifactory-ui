import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { TimePicker } from "./TimePicker";

const meta = {
  title: "Forms/Time Picker",
  component: TimePicker,
  tags: ["autodocs"],
  args: {
    label: "Run at",
    defaultValue: "09:30",
    hint: "Every weekday, in your time zone (Europe/Vienna).",
    step: 30,
    hourCycle: 12,
    onValueChange: fn(),
    onOpenChange: fn(),
  },
  argTypes: { hourCycle: { control: "inline-radio", options: [12, 24] } },
  decorators: [
    (Story) => (
      <div className="w-[300px] rounded-xl border border-line bg-sunken p-5 shadow-card">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TimePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/time-picker-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="flex flex-col gap-5">
      <TimePicker {...args} />
      <TimePicker
        label="Don't start after"
        optional
        clearable
        placeholder="Any time"
        hint="A run that would start later waits for the next day."
        onValueChange={args.onValueChange}
      />
    </div>
  ),
};

export const WithValue: Story = {};
export const Empty: Story = {
  args: {
    label: "Don't start after",
    optional: true,
    clearable: true,
    defaultValue: null,
    placeholder: "Any time",
    hint: "A run that would start later waits for the next day.",
  },
};
export const Open: Story = { args: { defaultOpen: true } };
export const TwentyFourHour: Story = { args: { hourCycle: 24, step: 15 } };
export const Invalid: Story = { args: { error: "Pick a time during working hours." } };
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the time and the open state. */
export const Controlled: Story = {
  render: function Render(args) {
    const [time, setTime] = useState<string | null>("14:00");
    const [open, setOpen] = useState(false);
    return (
      <div className="flex flex-col gap-3">
        <TimePicker
          {...args}
          value={time}
          onValueChange={(v) => { setTime(v); args.onValueChange?.(v); }}
          open={open}
          onOpenChange={(v) => { setOpen(v); args.onOpenChange?.(v); }}
        />
        <button type="button" className="self-start rounded-md bg-[#2a2a2c] px-3 py-1 text-[13px] text-fg" onClick={() => setTime("09:30")}>
          Back to 09:30
        </button>
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    label: "Executar às",
    optional: true,
    placeholder: "Escolha uma hora",
    hint: "Todos os dias úteis.",
    labels: { optional: "Opcional", am: "da manhã", pm: "da tarde" },
  },
};
