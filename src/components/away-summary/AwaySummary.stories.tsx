import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ArrowUp } from "lucide-react";
import { AwaySummary, type AwayTask, type AwayTaskUpdate } from "./AwaySummary";

const tasks: AwayTask[] = [
  {
    id: "ingest",
    title: "Ingest pipeline",
    detail: "Waiting on: Which queue – Kafka or SQS?",
    status: "needs-you",
    resolution: { detail: "Answered: Kafka · deploying to staging" },
  },
  {
    id: "report",
    title: "Weekly report",
    detail: "Waiting on: Send it to Dana or the whole team?",
    status: "needs-you",
    resolution: { detail: "Answered: the whole team · sent" },
  },
  {
    id: "billing",
    title: "Billing sync",
    detail: "Failed: rate limit on Stripe after 1,284 invoices",
    status: "failed",
    resolution: { detail: "Retried · synced all 3,900 invoices", delayMs: 1200 },
  },
  { id: "auth", title: "Auth refactor", detail: "Opened PR #482 · on staging", status: "done" },
  { id: "usage", title: "Usage page", detail: "Shipped to Northwind", status: "done" },
  { id: "evalkit", title: "Evalkit docs", detail: "Published 14 pages", status: "done" },
  { id: "load", title: "Load test", detail: "Passed at 20k events a minute", status: "done" },
  { id: "flaky", title: "Flaky tests", detail: "Quarantined 3 tests in checkout", status: "done" },
];

const updates: AwayTaskUpdate[] = [
  { afterMs: 3000, taskId: "ingest", patch: { status: "done", detail: "Answered: Kafka · deploying to staging" } },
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
  <span className="ring-card grid size-5 shrink-0 grid-cols-3 content-center gap-[1.5px] rounded-[6px] bg-[#19191b] p-[2.5px] light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_0_rgb(0_0_0/0.05)]" aria-hidden>
    {Array.from({ length: 9 }, (_, i) => (
      <i key={i} className={`size-1 rounded-[1px] bg-[#a651f0] ${(Math.floor(i / 3) + (i % 3)) % 2 === 0 ? "" : "opacity-25"}`} />
    ))}
  </span>
);

/** Mirrors the reference recording (`videos/components/away-summary-dark.mp4`): the card sits in a thread; Decide, Retry and Open act on their rows, and the agent answers the first question by itself after 3 s. */
export const Overview: Story = {
  args: { updates, collapsible: true },
  render: (args) => (
    <div className="flex w-[600px] max-w-full flex-col">
      <p className="self-end rounded-2xl bg-white/7 px-3 py-2 text-[13px] leading-4 text-[#ededed] light:text-[#0a0a0a]">
        Get ingest onto staging today – ping me if you need anything.
      </p>
      <div className="mt-4 flex items-center gap-[10px]">
        <AgentGlyph />
        <p className="text-[13px] leading-4 text-[#ededed] light:text-[#0a0a0a]">On it. I’ll split it into tasks and keep going while you’re out.</p>
      </div>
      <AwaySummary {...args} className="mt-[14px]" />
      <div className="ring-card mt-4 flex h-12 items-center justify-between rounded-[14px] bg-[#19191b] pl-[14px] pr-[10px] light:bg-[#fff] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_2px_0_rgb(0_0_0/0.05),0_6px_18px_-10px_rgb(0_0_0/0.12)]">
        <span className="text-[13px] leading-4 text-white/50 light:text-black/60">Reply to the agent…</span>
        <span className="flex size-7 items-center justify-center rounded-[50%] bg-[#ededed] text-[#121213] opacity-25 light:bg-[#171717] light:text-[#fff]" aria-hidden>
          <ArrowUp className="size-[14px]" strokeWidth={2} />
        </span>
      </div>
    </div>
  ),
};

/** An agent that keeps working while the card is open: one task resolves on a schedule. */
export const Scripted: Story = {
  args: { updates },
};

export const CardOnly: Story = {};
export const Expanded: Story = { args: { defaultExpanded: true }, parameters: { stage: false } };
export const AllDone: Story = {
  args: { tasks: tasks.filter((t) => t.status === "done").slice(0, 4), onDismiss: fn() },
};
