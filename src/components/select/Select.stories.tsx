import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Code, Megaphone, Package, Pencil } from "lucide-react";
import { Select, type SelectOption, type SelectOptionGroup } from "./Select";

const roles: SelectOption[] = [
  { value: "design", label: "Design", icon: <Pencil /> },
  { value: "engineering", label: "Engineering", icon: <Code /> },
  { value: "product", label: "Product", icon: <Package /> },
  { value: "marketing", label: "Marketing", icon: <Megaphone /> },
];
const models: SelectOption[] = [
  { value: "auto", label: "Auto", hint: "Recommended" },
  { value: "fast", label: "Fast" },
  { value: "balanced", label: "Balanced" },
  { value: "thorough", label: "Thorough", hint: "Slower" },
];
const zones: SelectOptionGroup[] = [
  {
    label: "Europe",
    options: [
      { value: "Europe/Lisbon", label: "Lisbon", hint: "UTC+0" },
      { value: "Europe/Berlin", label: "Berlin", hint: "UTC+1" },
    ],
  },
  {
    label: "Americas",
    options: [
      { value: "America/New_York", label: "New York", hint: "UTC-5" },
      { value: "America/Los_Angeles", label: "Los Angeles", hint: "UTC-8" },
    ],
  },
];

const meta = {
  title: "Forms/Select",
  component: Select,
  tags: ["autodocs"],
  args: {
    label: "Role",
    options: roles,
    defaultValue: "design",
    description: "Helps tailor suggestions to your work.",
    disabled: false,
    onValueChange: fn(),
    onOpenChange: fn(),
  },
  argTypes: { options: { control: false }, error: { control: "text" }, description: { control: "text" } },
  decorators: [
    (Story) => (
      <div className="w-[364px] rounded-xl border border-line bg-sunken p-5 shadow-card">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

function SettingsForm() {
  const [zone, setZone] = useState<string>();
  return (
    <div className="flex flex-col gap-[18px]">
      <Select label="Role" options={roles} defaultValue="design" description="Helps tailor suggestions to your work." />
      <Select label="Default model" options={models} defaultValue="auto" />
      <Select
        label="Time zone"
        options={zones}
        placeholder="Choose a time zone"
        value={zone}
        onValueChange={setZone}
        error={zone ? undefined : "Pick one, so reminders arrive on time."}
      />
    </div>
  );
}

/** Mirrors the reference recording (`videos/components/select-dark.mp4`). */
export const Overview: Story = { render: () => <SettingsForm /> };

export const WithIcon: Story = {};
export const Placeholder: Story = {
  args: { label: "Time zone", options: zones, defaultValue: undefined, placeholder: "Choose a time zone", description: undefined },
};
export const Invalid: Story = {
  args: { ...Placeholder.args, error: "Pick one, so reminders arrive on time." },
};
export const Disabled: Story = { args: { disabled: true } };
