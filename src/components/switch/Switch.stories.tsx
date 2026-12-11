import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Switch, SwitchField, SwitchList, type SwitchListItem } from "./Switch";

const meta = {
  title: "Forms/Switch",
  component: Switch,
  tags: ["autodocs"],
  args: { size: "md", defaultChecked: true, disabled: false, "aria-label": "Daily digest", onCheckedChange: fn() },
  argTypes: { size: { control: "inline-radio", options: ["sm", "md"] } },
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

const items: SwitchListItem[] = [
  { id: "digest", label: "Daily digest", description: "Approvals waiting, runs that finished or failed", checked: true },
  { id: "weekly", label: "Weekly usage report", description: "Credits spent and the busiest agents, every Monday" },
  { id: "night", label: "Hold pushes at night", description: "Mobile pushes wait until morning", checked: true },
  { id: "sound", label: "Sound on new messages", description: "Needs the desktop app", disabled: true },
];

function OverviewDemo({ onCheckedChange }: { onCheckedChange?: (id: string, checked: boolean) => void }) {
  const [compact, setCompact] = useState(false);
  return (
    <div className="flex w-[400px] max-w-full flex-col gap-4">
      <SwitchList aria-label="Notifications" items={items} compact={compact} onCheckedChange={onCheckedChange} />
      <SwitchField className="pl-1" label="Compact rows" checked={compact} onCheckedChange={setCompact} />
    </div>
  );
}

/** Mirrors the reference recording (`videos/components/switch-dark.mp4`). */
export const Overview: Story = {
  render: (args) => <OverviewDemo onCheckedChange={(id, c) => args.onCheckedChange?.(c)} />,
};

export const Playground: Story = {};
export const Off: Story = { args: { defaultChecked: false } };
export const Small: Story = { args: { size: "sm" } };
export const Disabled: Story = { args: { disabled: true, defaultChecked: false } };
export const WithLabel: Story = {
  render: (args) => <SwitchField {...args} label="Compact rows" />,
  args: { size: "sm", defaultChecked: false },
};
