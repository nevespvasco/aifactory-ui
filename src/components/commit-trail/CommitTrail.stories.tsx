import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CommitTrail, type Commit } from "./CommitTrail";

const ago = (minutes: number) =>
  new Date(Date.now() - minutes * 60_000).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const file = (label: string, detail?: string) => ({ kind: "file" as const, label, detail });
const branch = (label: string, detail?: string) => ({ kind: "branch" as const, label, detail });

const commits: Commit[] = [
  {
    id: "bump",
    message: ["Bump version in", file("package.json", "3.0.4 → 3.1.0")],
    author: "Mara Lind",
    tag: { label: "Release", tone: "pink" },
    time: "26m",
    date: ago(26),
    hash: "a41c7e2",
    files: 2,
    additions: 14,
    deletions: 3,
    description: "Bumps the version and closes the 3.1 milestone.",
  },
  {
    id: "merge-invoice",
    message: ["Merge", branch("invoice-pdf", "the feature branch"), "into", branch("main", "the default branch")],
    author: "Tomás Reyes",
    time: "38m",
    branchCommits: [
      { id: "b1", message: ["Render line items as a PDF table"], author: "Claude", time: "41m", date: ago(41), hash: "9d03fa6", files: 2, additions: 63, deletions: 4, description: "Line items now render as a table with a header row, so long invoices split cleanly across pages." },
      {
        id: "b2",
        message: ["Embed fonts in invoice exports"],
        author: "Tomás Reyes",
        coAuthor: "Claude",
        time: "43m",
        date: ago(43),
        hash: "53f1b8a",
        files: 3,
        additions: 98,
        deletions: 31,
      },
      {
        id: "b3",
        message: ["Add the PDF route in", file("routes.ts", "src/api/routes.ts")],
        author: "Tomás Reyes",
        time: "46m",
        date: ago(46),
        hash: "2c81e4d",
        files: 2,
        additions: 41,
        deletions: 0,
      },
    ],
  },
  {
    id: "fix",
    message: ["Fix rounding in", file("proration.ts", "src/billing/proration.ts")],
    author: "Kai Brandt",
    tag: { label: "Fix", tone: "orange" },
    time: "44m",
    date: ago(44),
    hash: "e02c6d9",
    files: 2,
    additions: 18,
    deletions: 9,
    description: "Prorations now round half to even, so a mid-month upgrade never charges a cent too much.",
  },
  {
    id: "merge-tax",
    message: ["Merge", branch("tax-rates", "the feature branch"), "into", branch("main", "the default branch")],
    author: "Yuki Sato",
    time: "48m",
    collapsed: true,
    branchCommits: [
      { id: "t1", message: ["Cache tax rates per region"], author: "Claude", time: "51m", date: ago(51), hash: "e8a1c40", files: 2, additions: 37, deletions: 5 },
      { id: "t2", message: ["Look up VAT by billing address"], author: "Yuki Sato", time: "56m", date: ago(56), hash: "1f7d3b9", files: 1, additions: 22, deletions: 1 },
    ],
  },
];

const incoming: Commit = {
  id: "retry",
  message: ["Retry failed webhooks in", file("queue.ts", "src/jobs/queue.ts")],
  author: "Claude",
  tag: { label: "Fix", tone: "orange" },
  time: "11m",
};

const meta = {
  title: "Agents/Commit Trail",
  component: CommitTrail,
  tags: ["autodocs"],
  args: {
    branch: "main",
    branches: ["main", "invoice-pdf", "tax-rates"],
    onBranchChange: fn(),
    onMenuOpenChange: fn(),
    commits,
    total: 9,
    incoming,
    autoPlay: true,
    minHeight: "26rem",
    onBranchClick: fn(),
    onPhaseChange: fn(),
    onOpenChange: fn(),
    onCollapsedIdsChange: fn(),
    onCommitClick: fn(),
    onCopyHash: fn(),
  },
  argTypes: { phase: { control: "inline-radio", options: [undefined, "idle", "committing", "committed"] } },
} satisfies Meta<typeof CommitTrail>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/commit-trail-dark.mp4`). */
export const Overview: Story = {};
export const Committing: Story = { args: { phase: "committing", autoPlay: false } };
export const Committed: Story = { args: { phase: "committed", autoPlay: false } };
export const Idle: Story = { args: { phase: "idle", autoPlay: false } };
export const BranchMenu: Story = { args: { phase: "idle", autoPlay: false, defaultMenuOpen: true } };
export const DetailsOpen: Story = { args: { phase: "idle", autoPlay: false, defaultOpenId: "b3" } };
