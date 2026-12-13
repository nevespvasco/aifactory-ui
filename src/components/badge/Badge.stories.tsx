import type { Meta, StoryObj } from "@storybook/react-vite";
import type { ReactNode } from "react";
import { Clock, Pause } from "lucide-react";
import { Badge } from "./Badge";

const meta = {
  title: "Primitives/Badge",
  component: Badge,
  tags: ["autodocs"],
  args: { children: "Running", variant: "info", size: "sm", shape: "tag", dot: false, pulse: false },
  argTypes: {
    variant: { control: "inline-radio", options: ["neutral", "info", "warning", "success", "danger", "accent"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    shape: { control: "inline-radio", options: ["tag", "count"] },
    icon: { control: false },
  },
} satisfies Meta<typeof Badge>;

export default meta;
type Story = StoryObj<typeof meta>;

interface Run {
  title: string;
  meta: string;
  badge: ReactNode;
}

const runs: Run[] = [
  { title: "Sync invoices to billing-api", meta: "Started 2 min ago", badge: <Badge variant="info" pulse>Running</Badge> },
  { title: "Draft replies for 14 tickets", meta: "Waiting since 10:42", badge: <Badge variant="warning" dot>Needs you</Badge> },
  { title: "Weekly usage report", meta: "Finished in 3m 12s", badge: <Badge variant="success">Done</Badge> },
  { title: "Migrate webhooks to v2", meta: "Rate limited by GitHub", badge: <Badge variant="danger">Failed</Badge> },
  { title: "Re-index the help center", meta: "Tomorrow at 06:00", badge: <Badge icon={<Clock />}>Scheduled</Badge> },
  { title: "Clean up stale branches", meta: "Paused by Mara", badge: <Badge icon={<Pause />}>Paused</Badge> },
];

/** Mirrors the reference recording (`videos/components/badge-dark.mp4`). */
export const Overview: Story = {
  render: () => (
    <div style={{ boxShadow: "0 0 0 0.5px rgba(255,255,255,0.1), 0 1px 2px rgba(0,0,0,0.4)" }} className="w-[400px] max-w-full overflow-hidden rounded-[10px] bg-sunken shadow-none">
      <div className="flex h-11 items-center justify-between px-4 shadow-[inset_0_-0.5px_0_rgb(255_255_255/0.08)]">
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-medium uppercase tracking-[0.06em] text-[#a6a6a6]">Runs</span>
          <Badge shape="count">{runs.length}</Badge>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-[12px] text-[#7e7e7f]">Needs you</span>
          <Badge shape="count" variant="warning" max={99} aria-label="128 waiting">{128}</Badge>
        </div>
      </div>
      <ul className="py-1">
        {runs.map((run) => (
          <li key={run.title} className="flex h-12 items-center justify-between gap-3 px-4">
            <div className="min-w-0">
              <p className="truncate text-[13px] font-medium leading-4 text-[#e8e8e8]">{run.title}</p>
              <p className="mt-0.5 truncate text-[12px] leading-[15px] text-[#7e7e7f]">{run.meta}</p>
            </div>
            {run.badge}
          </li>
        ))}
      </ul>
      <div className="flex h-11 items-center gap-2 px-4 shadow-[inset_0_0.5px_0_rgb(255_255_255/0.08)]">
        <span className="text-[12px] text-[#7e7e7f]">Triage agent</span>
        <Badge variant="accent" size="md">Beta</Badge>
      </div>
    </div>
  ),
};

export const Playground: Story = {};

export const Variants: Story = {
  render: () => (
    <div className="flex items-center gap-2">
      <Badge>Neutral</Badge>
      <Badge variant="info">Info</Badge>
      <Badge variant="warning">Warning</Badge>
      <Badge variant="success">Success</Badge>
      <Badge variant="danger">Danger</Badge>
      <Badge variant="accent">Accent</Badge>
    </div>
  ),
};

export const WithDot: Story = { args: { dot: true, variant: "warning", children: "Needs you" } };
export const Pulsing: Story = { args: { pulse: true, halo: true, variant: "info", children: "Running" } };
export const WithIcon: Story = { args: { icon: <Clock />, variant: "neutral", children: "Scheduled" } };
export const Count: Story = { args: { shape: "count", variant: "warning", max: 99, children: 128 } };

/** Three heights: sm 18px, md 20px, lg 22px (replaces `zoom` wrappers around a badge). */
export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-3">
      {(["sm", "md", "lg"] as const).map((size) => (
        <span key={size} className="flex items-center gap-2">
          <Badge variant="info" size={size}>Popular</Badge>
          <Badge variant="neutral" shape="count" size={size}>12</Badge>
        </span>
      ))}
    </div>
  ),
};
