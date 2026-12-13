import { useEffect, useState } from "react";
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
  <p id={id} className="text-xs font-medium leading-4 text-muted">
    {children}
  </p>
);

/** Mirrors the reference recording (`videos/components/toggle-group-dark.mp4`): "Failed" is pressed 1 s after mount. */
export const Overview: Story = {
  render: function Render() {
    const [shown, setShown] = useState(["needs-you"]);
    useEffect(() => {
      const t = setTimeout(() => setShown((v) => (v.includes("failed") ? v : [...v, "failed"])), 1000);
      return () => clearTimeout(t);
    }, []);
    return (
      <div className="w-[440px] max-w-full rounded-[10px] bg-surface px-5 pb-1 pt-5 ring-card">
        <div className="flex flex-col items-start gap-2 pb-4">
          <Label id="tg-runs">Show runs</Label>
          <ToggleGroup type="multiple" aria-labelledby="tg-runs" items={runs} value={shown} onValueChange={setShown} />
        </div>
        <div className="flex flex-col items-start gap-2 border-t border-white/8 py-4">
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
        <div className="flex flex-col items-start gap-2 border-t border-white/8 pb-4 pt-4">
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
    );
  },
};

export const Multiple: Story = {};
export const Single: Story = {
  args: { type: "single", size: "sm", items: groupBy, defaultValue: "agent", "aria-label": "Group by" },
};
export const Toolbar: Story = {
  args: { variant: "toolbar", items: formatting, defaultValue: ["bold"], "aria-label": "Prompt formatting" },
};
export const Disabled: Story = { args: { disabled: true } };
