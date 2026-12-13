import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { BriefcaseBusiness, Calendar1, CalendarDays, Info, Sun } from "lucide-react";
import { cn } from "@/lib/cn";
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
    <section
      aria-label="Weekly digest"
      className="ring-card [&_[data-radix-popper-content-wrapper]]:pointer-events-none w-[420px] max-w-full self-center rounded-[10px] bg-sunken"
      style={{ marginBottom: 260 }}
    >
      <div className="flex items-start justify-between gap-4 pb-[15px] pl-4 pr-3.5 pt-4">
        <div className="min-w-0">
          <p className="text-[13px] font-medium leading-4 text-white">Weekly digest</p>
          <p className="mt-0.5 max-w-[240px] text-xs leading-[1.3] text-muted">
            Sums up merged pull requests and posts them to #eng-updates
          </p>
        </div>
        <Popover
          {...props}
          className={cn("pointer-events-none [&_button]:pointer-events-auto [&_label]:pointer-events-auto", props.className)}
          value={value}
          portal={false}
          closeOnFocusOutside={false}
          closeOnTriggerClick={false}
          labels={{ options: "How often" }}
          onValueChange={(next) => {
            setValue(next);
            props.onValueChange?.(next);
          }}
          trigger={
            <button
              type="button"
              className="mt-2.5 inline-flex h-7 shrink-0 select-none items-center gap-1.5 rounded-sm bg-fill-soft pl-2 pr-2.5 text-[13px] font-medium leading-4 text-fg ring-card-strong transition-shadow duration-[18ms] data-[state=open]:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.14),0_1px_1px_-1px_rgb(0_0_0/0.12),0_1px_2px_rgb(0_0_0/0.06)]"
            >
              <CalendarDays className="size-4 stroke-[1.5] text-muted" />
              {label}
            </button>
          }
        />
      </div>
      <div className="flex h-9 items-center gap-1 px-4 shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)]">
        <p className="text-xs leading-[15px] text-muted">About 40 credits a run</p>
        <Popover
          portal={false}
          side="top"
          align="center"
          className="w-60 p-3 text-xs leading-[1.3] text-fg-soft"
          trigger={
            <button
              type="button"
              aria-label="How credits are counted"
              className="flex size-5 items-center justify-center rounded-full text-muted"
            >
              <Info className="size-3.5 stroke-[1.5]" />
            </button>
          }
        >
          A run costs what its model reads and writes. Longer weeks with more pull requests read more, so the cost grows with them.
        </Popover>
      </div>
    </section>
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
