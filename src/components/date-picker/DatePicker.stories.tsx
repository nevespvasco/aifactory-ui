import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { DatePicker } from "./DatePicker";

const today = new Date(2026, 11, 10);

const nextWeekday = (from: Date) => {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate() + 1);
  while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1);
  return d;
};
const startOfToday = () => {
  const n = new Date();
  return new Date(n.getFullYear(), n.getMonth(), n.getDate());
};

const meta = {
  title: "Forms/Date Picker",
  component: DatePicker,
  tags: ["autodocs"],
  args: { onChange: fn(), onValueChange: fn(), onOpenChange: fn(), today, placeholder: "Select a date" },
  argTypes: {
    weekStartsOn: { control: "inline-radio", options: [0, 1, 6] },
    align: { control: "inline-radio", options: ["start", "center", "end"] },
    value: { control: false },
    defaultValue: { control: false },
    today: { control: false },
  },
} satisfies Meta<typeof DatePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/date-picker-dark.mp4`). */
export const Overview: Story = {
  render: (args) => {
    const now = startOfToday();
    return (
      <div className="flex w-[320px] flex-col gap-[18px] rounded-[10px] bg-sunken p-5 ring-card">
        <DatePicker
          {...args}
          today={now}
          minDate={now}
          animateIn
          label="First run"
          defaultValue={nextWeekday(now)}
          description="Research Agent only runs on weekdays."
          isDateDisabled={(d) => d.getDay() === 0 || d.getDay() === 6}
        />
        <DatePicker {...args} today={now} minDate={now} label="Stop after" optional placeholder="Keeps running" clearable />
      </div>
    );
  },
};

export const Playground: Story = { args: { label: "Start date", defaultValue: new Date(2026, 11, 11) } };
export const Open: Story = { args: { label: "Start date", defaultValue: new Date(2026, 11, 11), defaultOpen: true, className: "mb-72 w-[320px]" } };
export const WeekStartsMonday: Story = { args: { label: "Start date", weekStartsOn: 1, defaultOpen: true, className: "mb-72 w-[320px]" } };
export const MinMax: Story = {
  args: { label: "Pick within December", minDate: new Date(2026, 11, 3), maxDate: new Date(2026, 11, 28), defaultOpen: true, className: "mb-72 w-[320px]" },
};
export const Disabled: Story = { args: { label: "Start date", disabled: true, defaultValue: new Date(2026, 11, 11) } };

/** The app owns the value and the open state. */
export const Controlled: Story = {
  render: (args) => {
    const [value, setValue] = useState<Date | null>(new Date(2026, 11, 11));
    const [open, setOpen] = useState(false);
    return (
      <div className="mb-72 w-[320px]">
        <DatePicker {...args} label="Start date" value={value} onValueChange={setValue} open={open} onOpenChange={setOpen} clearable />
        <button type="button" className="mt-2 text-xs text-muted" onClick={() => setValue(null)}>Clear from outside</button>
      </div>
    );
  },
};

/** Every UI text through `labels`, dates through `locale`. */
export const Translated: Story = {
  args: {
    label: "Data de início",
    optional: true,
    placeholder: undefined,
    locale: "pt-PT",
    weekStartsOn: 1,
    defaultOpen: true,
    className: "mb-72 w-[320px]",
    labels: { placeholder: "Escolha uma data", optional: "Opcional", previousMonth: "Mês anterior", nextMonth: "Mês seguinte" },
  },
};
