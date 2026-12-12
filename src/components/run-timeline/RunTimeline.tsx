import { Fragment, useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { Ban, Check, ChevronRight, Circle, LoaderCircle, Minus, Pause, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { Collapse } from "@/components/disclosure";
import type { StageStatus } from "@/components/stage-strip";

export type TimelineStepStatus = StageStatus;
export type TimelineBadgeTone = "neutral" | "info" | "success" | "warning" | "danger";

export interface TimelineStepBadge {
  /** Stable id. */
  id: string;
  /** Visible text. */
  label: string;
  /** Colour role. */
  tone?: TimelineBadgeTone;
  /** Tooltip. */
  title?: string;
  /** Leading icon (12px). */
  icon?: ReactNode;
}

export interface TimelineStep {
  /** Stable id (a path for nested steps). */
  id: string;
  /** Step name. */
  title: string;
  /** Where it stands. */
  status: TimelineStepStatus;
  /** Word for the status, shown when it is not the expected one (default: hidden for `succeeded`). */
  statusText?: ReactNode;
  /** Kind of step: an icon and its name, quiet, after the title. */
  kind?: ReactNode;
  /** Tags after the kind. */
  badges?: TimelineStepBadge[];
  /** Right-aligned facts: model, tokens, cost, duration. */
  meta?: ReactNode;
  /** Shown under the title instead of a body: why a step was skipped, what stopped it. */
  note?: ReactNode;
  /** Content that opens under the row. Without it the row does not open. */
  body?: ReactNode;
  /** Shown between the row and the children: a group's progress, a loop's counter. */
  summary?: ReactNode;
  /** Shown after the children: how a loop ended. */
  footer?: ReactNode;
  /** Steps inside this one (a loop's passes, a parallel group's branches). */
  children?: TimelineStep[];
  /** Heading above this step among its siblings, printed when it changes ("Iteration 2"). */
  group?: string;
  /** Lays the children side by side instead of one under the other. */
  branches?: boolean;
}

export interface RunTimelineLabels {
  /** Accessible name of the list. */
  steps: string;
  /** Accessible name of the status icon, by status. */
  status: Record<TimelineStepStatus, string>;
}

const defaultLabels: RunTimelineLabels = {
  steps: "Steps",
  status: { pending: "Pending", running: "Running", waiting: "Needs approval", succeeded: "Succeeded", failed: "Failed", skipped: "Skipped", cancelled: "Cancelled" },
};

export interface RunTimelineProps extends Omit<HTMLAttributes<HTMLOListElement>, "children"> {
  /** Steps in order. */
  steps: TimelineStep[];
  /** Ids of the open rows (controlled). */
  openIds?: string[];
  /** Ids open at first when uncontrolled. */
  defaultOpenIds?: string[];
  /** Called with the next open ids when a row is opened or closed. */
  onOpenIdsChange?: (ids: string[]) => void;
  /** Called when a row is pressed, whether or not it opens. */
  onStepSelect?: (id: string, step: TimelineStep) => void;
  /** Override any UI text. */
  labels?: Partial<RunTimelineLabels> & { status?: Partial<RunTimelineLabels["status"]> };
}

const glyph: Record<TimelineStepStatus, ReactNode> = {
  pending: <Circle className="text-faint" />,
  running: <LoaderCircle className="animate-spin text-info" />,
  waiting: <Pause className="text-warning" />,
  succeeded: <Check className="text-success" />,
  failed: <X className="text-danger" />,
  skipped: <Minus className="text-subtle" />,
  cancelled: <Ban className="text-subtle" />,
};

const card: Record<TimelineStepStatus, string> = {
  pending: "border-dashed border-line bg-transparent opacity-90",
  skipped: "border-dashed border-line bg-transparent opacity-90",
  cancelled: "border-dashed border-line bg-transparent opacity-90",
  running: "border-info/45 bg-surface",
  waiting: "border-warning/50 bg-surface ring-2 ring-warning/10",
  succeeded: "border-line bg-surface",
  failed: "border-danger-line bg-danger-bg/40",
};

const badge: Record<TimelineBadgeTone, string> = {
  neutral: "bg-overlay text-fg-soft",
  info: "bg-info-bg text-info",
  success: "bg-success-bg text-success",
  warning: "bg-warning-bg text-warning",
  danger: "bg-danger-bg text-danger",
};

interface Ctx {
  open: Set<string>;
  toggle: (id: string) => void;
  select?: (id: string, step: TimelineStep) => void;
  text: RunTimelineLabels;
  base: string;
}

function Item({ step, ctx, branch }: { step: TimelineStep; ctx: Ctx; branch?: boolean }) {
  const reactId = useId();
  const open = ctx.open.has(step.id);
  const hasBody = step.body !== undefined && step.body !== null;
  const status = step.statusText ?? (step.status === "succeeded" ? null : ctx.text.status[step.status]);
  const panelId = `${ctx.base}-${reactId}`;
  // A body is built the first time its row opens and kept, so closed rows of a long run cost nothing.
  const [opened, setOpened] = useState(open);
  if (open && !opened) setOpened(true);
  return (
    <li data-step-id={step.id} className="relative flex gap-2 pb-1 [&:last-child>[data-rail]]:hidden">
      <span data-rail aria-hidden className="absolute bottom-[-0.125rem] left-[0.5625rem] top-6 w-px bg-line-strong" />
      <span role="img" aria-label={ctx.text.status[step.status]} className="relative z-[1] grid h-8 w-5 shrink-0 place-items-center bg-page [&_svg]:size-4 [&_svg]:stroke-[1.75]">
        {glyph[step.status]}
      </span>
      <div className={cn("min-w-0 flex-1 rounded-lg border transition-colors duration-150", card[step.status], branch && "min-w-[14rem]")}>
        <button
          type="button"
          aria-expanded={hasBody ? open : undefined}
          aria-controls={hasBody ? panelId : undefined}
          onClick={() => {
            ctx.select?.(step.id, step);
            if (hasBody) ctx.toggle(step.id);
          }}
          className={cn("flex min-h-8 w-full flex-wrap items-center gap-x-2 gap-y-0.5 rounded-lg px-2.5 py-1 text-left", hasBody ? "hover:bg-hover" : "cursor-default")}
        >
          <span className="text-[0.8125rem] font-medium text-fg">{step.title}</span>
          {step.kind && <span className="inline-flex items-center gap-1 text-[0.6875rem] text-subtle [&_svg]:size-3">{step.kind}</span>}
          {step.badges?.map((b) => (
            <span key={b.id} title={b.title} className={cn("inline-flex h-[1.125rem] items-center gap-1 rounded-[0.3125rem] px-1.5 text-[0.6875rem]", badge[b.tone ?? "neutral"])}>
              {b.icon && <span aria-hidden className="[&_svg]:size-3">{b.icon}</span>}
              {b.label}
            </span>
          ))}
          {status && <span className="text-[0.6875rem] text-muted">{status}</span>}
          <span className="ml-auto flex items-center gap-2 text-[0.6875rem] tabular-nums text-muted">
            {step.meta}
            {hasBody && <ChevronRight aria-hidden className={cn("size-3.5 transition-transform duration-200", open && "rotate-90")} />}
          </span>
        </button>
        {step.note && <p className="m-0 px-2.5 pb-1.5 text-[0.75rem] text-muted">{step.note}</p>}
        {hasBody && (
          <Collapse id={panelId} open={open}>
            <div className="flex flex-col gap-2 border-t border-line px-2.5 py-2">{opened ? step.body : null}</div>
          </Collapse>
        )}
        {step.summary && <div className="px-2.5 pb-1">{step.summary}</div>}
        {step.children && step.children.length > 0 && (
          <div className="px-2 pb-1.5 pt-0.5">
            <Steps steps={step.children} ctx={ctx} branches={step.branches} />
          </div>
        )}
        {step.footer && <div className="px-2.5 pb-1.5">{step.footer}</div>}
      </div>
    </li>
  );
}

function Steps({ steps, ctx, branches }: { steps: TimelineStep[]; ctx: Ctx; branches?: boolean }) {
  let group: string | undefined;
  return (
    <ol className={cn("m-0 list-none p-0", branches ? "grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-1.5" : "flex flex-col")}>
      {steps.map((step) => {
        const heading = step.group !== undefined && step.group !== group ? step.group : undefined;
        group = step.group;
        return (
          <Fragment key={step.id}>
            {heading && <li role="presentation" className="px-1 pb-0.5 pt-1.5 text-[0.625rem] font-medium uppercase tracking-[0.05em] text-subtle">{heading}</li>}
            <Item step={step} ctx={ctx} branch={branches} />
          </Fragment>
        );
      })}
    </ol>
  );
}

/** The steps of a run, top to bottom: a status icon on a rail, a row with the facts, and a body that opens. Loops and groups nest. */
export function RunTimeline({ steps, openIds, defaultOpenIds = [], onOpenIdsChange, onStepSelect, labels, className, ...props }: RunTimelineProps) {
  const text = { ...defaultLabels, ...labels, status: { ...defaultLabels.status, ...labels?.status } };
  const [ids, setIds] = useControllableState<string[]>({ value: openIds, defaultValue: defaultOpenIds, onChange: onOpenIdsChange });
  const base = useId();
  const ctx: Ctx = {
    open: new Set(ids),
    toggle: (id) => setIds((current) => (current.includes(id) ? current.filter((x) => x !== id) : [...current, id])),
    select: onStepSelect,
    text,
    base,
  };
  return (
    <div aria-label={text.steps} role="group" className={cn("min-w-0", className)} {...(props as HTMLAttributes<HTMLDivElement>)}>
      <Steps steps={steps} ctx={ctx} />
    </div>
  );
}
