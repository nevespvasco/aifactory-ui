import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Bold, Code, Italic, List } from "lucide-react";
import { ToggleGroup, type ToggleGroupItem } from "./ToggleGroup";

const runs: ToggleGroupItem[] = [
  { value: "running", label: "Running" },
  { value: "needs-you", label: "Needs you" },
  { value: "done", label: "Done" },
  { value: "failed", label: "Failed" },
];
const formatting: ToggleGroupItem[] = [
  { value: "bold", icon: <Bold />, ariaLabel: "Bold" },
  { value: "italic", icon: <Italic />, ariaLabel: "Italic" },
  { value: "code", icon: <Code />, ariaLabel: "Code" },
  { value: "list", icon: <List />, ariaLabel: "List" },
];
const groupBy: ToggleGroupItem[] = [
  { value: "agent", label: "Agent" },
  { value: "model", label: "Model" },
  { value: "day", label: "Day" },
];

const meta = {
  title: "Forms/Toggle Group",
  component: ToggleGroup,
  tags: ["autodocs"],
  args: {
    type: "multiple",
    items: runs,
    defaultValue: ["running", "needs-you"],
    variant: "pills",
    size: "md",
    "aria-label": "Show runs",
    onValueChange: fn(),
  },
  argTypes: {
    variant: { control: "inline-radio", options: ["pills", "toolbar"] },
    size: { control: "inline-radio", options: ["sm", "md"] },
    type: { control: false },
    items: { control: false },
  },
} satisfies Meta<typeof ToggleGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

const Label = ({ id, children }: { id: string; children: string }) => (
  <p id={id} className="text-xs leading-[18px] text-muted">
    {children}
  </p>
);

/** Mirrors the reference recording (`videos/components/toggle-group-dark.mp4`). */
export const Overview: Story = {
  render: () => (
    <div className="w-[440px] max-w-full rounded-xl border border-line bg-surface p-5 shadow-card">
      <div className="flex flex-col gap-1.5">
        <Label id="tg-runs">Show runs</Label>
        <ToggleGroup
          type="multiple"
          aria-labelledby="tg-runs"
          items={runs}
          defaultValue={["running", "needs-you"]}
          onValueChange={fn()}
        />
      </div>
      <hr className="my-4 border-line" />
      <div className="flex flex-col items-start gap-2">
        <Label id="tg-format">Prompt formatting</Label>
        <ToggleGroup
          type="multiple"
          variant="toolbar"
          aria-labelledby="tg-format"
          items={formatting}
          defaultValue={["bold"]}
          onValueChange={fn()}
        />
      </div>
      <hr className="my-4 border-line" />
      <div className="flex flex-col gap-1.5">
        <Label id="tg-group">Group by · press again for none</Label>
        <ToggleGroup
          type="single"
          size="sm"
          aria-labelledby="tg-group"
          items={groupBy}
          defaultValue="agent"
          onValueChange={fn()}
        />
      </div>
    </div>
  ),
};

export const Multiple: Story = {};
export const Single: Story = {
  args: { type: "single", size: "sm", items: groupBy, defaultValue: "agent", "aria-label": "Group by" },
};
export const Toolbar: Story = {
  args: { variant: "toolbar", items: formatting, defaultValue: ["bold"], "aria-label": "Prompt formatting" },
};
export const Disabled: Story = { args: { disabled: true } };
