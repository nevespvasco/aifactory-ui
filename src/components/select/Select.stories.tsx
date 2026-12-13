import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Code, Ellipsis, Package, Pencil, Rocket } from "lucide-react";
import { Select, type SelectOption, type SelectOptionGroup } from "./Select";

const roles: SelectOption[] = [
  { value: "design", label: "Design", icon: <Pencil /> },
  { value: "engineering", label: "Engineering", icon: <Code /> },
  { value: "product", label: "Product", icon: <Package /> },
  { value: "founder", label: "Founder", icon: <Rocket /> },
  { value: "other", label: "Something else", icon: <Ellipsis /> },
];
const models: SelectOption[] = [
  { value: "auto", label: "Auto", description: "Picks the model for each message" },
  { value: "opus", label: "Claude Opus 5.5", description: "Best for hard, long questions" },
  { value: "sonnet", label: "Claude Sonnet 5.5", description: "Fast and strong for most work" },
  { value: "haiku", label: "Claude Haiku 5.5", description: "Quickest, for short answers" },
  { value: "custom", label: "Your own model", description: "Add an endpoint in Models first", disabled: true },
];
const zones: SelectOption[] = [
  { value: "America/Los_Angeles", label: "Pacific Time – Los Angeles" },
  { value: "America/Denver", label: "Mountain Time – Denver" },
  { value: "America/Chicago", label: "Central Time – Chicago" },
  { value: "America/New_York", label: "Eastern Time – New York" },
  { value: "America/Sao_Paulo", label: "Brasília Time – São Paulo" },
  { value: "Europe/London", label: "Greenwich Time – London" },
  { value: "Europe/Berlin", label: "Central European Time – Berlin" },
  { value: "Europe/Warsaw", label: "Central European Time – Warsaw" },
  { value: "Europe/Athens", label: "Eastern European Time – Athens" },
  { value: "Asia/Dubai", label: "Gulf Time – Dubai" },
];
const groupedZones: SelectOptionGroup[] = [
  { label: "Europe", options: zones.filter((z) => z.value.startsWith("Europe")) },
  { label: "Americas", options: zones.filter((z) => z.value.startsWith("America")) },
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
    (Story, { name }) =>
      name === "Overview" ? (
        <Story />
      ) : (
        <div className="w-[360px] rounded-[10px] bg-sunken p-5 ring-card">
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
export const Overview: Story = {
  parameters: { stage: "screen" },
  render: () => (
    <div className="flex min-h-[558px] w-full items-start justify-center pt-[71px]">
      <div className="w-[360px] rounded-[10px] bg-sunken p-5 ring-card">
        <SettingsForm />
      </div>
    </div>
  ),
};

export const WithIcon: Story = {};
export const Grouped: Story = {
  args: { label: "Time zone", options: groupedZones, defaultValue: undefined, placeholder: "Choose a time zone", description: undefined },
};
export const Placeholder: Story = {
  args: { label: "Time zone", options: zones, defaultValue: undefined, placeholder: "Choose a time zone", description: undefined },
};
export const Invalid: Story = {
  args: { ...Placeholder.args, error: "Pick one, so reminders arrive on time." },
};
export const Disabled: Story = { args: { disabled: true } };
