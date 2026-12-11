import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RunningNow, type RunningTask } from "./RunningNow";

const tasks: RunningTask[] = [
  { id: "ingest", name: "Ingest pipeline", detail: "Embedding chunks", step: 2, total: 4, status: "running" },
  { id: "refund", name: "Refund review", detail: "Approve a $240 refund to Dana Whitfield", step: 3, total: 5, status: "needs-you" },
  { id: "report", name: "Weekly report", detail: "Drafting the summary", step: 1, total: 5, status: "running" },
  { id: "deps", name: "Dependency upgrade", detail: "Paused · Running 212 tests", step: 1, total: 4, status: "paused" },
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
    <div className="-mt-[330px] flex h-12 w-[720px] max-w-full items-center justify-between rounded-xl border border-line bg-[#19191b] pl-3.5 pr-2.5">
      <div className="flex items-center gap-2 text-[13px]">
        <Logo />
        <span>
          <span className="text-subtle">Acme</span>
          <span className="px-1 text-faint">/</span>
          <span className="font-medium text-fg">Agents</span>
        </span>
      </div>
      {children}
    </div>
  );
}

/** Feeds the panel the progress updates seen in the recording (2.1s and 4.6s in). */
function LiveDemo(args: React.ComponentProps<typeof RunningNow>) {
  const [list, setList] = useState(args.tasks);
  useEffect(() => {
    setList(args.tasks);
    const patch = (id: string, p: Partial<RunningTask>) =>
      setList((l) => l.map((t) => (t.id === id ? { ...t, ...p } : t)));
    const timers = [
      setTimeout(() => patch("report", { step: 2 }), 1500),
      setTimeout(() => patch("report", { detail: "Building 4 charts" }), 2100),
      setTimeout(() => patch("leads", { step: 1, detail: "Matching companies" }), 4000),
    ];
    return () => timers.forEach(clearTimeout);
  }, [args.tasks]);
  const set = (id: string, status: RunningTask["status"]) =>
    setList((l) => l.map((t) => (t.id === id ? { ...t, status } : t)));
  return (
    <RunningNow
      {...args}
      tasks={list}
      onPause={(id) => {
        set(id, "paused");
        args.onPause?.(id);
      }}
      onResume={(id) => {
        set(id, "running");
        args.onResume?.(id);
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
