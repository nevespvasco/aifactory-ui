import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Pencil, Trash2 } from "lucide-react";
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
  "w-full rounded-[8px] bg-raised px-2.5 text-[13px] text-white/90 outline-none transition-shadow duration-[140ms] ease-[ease] placeholder:text-subtle " +
  "[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.14)] focus-visible:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.3)] " +
  "light:bg-surface light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.12),0_1px_2px_0_rgb(0_0_0/0.04)] light:focus-visible:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.3)]";

const Field = ({ label, children }: { label: string; children: ReactNode }) => (
  <label className="block [&+&]:mt-3.5">
    <span className="mb-[7px] block text-xs leading-[15px] font-medium text-fg-soft">{label}</span>
    {children}
  </label>
);

const cells = [
  [0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2],
];

const Glyph = ({ color, skip }: { color: string; skip?: number[] }) => (
  <span aria-hidden className="relative size-3 shrink-0">
    {cells.map(([x, y], i) =>
      skip?.includes(i) ? null : (
        <i key={i} className={`absolute size-[3px] rounded-[1px] ${color}`} style={{ left: [0, 5, 9][x], top: [0, 5, 9][y] }} />
      ),
    )}
  </span>
);

const agents = [
  { name: "Release notes writer", detail: "Every Monday · posts to #eng-updates", color: "bg-[rgb(77_141_255/0.85)] light:bg-[#3883e8]", skip: [] },
  { name: "Inbox triage", detail: "On every new email · labels and drafts replies", color: "bg-[#b97cf5] light:bg-[#a651f0]", skip: [5] },
];

function EditAgent({
  container,
  modal,
  open,
  defaultOpen,
  onOpenChange,
  children,
}: {
  container?: HTMLElement | null;
  modal?: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (o: boolean) => void;
  children?: ReactNode;
}) {
  return (
    <Dialog modal={modal} open={open} defaultOpen={defaultOpen} onOpenChange={onOpenChange}>
      {children}
      <DialogContent
        container={container}
        title="Edit agent"
        description="Changes apply from its next run."
        footer={
          <>
            <DialogClose asChild>
              <Button size="sm" animateOnMount className="rounded-[6px] px-2.5 text-[13px]">Cancel</Button>
            </DialogClose>
            <DialogClose asChild>
              <Button size="sm" variant="primary" animateOnMount className="rounded-[6px] px-2.5 text-[13px]">Save</Button>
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

/**
 * Mirrors the reference recording (`videos/components/dialog-dark.mp4`): the dialog is scoped to an app panel, its scrim covers
 * the panel. It is modal (the reference is not): focus stays in the dialog, the rest is hidden from assistive tech and inert,
 * Escape closes it. `modal={false}` is still available for a dialog that does not block the page.
 */
export const Overview: Story = {
  render: (args) => {
    const [panel, setPanel] = useState<HTMLElement | null>(null);
    const [open, setOpen] = useState(true);
    const change = (o: boolean) => {
      setOpen(o);
      args.onOpenChange?.(o);
    };
    return (
      <section
        ref={setPanel}
        aria-label="Agents"
        className="ring-card relative h-[420px] w-[560px] max-w-full overflow-hidden rounded-xl bg-[#141416] light:bg-surface"
      >
        <header className="flex h-11 items-center gap-1.5 px-4 shadow-[inset_0_-0.5px_0_0_rgb(255_255_255/0.08)]">
          <span className="text-[10px] font-medium uppercase tracking-[0.5px] text-fg-soft">Agents</span>
          <span className="text-xs text-muted">{agents.length}</span>
        </header>
        {panel && (
          <EditAgent container={panel} open={open} onOpenChange={change}>
            <ul inert={open} className="list-none p-0 pt-1">
              {agents.map((a) => (
                <li key={a.name} className="flex h-[60px] items-center gap-3.5 pr-3 pl-[18px] shadow-[inset_0_-0.5px_0_0_rgb(255_255_255/0.06)]">
                  <Glyph color={a.color} skip={a.skip} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] leading-4 font-medium text-white">{a.name}</div>
                    <div className="mt-0.5 truncate text-xs leading-[15px] text-muted">{a.detail}</div>
                  </div>
                  <DialogTrigger asChild>
                    <Button variant="secondary" size="sm" animateOnMount leadingIcon={<Pencil />} className="h-6 gap-1 rounded-[6px] pr-2 pl-[8.5px] text-xs [&_svg]:size-3.5">
                      Edit
                    </Button>
                  </DialogTrigger>
                  <Button variant="ghost" size="sm" iconOnly animateOnMount aria-label={`Delete ${a.name}`} className="-ml-2.5 size-6 [&_svg]:size-3.5">
                    <Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
          </EditAgent>
        )}
      </section>
    );
  },
};

/** Viewport-level modal opened from a trigger. */
export const WithTrigger: Story = { render: (args) => (
    <EditAgent onOpenChange={args.onOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">Edit agent</Button>
      </DialogTrigger>
    </EditAgent>
  ),
};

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
