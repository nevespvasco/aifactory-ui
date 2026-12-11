import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ArrowUp } from "lucide-react";
import { AwaySummary, type AwayTask, type AwayTaskUpdate } from "./AwaySummary";

const tasks: AwayTask[] = [
  { id: "ingest", title: "Ingest pipeline", detail: "Waiting on: Which queue – Kafka or SQS?", status: "needs-you" },
  { id: "report", title: "Weekly report", detail: "Waiting on: Send it to Dana or the whole team?", status: "needs-you" },
  { id: "billing", title: "Billing sync", detail: "Failed: rate limit on Stripe after 1,284 invoices", status: "failed" },
  { id: "auth", title: "Auth refactor", detail: "Opened PR #482 · on staging", status: "done" },
  { id: "usage", title: "Usage page", detail: "Shipped to Northwind", status: "done" },
  { id: "docs", title: "API docs", detail: "Regenerated from the OpenAPI spec", status: "done" },
  { id: "flaky", title: "Flaky test sweep", detail: "Quarantined 4 tests · opened PR #479", status: "done" },
  { id: "deps", title: "Dependency bumps", detail: "Merged 6 patch updates", status: "done" },
];

const updates: AwayTaskUpdate[] = [
  { afterMs: 3300, taskId: "ingest", patch: { status: "done", detail: "Answered: Kafka · deploying to staging" } },
];

const meta = {
  title: "AI/Away Summary",
  component: AwaySummary,
  tags: ["autodocs"],
  args: { duration: "2h 14m", tasks, visibleCount: 5, onAction: fn(), onDismiss: fn(), onExpandedChange: fn() },
} satisfies Meta<typeof AwaySummary>;

export default meta;
type Story = StoryObj<typeof meta>;

const AgentGlyph = () => (
  <svg viewBox="0 0 20 20" className="size-5 shrink-0" aria-hidden>
    <rect width="20" height="20" rx="5" fill="#1a1325" />
    {[0, 1, 2].flatMap((r) =>
      [0, 1, 2].map((c) => (
        <rect key={`${r}${c}`} x={3.5 + c * 5} y={3.5 + r * 5} width="3.4" height="3.4" rx=".8" fill="#a45cf0" opacity={(r + c) % 2 === 0 ? 1 : 0.35} />
      )),
    )}
  </svg>
);

/** Mirrors the reference recording (`videos/components/away-summary-dark.mp4`): the card sits in a thread and one task resolves live. */
export const Overview: Story = {
  args: { updates },
  render: (args) => (
    <div className="flex w-[600px] max-w-full flex-col">
      <p className="self-end rounded-full bg-[#2a2a2c] px-3 py-[7.5px] text-[13px] leading-5 text-fg">
        Get ingest onto staging today – ping me if you need anything.
      </p>
      <div className="mt-[14px] flex items-center gap-[10px]">
        <AgentGlyph />
        <p className="text-[13px] leading-5 text-fg">On it. I’ll split it into tasks and keep going while you’re out.</p>
      </div>
      <AwaySummary {...args} className="mt-[14px]" />
      <form
        className="mt-4 flex h-12 items-center rounded-2xl border border-line bg-[#1c1c1e] pl-[14px] pr-[10px] shadow-card focus-within:border-line-strong"
        onSubmit={(e) => e.preventDefault()}
      >
        <input
          aria-label="Reply to the agent"
          placeholder="Reply to the agent..."
          className="min-w-0 flex-1 bg-transparent text-[13px] text-fg outline-none placeholder:text-[#77777b]"
        />
        <button
          type="submit"
          aria-label="Send"
          className="flex size-7 items-center justify-center rounded-full bg-[#48484a] text-[#1c1c1e] transition-colors duration-150 hover:bg-solid"
        >
          <ArrowUp className="size-[14px]" strokeWidth={2} />
        </button>
      </form>
    </div>
  ),
};

export const CardOnly: Story = {};
export const Expanded: Story = { args: { defaultExpanded: true }, parameters: { stage: false } };
export const AllDone: Story = {
  args: { tasks: tasks.filter((t) => t.status === "done").slice(0, 4), onDismiss: fn() },
};
