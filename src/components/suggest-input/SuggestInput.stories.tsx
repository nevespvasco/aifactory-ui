import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SuggestInput } from "./SuggestInput";

const models = ["claude-opus-4-1", "claude-sonnet-4-5", "claude-haiku-4-5", "gpt-5", "gpt-5-mini"];

const meta = {
  title: "Forms/Suggest Input",
  component: SuggestInput,
  tags: ["autodocs"],
  args: { options: models, placeholder: "Model", "aria-label": "Model", onValueChange: fn() },
  decorators: [(Story) => <div className="h-64 w-72"><Story /></div>],
} satisfies Meta<typeof SuggestInput>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};
export const Mono: Story = { args: { mono: true, defaultValue: "claude" } };
export const Loading: Story = { args: { options: [], loading: true } };
export const Disabled: Story = { args: { disabled: true, defaultValue: "gpt-5" } };
