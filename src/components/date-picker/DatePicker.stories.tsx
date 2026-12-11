import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { DatePicker } from "./DatePicker";

const today = new Date(2026, 11, 10);

const meta = {
  title: "Forms/Date Picker",
  component: DatePicker,
  tags: ["autodocs"],
  args: { onChange: fn(), onOpenChange: fn(), today, placeholder: "Select a date" },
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
  render: (args) => (
    <div className="flex w-[325px] flex-col gap-[18px] rounded-xl border border-line bg-sunken p-5 shadow-card">
      <DatePicker
        {...args}
        label="First run"
        defaultValue={new Date(2026, 11, 11)}
        description="Research Agent only runs on weekdays."
        isDateDisabled={(d) => d.getDay() === 0 || d.getDay() === 6}
      />
      <DatePicker {...args} label="Stop after" optional placeholder="Keeps running" clearable />
    </div>
  ),
};

export const Playground: Story = { args: { label: "Start date", defaultValue: new Date(2026, 11, 11) } };
export const Open: Story = { args: { label: "Start date", defaultValue: new Date(2026, 11, 11), defaultOpen: true, className: "mb-72 w-[320px]" } };
export const WeekStartsMonday: Story = { args: { label: "Start date", weekStartsOn: 1, defaultOpen: true, className: "mb-72 w-[320px]" } };
export const MinMax: Story = {
  args: { label: "Pick within December", minDate: new Date(2026, 11, 3), maxDate: new Date(2026, 11, 28), defaultOpen: true, className: "mb-72 w-[320px]" },
};
export const Disabled: Story = { args: { label: "Start date", disabled: true, defaultValue: new Date(2026, 11, 11) } };
