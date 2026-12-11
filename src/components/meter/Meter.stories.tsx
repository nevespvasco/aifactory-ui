import type { Meta, StoryObj } from "@storybook/react-vite";
import { Meter } from "./Meter";

const meta = {
  title: "Data/Meter",
  component: Meter,
  tags: ["autodocs"],
  args: { label: "Budget", value: 0.59, max: 1, caption: "Cost", trailing: "$0.59 / $1.00" },
  decorators: [(Story) => <div className="w-full max-w-[28rem]"><Story /></div>],
} satisfies Meta<typeof Meter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {
  render: () => (
    <div className="flex flex-col gap-3">
      <Meter label="Cost" caption="Cost" value={0.59} max={1} trailing="$0.59 / $1.00" />
      <Meter label="Tokens" caption="Tokens" value={340} max={400} trailing="340 / 400k" />
      <Meter label="Limit" caption="Today" value={1.2} max={1} trailing="over" />
      <Meter label="Prompt" caption="Prompt" max={5200} segments={[
        { id: "skills", label: "Skills", value: 3400 },
        { id: "prev", label: "Previous output", value: 900 },
        { id: "files", label: "Project files", value: 600 },
        { id: "step", label: "Step instructions", value: 300 },
      ]} trailing="5.2k tokens" />
    </div>
  ),
};
export const OpenTrack: Story = { args: { max: undefined, value: 0, trailing: "no limit" } };
