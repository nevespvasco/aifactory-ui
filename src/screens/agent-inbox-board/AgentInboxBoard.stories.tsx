import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentInboxBoardScreen, type BoardTask } from "./AgentInboxBoardScreen";

const tasks: BoardTask[] = [
  {
    id: "migrate", title: "Migrate users table", description: "Split users into accounts and profiles on Postgres 17. The dry run on staging passed.", status: "waiting",
    elapsedSeconds: 356, waitingSeconds: 372, searches: 9, toolCalls: 14, glyph: ["101", "000", "101"], color: "#3b82f6", agent: "Builder", statusText: "Waiting for you",
    approval: { approveLabel: "Approve", rejectLabel: "Reject" },
    log: [
      { id: "l1", text: "Read the schema and 14 migrations", time: "6m ago" },
      { id: "l2", text: "Wrote migration 0042_split_users", time: "4m ago" },
      { id: "l3", text: "Dry run on staging – no errors", time: "2m ago" },
      { id: "l4", text: "Wants to run it on production", time: "1m ago" },
    ],
  },
  { id: "crm", title: "Clean up CRM contacts", description: "Matched 1,312 likely duplicates, then the merge hit the API rate limit.", status: "failed", searches: 2, toolCalls: 6, glyph: ["010", "111", "010"], color: "#2cb59a", agent: "Builder", statusText: "Failed" },
  { id: "review", title: "Review PR #482", description: "Billing webhooks: reading the diff and the test run, writing review comments.", status: "running", elapsedSeconds: 220, searches: 12, toolCalls: 21, glyph: ["111", "111", "111"], color: "#8b5cf6", agent: "Builder", statusText: "Running" },
  { id: "notes", title: "Release notes v2.4", description: "Grouping 23 merged pull requests into features and fixes.", status: "running", elapsedSeconds: 78, searches: 23, toolCalls: 5, glyph: ["111", "111", "111"], color: "#e0457b", agent: "Builder", statusText: "Running" },
  { id: "deps", title: "Dependency audit", description: "Checking 214 packages for known vulnerabilities and outdated versions.", status: "running", elapsedSeconds: 42, searches: 3, toolCalls: 4, glyph: ["111", "111", "111"], color: "#2cb59a", agent: "Builder", statusText: "Running" },
  { id: "digest", title: "Weekly metrics digest", description: "Pulled numbers from three dashboards and posted the summary.", status: "done", elapsedSeconds: 252, searches: 3, toolCalls: 8, glyph: ["101", "000", "101"], color: "#e0457b", agent: "Builder", statusText: "Done" },
  { id: "onboarding", title: "Onboarding emails", description: "Rewrote the three welcome emails in the brand voice and queued them for review.", status: "done", elapsedSeconds: 423, searches: 5, toolCalls: 11, glyph: ["101", "000", "101"], color: "#e0457b", agent: "Builder", statusText: "Done" },
];

const meta = {
  title: "Screens/Agent Inbox Board",
  component: AgentInboxBoardScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    tasks,
    columns: [
      { id: "needs", label: "Needs you", statuses: ["waiting", "failed"] },
      { id: "running", label: "Running", statuses: ["running"] },
      { id: "done", label: "Done", statuses: ["done"] },
    ],
    tabs: [
      { id: "all", label: "All tasks", count: 7 },
      { id: "needs", label: "Needs you", count: 2 },
      { id: "running", label: "Running", count: 3 },
      { id: "done", label: "Done", count: 2 },
    ],
    labels: {
      agents: "Agents", newTask: "New task", board: "Board", list: "List", approve: "Approve", reject: "Reject",
      status: "Status", agent: "Agent", sources: "Sources", tools: "Tools", whatItDid: "What it did",
      read: (n: number) => `${n} read`, calls: (n: number) => `${n} calls`, failed: "Failed", inboxBadge: "2",
    },
    selectedId: "migrate",
    live: true,
    onApprove: fn(),
    onReject: fn(),
    onNewTask: fn(),
  },
  argTypes: { tasks: { control: false }, columns: { control: false }, tabs: { control: false }, labels: { control: false } },
} satisfies Meta<typeof AgentInboxBoardScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-inbox-board-dark.mp4`): timers tick, the migration waits for you. */
export const Overview: Story = {};
/** Timers frozen. */
export const Static: Story = { args: { live: false } };
