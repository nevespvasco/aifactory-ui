import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SegmentedControl, type SegmentedControlOption } from "./SegmentedControl";

const icon = (d: string) => () => (
  <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d={d} />
  </svg>
);
const List = icon("M3 4h.01M6 4h6M3 7.5h.01M6 7.5h6M3 11h.01M6 11h6");
const Board = icon("M3 3h4v10H3zM9 3h4v5H9z");
const Calendar = icon("M3 3.5h8a1 1 0 0 1 1 1V11a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1zM2 6.5h10M5 2v2.5M9 2v2.5");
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
    autoAdvanceSteps: { control: "number" },
  },
} satisfies Meta<typeof SegmentedControl>;

export default meta;
type Story = StoryObj<typeof meta>;

const Label = ({ children, id }: { children: string; id?: string }) => (
  <p id={id} className="m-0 text-[12px] font-medium leading-4 text-white/46 light:text-muted">{children}</p>
);

/**
 * Mirrors the reference recording (`videos/components/segmented-control-dark.mp4`): the Dashboard group starts on
 * Overview and moves to Analytics once, 1 s after mount; its count badge rises in.
 */
export const Overview: Story = {
  args: { autoAdvance: 1000, autoAdvanceSteps: 1, animateIn: true, defaultValue: "overview" },
  render: (args) => (
      <div className="@container w-[440px] max-w-full rounded-[10px] bg-[#1c1c1e] px-5 pb-1 pt-5 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1),0_1px_2px_rgb(0_0_0/0.4)] light:bg-surface">
        <div className="pb-4">
          <Label id="seg-dashboard">Dashboard</Label>
          <SegmentedControl {...args} options={dashboard} variant="pills" aria-label={undefined} aria-labelledby="seg-dashboard" className="mt-2" />
        </div>
        <div className="border-t border-white/8 py-4 light:border-line">
          <Label id="seg-layout">Layout</Label>
          <SegmentedControl options={layout} variant="track" defaultValue="board" aria-labelledby="seg-layout" className="mt-2" />
        </div>
        <div className="border-t border-white/8 py-4 light:border-line">
          <Label id="seg-billing">Billing</Label>
          <SegmentedControl options={billing} variant="underline" defaultValue="yearly" aria-labelledby="seg-billing" className="mt-2" />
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
