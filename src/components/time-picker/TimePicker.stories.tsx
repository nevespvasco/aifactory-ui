import { useEffect, useState } from "react";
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
      <div className="flex min-h-[464px] items-start pt-6">
        <div className="w-[300px] rounded-[10px] bg-sunken p-5 ring-card">
          <Story />
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof TimePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: the first time moves from 9:00 to 9:30 after 800 ms and the second list starts there. */
export const Overview: Story = {
  render: function Render(args) {
    const [runAt, setRunAt] = useState<string | null>("09:00");
    useEffect(() => {
      const t = setTimeout(() => setRunAt("09:30"), 800);
      return () => clearTimeout(t);
    }, []);
    return (
      <div className="flex flex-col gap-4.5">
        <TimePicker
          {...args}
          step={15}
          placeholder="9:00 AM"
          value={runAt}
          onValueChange={(v) => {
            setRunAt(v);
            args.onValueChange?.(v);
          }}
        />
        <TimePicker
          label="Don't start after"
          optional
          placeholder="Any time"
          min={runAt ?? "00:00"}
          defaultValue={null}
          hint="A run that would start later waits for the next day."
          onValueChange={args.onValueChange}
        />
      </div>
    );
  },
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
    labels: { optional: "Opcional", am: "da manhã", pm: "da tarde", showTimes: "Mostrar horas", hideTimes: "Ocultar horas" },
  },
};
