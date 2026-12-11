import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { DateRangePicker, dateRangePresets } from "./DateRangePicker";

const today = new Date(2026, 11, 10);
const compareOptions = [
  { value: "off", label: "Off" },
  { value: "previous-period", label: "Previous period" },
  { value: "previous-year", label: "Previous year" },
];

const meta = {
  title: "Forms/Date Range Picker",
  component: DateRangePicker,
  tags: ["autodocs"],
  args: {
    presets: dateRangePresets,
    compareOptions,
    today,
    maxDate: today,
    defaultValue: { from: new Date(2026, 10, 11), to: today },
    defaultOpen: true,
    onChange: fn(),
    onApply: fn(),
    onCancel: fn(),
    onCompareChange: fn(),
    onOpenChange: fn(),
  },
  argTypes: {
    weekStartsOn: { control: "inline-radio", options: [0, 1] },
    align: { control: "inline-radio", options: ["start", "center", "end"] },
    presets: { control: false },
    compareOptions: { control: false },
    defaultValue: { control: false },
    value: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="flex w-[650px] self-center pb-[430px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DateRangePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/date-range-picker-dark.mp4`). */
export const Overview: Story = {};
export const Playground: Story = { args: { defaultOpen: false } };
export const Closed: Story = { args: { defaultOpen: false } };
export const WithoutCompare: Story = { args: { compareOptions: undefined } };
export const SundayStart: Story = { args: { weekStartsOn: 0 } };
export const Empty: Story = { args: { defaultValue: null, defaultOpen: false } };
export const Disabled: Story = { args: { disabled: true, defaultOpen: false } };
