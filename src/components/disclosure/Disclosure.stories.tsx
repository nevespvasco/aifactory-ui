import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Disclosure } from "./Disclosure";

const meta = {
  title: "Primitives/Disclosure",
  component: Disclosure,
  tags: ["autodocs"],
  args: { summary: "Show task", onOpenChange: fn() },
  decorators: [(Story) => <div className="w-full max-w-[30rem]"><Story /></div>],
} satisfies Meta<typeof Disclosure>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {
  args: { children: <pre className="mt-2 rounded-md bg-sunken p-3 text-[0.75rem] text-fg-soft">Add rate limiting to the public API</pre> },
};
export const Open: Story = { args: { ...Overview.args, defaultOpen: true } };
