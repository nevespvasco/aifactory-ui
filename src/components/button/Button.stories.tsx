import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ArrowRight, Copy, Ellipsis, Plus, Trash2, Upload } from "lucide-react";
import { Button } from "./Button";

const meta = {
  title: "Primitives/Button",
  component: Button,
  tags: ["autodocs"],
  args: { children: "Save changes", variant: "primary", size: "md", onClick: fn() },
  argTypes: {
    variant: { control: "inline-radio", options: ["primary", "secondary", "ghost", "danger"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    leadingIcon: { control: false },
    trailingIcon: { control: false },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

const Label = ({ children }: { children: string }) => <p className="mb-[9px] mt-[21px] text-[13px] text-muted first:mt-0">{children}</p>;
const Row = ({ children }: { children: React.ReactNode }) => (
  <div className="flex flex-wrap items-center justify-center gap-[7px]">{children}</div>
);

/** Mirrors the reference recording (`videos/components/button-dark.mp4`). */
export const Overview: Story = {
  render: () => (
    <div className="flex flex-col items-center">
      <Label>Styles</Label>
      <Row>
        <Button variant="primary">Save changes</Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="danger" leadingIcon={<Trash2 />}>Delete</Button>
      </Row>
      <Label>Icons and sizes</Label>
      <Row>
        <Button size="sm" leadingIcon={<Plus />}>Add item</Button>
        <Button variant="primary" trailingIcon={<ArrowRight />}>Continue</Button>
        <Button variant="ghost" iconOnly aria-label="More"><Ellipsis /></Button>
        <Button size="lg">Large</Button>
      </Row>
      <Label>Feedback and states</Label>
      <Row>
        <Button leadingIcon={<Copy />}>Copy link</Button>
        <Button iconOnly aria-label="Copy"><Copy /></Button>
        <Button leadingIcon={<Upload />}>Upload file</Button>
        <Button disabled>Disabled</Button>
      </Row>
    </div>
  ),
};

export const Loading: Story = { args: { loading: true, children: "Saving" } };
export const Disabled: Story = { args: { disabled: true } };
