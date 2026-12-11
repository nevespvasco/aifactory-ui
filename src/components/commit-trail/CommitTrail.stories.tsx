import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CommitTrail, type Commit } from "./CommitTrail";

const file = (label: string) => ({ kind: "file" as const, label });
const branch = (label: string) => ({ kind: "branch" as const, label });

const commits: Commit[] = [
  { id: "bump", message: ["Bump version in", file("package.json")], tag: { label: "Release", tone: "pink" }, time: "26m" },
  {
    id: "merge-invoice",
    message: ["Merge", branch("invoice-pdf"), "into", branch("main")],
    time: "38m",
    branchCommits: [
      { id: "b1", message: ["Render line items as a PDF table"], time: "41m" },
      { id: "b2", message: ["Embed fonts in invoice exports"], time: "43m" },
      { id: "b3", message: ["Add the PDF route in", file("routes.ts")], time: "46m" },
    ],
  },
  { id: "fix", message: ["Fix rounding in", file("proration.ts")], tag: { label: "Fix", tone: "orange" }, time: "44m" },
  { id: "merge-tax", message: ["Merge", branch("tax-rates"), "into", branch("main")], time: "48m" },
];

const incoming: Commit = {
  id: "retry",
  message: ["Retry failed webhooks in", file("queue.ts")],
  tag: { label: "Fix", tone: "orange" },
  time: "11m",
};

const meta = {
  title: "Agents/Commit Trail",
  component: CommitTrail,
  tags: ["autodocs"],
  args: { branch: "main", commits, total: 9, incoming, autoPlay: true, onBranchClick: fn(), onPhaseChange: fn() },
  argTypes: { phase: { control: "inline-radio", options: [undefined, "idle", "committing", "committed"] } },
} satisfies Meta<typeof CommitTrail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/commit-trail-dark.mp4`). */
export const Overview: Story = {};
export const Committing: Story = { args: { phase: "committing", autoPlay: false } };
export const Committed: Story = { args: { phase: "committed", autoPlay: false } };
export const Idle: Story = { args: { phase: "idle", autoPlay: false } };
