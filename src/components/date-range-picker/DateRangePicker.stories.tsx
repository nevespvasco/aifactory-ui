import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { addDays, startOfDay } from "@/components/date-picker";
import { DateRangePicker, dateRangePresets, type DateRange } from "./DateRangePicker";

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
    onValueChange: fn(),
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
      <div className="flex w-[652px] max-w-full self-center pb-[397px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DateRangePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference: open on "Last 30 days" ending today, future days disabled. */
export const Overview: Story = {
  render: (args) => {
    const [now] = useState(() => startOfDay(new Date()));
    return <DateRangePicker {...args} today={now} maxDate={now} defaultValue={{ from: addDays(now, -29), to: now }} />;
  },
};
export const Playground: Story = { args: { defaultOpen: false } };
export const Closed: Story = { args: { defaultOpen: false } };
export const WithoutCompare: Story = { args: { compareOptions: undefined } };
export const SundayStart: Story = { args: { weekStartsOn: 0 } };
export const Empty: Story = { args: { defaultValue: null, defaultOpen: false } };
export const Disabled: Story = { args: { disabled: true, defaultOpen: false } };

/** The app owns the applied range, the compare mode and the open state. */
export const Controlled: Story = {
  args: { defaultOpen: false },
  render: (args) => {
    const [value, setValue] = useState<DateRange | null>({ from: new Date(2026, 10, 11), to: today });
    const [compare, setCompare] = useState("off");
    const [open, setOpen] = useState(false);
    return <DateRangePicker {...args} defaultValue={undefined} value={value} onValueChange={setValue} compare={compare} onCompareChange={setCompare} open={open} onOpenChange={setOpen} />;
  },
};

/** Every UI text through `labels`, dates through `locale`. */
export const Translated: Story = {
  args: {
    locale: "pt-PT",
    presets: [
      { id: "7d", label: "Últimos 7 dias", range: (t) => ({ from: new Date(t.getFullYear(), t.getMonth(), t.getDate() - 6), to: t }) },
      { id: "custom", label: "Personalizado" },
    ],
    compareOptions: [
      { value: "off", label: "Desligado" },
      { value: "previous-period", label: "Período anterior" },
    ],
    labels: {
      presets: "Predefinições",
      compare: "Comparar",
      placeholder: "Escolha um intervalo",
      cancel: "Cancelar",
      apply: "Aplicar",
      day: "dia",
      days: "dias",
      previousMonth: "Mês anterior",
      nextMonth: "Mês seguinte",
    },
  },
};
