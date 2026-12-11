import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { BriefcaseBusiness, Calendar1, CalendarDays, Sun } from "lucide-react";
import { Popover, type PopoverOption, type PopoverProps } from "./Popover";

const options: PopoverOption[] = [
  { value: "daily", label: "Every day", description: "At 9:00", icon: <Sun /> },
  { value: "weekdays", label: "Weekdays", description: "Monday to Friday, 9:00", icon: <BriefcaseBusiness /> },
  { value: "monday", label: "Every Monday", description: "Covers the week before", icon: <Calendar1 /> },
];

const meta = {
  title: "Overlays/Popover",
  component: Popover,
  tags: ["autodocs"],
  args: {
    trigger: <button type="button">Open</button>,
    title: "Schedule",
    description: "The digest runs on its own and posts when it's done.",
    options,
    defaultValue: "monday",
    cancelLabel: "Cancel",
    saveLabel: "Save",
    side: "bottom",
    align: "end",
    onValueChange: fn(),
    onCancel: fn(),
    onOpenChange: fn(),
  },
  argTypes: {
    trigger: { control: false },
    options: { control: false },
    children: { control: false },
    side: { control: "inline-radio", options: ["top", "right", "bottom", "left"] },
    align: { control: "inline-radio", options: ["start", "center", "end"] },
  },
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

function DigestCard(props: PopoverProps) {
  const [value, setValue] = useState(props.defaultValue ?? "monday");
  const label = options.find((o) => o.value === value)?.label;
  return (
    <div className="w-[420px] max-w-full self-center rounded-xl border border-line bg-sunken" style={{ marginBottom: 260 }}>
      <div className="flex items-center justify-between gap-4 pb-3.5 pl-4 pr-3.5 pt-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-fg">Weekly digest</p>
          <p className="max-w-[240px] text-xs leading-4 text-muted">
            Sums up merged pull requests and posts them to #eng-updates
          </p>
        </div>
        <Popover
          {...props}
          value={value}
          onValueChange={(next) => {
            setValue(next);
            props.onValueChange?.(next);
          }}
          trigger={
            <button
              type="button"
              className="inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md bg-overlay px-2.5 text-[13px] font-medium text-fg transition-colors duration-150 hover:bg-hover"
            >
              <CalendarDays className="size-4 stroke-[1.5] text-muted" />
              {label}
            </button>
          }
        />
      </div>
      <p className="border-t border-line px-4 py-2 text-xs leading-5 text-muted">About 40 credits a run</p>
    </div>
  );
}

/** Mirrors the reference recording (`videos/components/popover-dark.mp4`). */
export const Overview: Story = {
  args: { defaultOpen: true },
  render: (args) => <DigestCard {...args} />,
};

export const Closed: Story = { render: (args) => <DigestCard {...args} /> };

export const InstantCommit: Story = {
  args: { defaultOpen: true, saveLabel: undefined, cancelLabel: undefined },
  render: (args) => <DigestCard {...args} />,
};
