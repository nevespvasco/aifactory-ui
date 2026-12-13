import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Ellipsis } from "lucide-react";
import { Card, CardFooter, CardHeader, CardOptionGroup, CardStats, PulseGlyph } from "./Card";

const meta = {
  title: "Primitives/Card",
  component: Card,
  tags: ["autodocs"],
  args: { interactive: false, selected: false },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

const stats = [
  { label: "Tickets", value: "142" },
  { label: "Resolved", value: "96%" },
  { label: "Spent today", value: "$4.20" },
];

const replyOptions = [
  { value: "draft", title: "Draft only", description: "You send every reply" },
  { value: "send", title: "Send for me", description: "Asks before refunds" },
];

const Menu = ({ label = "More for Support triage" }: { label?: string }) => (
  <button
    type="button"
    aria-label={label}
    className="grid size-7 place-items-center rounded-[6px] text-subtle transition-[color,background-color] hover:bg-fill-soft hover:text-fg"
  >
    <Ellipsis className="size-4" />
  </button>
);

/** Mirrors the reference recording (`videos/components/card-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="w-[400px] max-w-full">
      <Card as="section" aria-label="Support triage" {...args}>
        <CardHeader
          icon={<PulseGlyph />}
          title="Support triage"
          description="Sorts new tickets and drafts the first reply"
          action={<Menu />}
        />
        <CardStats items={stats} />
        <CardFooter
          action={
            <button
              type="button"
              onClick={fn()}
              className="h-7 rounded-[6px] bg-raised px-2.5 text-[13px] font-medium text-fg ring-card transition-[box-shadow,background-color] hover:ring-card-strong"
            >
              Open
            </button>
          }
        >
          Running · started 2 min ago
        </CardFooter>
      </Card>
      <CardOptionGroup className="mt-6" label="Replies" options={replyOptions} defaultValue="draft" onValueChange={fn()} />
    </div>
  ),
};

export const Basic: Story = {
  render: (args) => (
    <Card {...args} className="w-[400px]">
      <CardHeader title="Support triage" description="Sorts new tickets and drafts the first reply" />
    </Card>
  ),
};

export const Interactive: Story = { ...Basic, args: { interactive: true } };
export const Selected: Story = { ...Basic, args: { selected: true } };

export const Options: Story = {
  render: () => (
    <CardOptionGroup
      className="w-[400px]"
      label="Replies"
      options={[...replyOptions, { value: "off", title: "Off", description: "Unavailable", disabled: true }]}
      defaultValue="send"
      onValueChange={fn()}
    />
  ),
};
