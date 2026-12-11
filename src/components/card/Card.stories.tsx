import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Ellipsis } from "lucide-react";
import { Button } from "@/components/button";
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

const Menu = () => (
  <button
    type="button"
    aria-label="More"
    className="grid size-6 place-items-center rounded-sm text-subtle transition-colors hover:bg-raised hover:text-fg"
  >
    <Ellipsis className="size-3.5" />
  </button>
);

/** Mirrors the reference recording (`videos/components/card-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="w-[400px] max-w-full">
      <Card {...args}>
        <CardHeader
          icon={<PulseGlyph />}
          title="Support triage"
          description="Sorts new tickets and drafts the first reply"
          action={<Menu />}
        />
        <CardStats items={stats} />
        <CardFooter
          action={
            <Button size="sm" className="bg-raised text-[13px] shadow-none hover:bg-hover" onClick={fn()}>
              Open
            </Button>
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
