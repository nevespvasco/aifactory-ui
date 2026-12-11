import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Trash2 } from "lucide-react";
import { Button } from "@/components/button";
import { Dialog, DialogClose, DialogContent, DialogTrigger } from "./Dialog";

const meta = {
  title: "Overlays/Dialog",
  component: Dialog,
  tags: ["autodocs"],
  args: { onOpenChange: fn() },
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

const field =
  "w-full rounded-md border border-line bg-white/[0.035] px-2.5 text-[13px] text-fg outline-none transition-colors placeholder:text-subtle hover:border-line-strong focus-visible:border-accent";

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="mt-3.5 block">
    <span className="mb-1.5 block text-[12.5px] leading-4 text-muted">{label}</span>
    {children}
  </label>
);

const Glyph = ({ color }: { color: string }) => (
  <svg viewBox="0 0 12 12" className="size-3.5" fill={color} aria-hidden>
    {[
      [1, 1], [5, 1], [9, 1], [5, 5], [1, 5], [1, 9], [5, 9], [9, 9],
    ].map(([x, y]) => (
      <rect key={`${x}-${y}`} x={x} y={y} width="2.2" height="2.2" rx=".3" />
    ))}
  </svg>
);

const agents = [
  { name: "Release notes writer", color: "#4b6fd1" },
  { name: "Support triage", color: "#9a5fd0" },
];

function EditAgent({ container, defaultOpen, onOpenChange }: { container?: HTMLElement | null; defaultOpen?: boolean; onOpenChange?: (o: boolean) => void }) {
  return (
    <Dialog defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">Edit agent</Button>
      </DialogTrigger>
      <DialogContent
        container={container}
        title="Edit agent"
        description="Changes apply from its next run."
        footer={
          <>
            <DialogClose asChild>
              <Button size="sm" className="text-sm">Cancel</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button size="sm" variant="primary" className="text-sm">Save</Button>
            </DialogClose>
          </>
        }
      >
        <Field label="Name">
          <input className={`${field} h-8`} defaultValue="Release notes writer" />
        </Field>
        <Field label="Instructions">
          <textarea
            className={`${field} block h-[92px] resize-none py-1.5 text-[13px] leading-5`}
            defaultValue="Sum up last week's merged pull requests in plain words. Group them by area, leave out chores and dependency bumps."
          />
        </Field>
      </DialogContent>
    </Dialog>
  );
}

/** Mirrors the reference recording (`videos/components/dialog-dark.mp4`): the dialog is scoped to an app panel. */
export const Overview: Story = {
  render: (args) => {
    const [panel, setPanel] = useState<HTMLDivElement | null>(null);
    return (
      <div ref={setPanel} className="relative h-[420px] w-[560px] max-w-full overflow-hidden rounded-xl border border-line bg-surface">
        <p className="flex h-11 items-center gap-2 border-b border-line px-4 text-[10.5px] font-medium tracking-wider text-fg">
          AGENTS <span className="text-xs font-normal">{agents.length}</span>
        </p>
        <ul className="list-none p-0">
          {agents.map((a) => (
            <li key={a.name} className="flex h-[60px] items-center gap-3 border-b border-line px-4 text-sm text-fg">
              <Glyph color={a.color} />
              <span className="flex-1">{a.name}</span>
              {a === agents[0] && panel && <EditAgent container={panel} defaultOpen onOpenChange={args.onOpenChange} />}
              <Button variant="ghost" size="sm" iconOnly aria-label={`Delete ${a.name}`}>
                <Trash2 className="!size-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      </div>
    );
  },
};

/** Viewport-level modal opened from a trigger. */
export const WithTrigger: Story = { render: (args) => <EditAgent onOpenChange={args.onOpenChange} /> };

/** Small confirmation without a close button. */
export const Confirm: Story = {
  render: (args) => (
    <Dialog {...args}>
      <DialogTrigger asChild>
        <Button variant="danger">Delete agent</Button>
      </DialogTrigger>
      <DialogContent
        size="sm"
        hideClose
        title="Delete this agent?"
        description="Its runs and schedules are removed. This cannot be undone."
        footer={
          <>
            <DialogClose asChild>
              <Button size="sm">Cancel</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button size="sm" variant="danger">Delete</Button>
            </DialogClose>
          </>
        }
      />
    </Dialog>
  ),
};
