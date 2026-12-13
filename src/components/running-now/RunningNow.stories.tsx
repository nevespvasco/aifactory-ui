import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RunningNow, type RunningTask } from "./RunningNow";

const tasks: RunningTask[] = [
  { id: "ingest", name: "Ingest pipeline", detail: "Embedding chunks", step: 2, total: 4, status: "running" },
  { id: "refund", name: "Refund review", detail: "Approve a $240 refund to Acme", step: 1, total: 3, status: "needs-you" },
  { id: "report", name: "Weekly report", detail: "Drafting the summary", step: 1, total: 5, status: "running", tone: "orange" },
  { id: "deps", name: "Dependency upgrade", detail: "Running 212 tests", step: 1, total: 4, status: "paused" },
  { id: "leads", name: "Lead enrichment", detail: "Loading 420 leads", step: 0, total: 6, status: "running", tone: "orange" },
];

const meta = {
  title: "Agents/Running Now",
  component: RunningNow,
  tags: ["autodocs"],
  args: {
    tasks,
    heading: "Background tasks",
    defaultOpen: true,
    needsYouLabel: "Needs you",
    openAllLabel: "Open Tasks",
    onOpenChange: fn(),
    onPause: fn(),
    onResume: fn(),
    onOpenTask: fn(),
    onOpenAll: fn(),
  },
  argTypes: { tasks: { control: "object" }, open: { control: "boolean" } },
} satisfies Meta<typeof RunningNow>;

export default meta;
type Story = StoryObj<typeof meta>;

const Logo = () => (
  <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
    <rect width="16" height="16" rx="3.5" fill="#ececee" />
    <path d="M4.500 6.500h3v-2h4v5h-3v2h-4z" fill="#19191b" />
    <rect x="7.500" y="6.500" width="1.500" height="2.500" fill="#ececee" />
  </svg>
);

function TopBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="-mt-[330px] flex h-12 w-[720px] max-w-full items-center justify-between rounded-[10px] bg-[#19191b] pl-3.5 pr-2.5 ring-card">
      <div className="flex items-center gap-2 text-[13px]">
        <Logo />
        <span className="text-[#7c7c82]">
          {"Acme "}
          <span className="mr-1 text-[#4a4a50]">/</span>
          <span className="font-medium text-[#ededed]">Agents</span>
        </span>
      </div>
      {children}
    </div>
  );
}

/** Feeds the panel the progress updates seen in the recording (content changes at 2.2s and 3s). */
function LiveDemo(args: React.ComponentProps<typeof RunningNow>) {
  const [list, setList] = useState(args.tasks);
  useEffect(() => {
    setList(args.tasks);
    const patch = (id: string, p: Partial<RunningTask>) =>
      setList((l) => l.map((t) => (t.id === id ? { ...t, ...p } : t)));
    const patchIfRunning = (id: string, p: Partial<RunningTask>) =>
      setList((l) => l.map((t) => (t.id === id && t.status === "running" ? { ...t, ...p } : t)));
    const timers = [
      setTimeout(() => patchIfRunning("report", { step: 2, tone: "amber", detail: "Building 4 charts" }), 2200),
      setTimeout(() => patchIfRunning("leads", { step: 1, detail: "Matching companies" }), 3000),
    ];
    return () => timers.forEach(clearTimeout);
  }, [args.tasks]);
  const patchTask = (id: string, p: Partial<RunningTask>) =>
    setList((l) => l.map((t) => (t.id === id ? { ...t, ...p } : t)));
  const approve = (id: string) => {
    patchTask(id, { status: "running", tone: "teal", step: 2, detail: "Checking the order" });
    setTimeout(() => patchTask(id, { detail: "Sending the refund" }), 720);
  };
  return (
    <RunningNow
      {...args}
      tasks={list}
      onPause={(id) => {
        patchTask(id, { status: "paused" });
        args.onPause?.(id);
      }}
      onResume={(id) => {
        patchTask(id, { status: "running" });
        args.onResume?.(id);
      }}
      onOpenTask={(id) => {
        approve(id);
        args.onOpenTask?.(id);
      }}
      onTaskClick={(id) => {
        if (list.find((t) => t.id === id)?.status === "needs-you") approve(id);
      }}
    />
  );
}

/** Mirrors the reference recording (`videos/components/running-now-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <TopBar>
      <LiveDemo {...args} />
    </TopBar>
  ),
};

export const Closed: Story = { args: { defaultOpen: false } };
export const AllClear: Story = {
  args: { tasks: tasks.filter((t) => t.status !== "needs-you") },
};
