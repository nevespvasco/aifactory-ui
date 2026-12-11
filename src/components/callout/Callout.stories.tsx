import type { Meta, StoryObj } from "@storybook/react-vite";
import { AlertTriangle, CircleCheck, Info, OctagonAlert } from "lucide-react";
import { Button } from "@/components/button";
import { Callout } from "./Callout";

const meta = {
  title: "Primitives/Callout",
  component: Callout,
  tags: ["autodocs"],
  args: { tone: "info", children: "Nothing is sent without your confirmation." },
  argTypes: { tone: { control: "inline-radio", options: ["info", "success", "warning", "danger", "neutral"] } },
  decorators: [(Story) => <div className="w-full max-w-[34rem]"><Story /></div>],
} satisfies Meta<typeof Callout>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {
  render: () => (
    <div className="flex flex-col gap-2">
      <Callout tone="info" icon={<Info />}>Runs only while the app is open.</Callout>
      <Callout tone="success" icon={<CircleCheck />} title="Saved">Your changes were saved.</Callout>
      <Callout tone="warning" icon={<AlertTriangle />} title="Over the daily limit" action={<Button size="sm">Open settings</Button>}>
        The next run is refused until midnight.
      </Callout>
      <Callout tone="danger" icon={<OctagonAlert />} title="Could not start">The provider is switched off.</Callout>
      <Callout tone="neutral">Nothing to review.</Callout>
    </div>
  ),
};

export const Warning: Story = { args: { tone: "warning", icon: <AlertTriangle />, title: "Heads up", children: "This changes every factory." } };
