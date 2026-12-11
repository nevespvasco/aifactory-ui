import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Calendar, List } from "lucide-react";
import { SegmentedControl, type SegmentedControlOption } from "./SegmentedControl";

const Board = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1" aria-hidden>
    <rect x="1.5" y="1.5" width="3.5" height="9" rx="1" />
    <rect x="7" y="1.500" width="3.500" height="5" rx="1" />
  </svg>
);
const dashboard: SegmentedControlOption[] = [
  { value: "overview", label: "Overview" },
  { value: "analytics", label: "Analytics" },
  { value: "reports", label: "Reports" },
  { value: "notifications", label: "Notifications", badge: "3" },
];
const layout: SegmentedControlOption[] = [
  { value: "list", label: "List", icon: <List /> },
  { value: "board", label: "Board", icon: <Board /> },
  { value: "calendar", label: "Calendar", icon: <Calendar /> },
];
const billing: SegmentedControlOption[] = [
  { value: "monthly", label: "Monthly" },
  { value: "yearly", label: "Yearly", badge: "Save 20%", badgeTone: "info" },
];

const meta = {
  title: "Forms/Segmented Control",
  component: SegmentedControl,
  tags: ["autodocs"],
  args: { options: dashboard, variant: "pills", disabled: false, "aria-label": "Dashboard", onValueChange: fn() },
  argTypes: {
    variant: { control: "inline-radio", options: ["pills", "track", "underline"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    options: { control: false },
    autoAdvance: { control: "number" },
  },
} satisfies Meta<typeof SegmentedControl>;

export default meta;
type Story = StoryObj<typeof meta>;

const Label = ({ children }: { children: string }) => <p className="m-0 text-[12px] leading-4 text-muted">{children}</p>;

/** Mirrors the reference recording (`videos/components/segmented-control-dark.mp4`): the Dashboard group cycles on its own. */
export const Overview: Story = {
  args: { autoAdvance: 1400 },
  render: (args) => (
    <div className="@container w-[440px] max-w-full rounded-xl border border-line bg-surface px-5 pb-5 pt-5 shadow-card">
      <Label>Dashboard</Label>
      <SegmentedControl {...args} options={dashboard} variant="pills" aria-label="Dashboard" className="mt-2" />
      <hr className="mb-4 mt-4 border-0 border-t border-line" />
      <Label>Layout</Label>
      <SegmentedControl options={layout} variant="track" defaultValue="board" aria-label="Layout" className="mt-2" />
      <hr className="mb-4 mt-4 border-0 border-t border-line" />
      <Label>Billing</Label>
      <div>
        <SegmentedControl options={billing} variant="underline" defaultValue="yearly" aria-label="Billing" className="mt-2" />
      </div>
    </div>
  ),
};

export const Pills: Story = {};
export const Track: Story = { args: { options: layout, variant: "track", defaultValue: "board", "aria-label": "Layout" } };
export const Underline: Story = {
  args: { options: billing, variant: "underline", defaultValue: "yearly", "aria-label": "Billing" },
};
export const Disabled: Story = { args: { disabled: true } };

/** `size` scales height, text and icons for each variant (default `md`). Replaces CSS `zoom` wrappers. */
export const Sizes: Story = {
  render: (args) => (
    <div className="flex flex-col items-start gap-4">
      {(["sm", "md", "lg"] as const).map((size) => (
        <div key={size} className="flex items-center gap-6">
          <SegmentedControl {...args} options={dashboard} variant="pills" size={size} aria-label={`Pills ${size}`} />
          <SegmentedControl options={layout} variant="track" size={size} defaultValue="board" aria-label={`Track ${size}`} />
          <SegmentedControl options={billing} variant="underline" size={size} defaultValue="yearly" aria-label={`Underline ${size}`} />
        </div>
      ))}
    </div>
  ),
};
