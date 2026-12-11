import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SearchField } from "./SearchField";

const meta = {
  title: "Forms/Search Field",
  component: SearchField,
  tags: ["autodocs"],
  args: { placeholder: "Search factories", "aria-label": "Search factories", hint: "/", onValueChange: fn() },
  decorators: [(Story) => <div className="w-full max-w-[20rem]"><Story /></div>],
} satisfies Meta<typeof SearchField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const WithText: Story = { args: { defaultValue: "release notes" } };
