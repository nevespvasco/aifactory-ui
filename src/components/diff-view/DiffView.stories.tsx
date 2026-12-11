import type { Meta, StoryObj } from "@storybook/react-vite";
import { DiffView, type DiffRow } from "./DiffView";
import { fn } from "storybook/test";

const rows: DiffRow[] = [
  { kind: "ctx", oldLine: 1, newLine: 1, text: "export function greet() {" },
  { kind: "del", oldLine: 2, text: '  return "hello";' },
  { kind: "add", newLine: 2, text: '  return "hi";' },
  { kind: "gap", text: "12 unchanged lines" },
  { kind: "ctx", oldLine: 15, newLine: 15, text: "}" },
];

const meta = {
  title: "Data/Diff View",
  component: DiffView,
  tags: ["autodocs"],
  args: { rows, stats: { added: 1, removed: 1 }, label: "Change to src/greet.ts" },
  decorators: [(Story) => <div className="w-full max-w-[34rem]"><Story /></div>],
} satisfies Meta<typeof DiffView>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Overview: Story = {};

export const ExpandableFolds: Story = { args: { onGapExpand: fn() } };
