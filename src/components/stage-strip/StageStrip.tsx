import { useEffect, useRef, type HTMLAttributes, type ReactNode } from "react";
import { Ban, Check, Circle, LoaderCircle, Minus, Pause, X } from "lucide-react";
import { cn } from "@/lib/cn";

export type StageStatus = "pending" | "running" | "waiting" | "succeeded" | "failed" | "skipped" | "cancelled";

export interface StageChip {
  /** Stable id. */
  id: string;
  /** Visible text. */
  label: string;
  /** Tooltip. */
  title?: string;
  /** Dashed and quiet: something expected, not yet settled. */
  muted?: boolean;
  /** Leading icon (12px). */
  icon?: ReactNode;
}

export interface Stage {
  /** Stable id. */
  id: string;
  /** Stage name. */
  title: string;
  /** Where it stands. */
  status: StageStatus;
  /** Replaces the status word on the second line (for example "Succeeded · 53s"). */
  statusText?: ReactNode;
  /** Extra text after the status. */
  detail?: ReactNode;
  /** Mark of the stage kind (12px icon). */
  icon?: ReactNode;
  /** Small tags under the line, for example the models a stage uses. */
  chips?: StageChip[];
  /** Accessible name of the card; defaults to "title: statusText". */
  label?: string;
}

export interface StageStripLabels {
  /** Status words, by status. */
  status: Record<StageStatus, string>;
  /** `+2` after the chips that did not fit. */
  more: (count: number) => string;
}

const defaultLabels: StageStripLabels = {
  status: { pending: "Pending", running: "Running", waiting: "Needs approval", succeeded: "Succeeded", failed: "Failed", skipped: "Skipped", cancelled: "Cancelled" },
  more: (n) => `+${n}`,
};

export interface StageStripProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "onSelect"> {
  /** Stages in order, left to right. */
  stages: Stage[];
  /** Id of the stage the run is on; it stays in view as the run moves. */
  currentId?: string;
  /** Called when a stage card is pressed. */
  onStageSelect?: (id: string, stage: Stage) => void;
  /** Chips shown per card before the rest fold into `+n`. */
  maxChips?: number;
  /** Override any UI text. */
  labels?: Partial<StageStripLabels> & { status?: Partial<StageStripLabels["status"]> };
}

const glyph: Record<StageStatus, ReactNode> = {
  pending: <Circle className="text-faint" />,
  running: <LoaderCircle className="animate-spin text-info" />,
  waiting: <Pause className="text-warning" />,
  succeeded: <Check className="text-success" />,
  failed: <X className="text-danger" />,
  skipped: <Minus className="text-subtle" />,
  cancelled: <Ban className="text-subtle" />,
};

const edge: Record<StageStatus, string> = {
  pending: "border-dashed border-line-strong bg-transparent",
  running: "border-info/50 bg-surface",
  waiting: "border-warning/50 bg-surface",
  succeeded: "border-success/30 bg-surface",
  failed: "border-danger-line bg-danger-bg/40",
  skipped: "border-dashed border-line bg-transparent",
  cancelled: "border-dashed border-line bg-transparent",
};

/** The run as a row of small stage cards, left to right: where it is and what comes next at a glance. */
export function StageStrip({ stages, currentId, onStageSelect, maxChips = 2, labels, className, ...props }: StageStripProps) {
  const text = { ...defaultLabels, ...labels, status: { ...defaultLabels.status, ...labels?.status } };
  const list = useRef<HTMLOListElement>(null);

  // Keep the stage the run is on in view without taking the page's scroll.
  useEffect(() => {
    const box = list.current;
    const card = box && [...box.querySelectorAll<HTMLElement>("[data-stage-id]")].find((el) => el.dataset.stageId === currentId);
    if (!box || !card) return;
    const left = card.offsetLeft - box.offsetLeft;
    if (left < box.scrollLeft || left + card.offsetWidth > box.scrollLeft + box.clientWidth) box.scrollTo({ left: Math.max(0, left - 16), behavior: "smooth" });
  }, [currentId]);

  if (stages.length === 0) return null;
  return (
    <nav {...props} className={cn("min-w-0", className)}>
      <ol ref={list} className="m-0 flex list-none items-stretch overflow-x-auto p-0 pb-1.5 [scrollbar-width:thin]">
        {stages.map((stage, index) => {
          const shown = (stage.chips ?? []).slice(0, maxChips);
          const hidden = (stage.chips ?? []).slice(maxChips);
          const statusText = stage.statusText ?? text.status[stage.status];
          return (
            <li key={stage.id} data-stage-id={stage.id} className="flex min-w-[9.5rem] max-w-[14rem] flex-1 items-center">
              {index > 0 && <span aria-hidden className={cn("h-px w-2.5 shrink-0", stage.status === "pending" ? "bg-line-strong" : "bg-success/40")} />}
              <button
                type="button"
                aria-current={stage.id === currentId ? "step" : undefined}
                aria-label={stage.label ?? `${stage.title}: ${typeof statusText === "string" ? statusText : text.status[stage.status]}`}
                onClick={() => onStageSelect?.(stage.id, stage)}
                className={cn(
                  "flex min-w-0 flex-1 flex-col items-stretch gap-0.5 self-stretch rounded-lg border px-2.5 py-1.5 text-left transition-colors duration-150 hover:bg-hover",
                  edge[stage.status],
                  stage.id === currentId && "ring-1 ring-line-strong",
                )}
              >
                <span className="flex min-w-0 items-center gap-1.5">
                  <span aria-hidden className="grid size-4 shrink-0 place-items-center [&_svg]:size-3.5 [&_svg]:stroke-[1.75]">{glyph[stage.status]}</span>
                  <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-medium text-fg">{stage.title}</span>
                  {stage.icon && <span aria-hidden className="shrink-0 text-subtle [&_svg]:size-3">{stage.icon}</span>}
                </span>
                <span className="flex min-w-0 pl-[1.375rem] text-[0.6875rem] leading-4 text-muted">
                  <span className="truncate">{statusText}{stage.detail ? <span className="text-subtle"> · {stage.detail}</span> : null}</span>
                </span>
                {shown.length > 0 && (
                  <span className="flex min-w-0 flex-wrap gap-1 pl-[1.375rem]">
                    {shown.map((chip) => (
                      <span key={chip.id} title={chip.title} className={cn("inline-flex h-[1.125rem] max-w-full items-center gap-1 rounded-[0.3125rem] border px-1.5 text-[0.625rem]", chip.muted ? "border-dashed border-line-strong text-subtle" : "border-line bg-raised text-muted")}>
                        {chip.icon && <span aria-hidden className="[&_svg]:size-2.5">{chip.icon}</span>}
                        <span className="truncate">{chip.label}</span>
                      </span>
                    ))}
                    {hidden.length > 0 && (
                      <span title={hidden.map((c) => c.title ?? c.label).join("\n")} className="inline-flex h-[1.125rem] items-center rounded-[0.3125rem] border border-line bg-raised px-1.5 text-[0.625rem] text-muted">
                        {text.more(hidden.length)}
                      </span>
                    )}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
