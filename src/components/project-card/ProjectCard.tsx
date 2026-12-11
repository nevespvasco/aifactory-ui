import { useEffect, useId, useState, type ReactNode } from "react";
import { ArrowRight, Check } from "lucide-react";
import { cn } from "@/lib/cn";

export type ProjectCardTone = "warning" | "success" | "info" | "danger" | "neutral";

export interface ProjectCardTask {
  /** Unique id. */
  id: string;
  /** Task label. */
  label: string;
  /** Whether the task is complete. */
  done?: boolean;
}

export interface ProjectCardMember {
  /** Full name (used for the accessible label and the initial). */
  name: string;
  /** Avatar background colour. */
  color?: string;
  /** Initial text colour. */
  textColor?: string;
}

export interface ProjectCardProps {
  /** Project name. */
  title: string;
  /** Status pill label. */
  status?: string;
  /** Status pill colour. */
  statusTone?: ProjectCardTone;
  /** Icon inside the status pill. */
  statusIcon?: ReactNode;
  /** Due date text next to the status. */
  due?: string;
  /** Stacked member avatars. */
  members?: ProjectCardMember[];
  /** Checklist revealed when the card is expanded. */
  tasks: ProjectCardTask[];
  /** Footer text; receives the number of open tasks. */
  remainingLabel?: (remaining: number) => string;
  /** Label of the footer action. */
  actionLabel?: string;
  /** Fires when the footer action is pressed. */
  onAction?: () => void;
  /** Fires when a task is toggled. */
  onTaskChange?: (id: string, done: boolean) => void;
  /** Controlled expanded state. */
  expanded?: boolean;
  /** Initial expanded state (uncontrolled). */
  defaultExpanded?: boolean;
  /** Fires when the card expands or collapses. */
  onExpandedChange?: (expanded: boolean) => void;
  /** Expand on header click (default) or while the card is hovered/focused. */
  expandOn?: "click" | "hover";
  /** Class for the card. */
  className?: string;
}

const tones: Record<ProjectCardTone, string> = {
  warning: "bg-warning-bg text-[#eac054]",
  success: "bg-success-bg text-success",
  info: "bg-info-bg text-info",
  danger: "bg-danger-bg text-danger",
  neutral: "bg-raised text-muted",
};

function Ring({ done, total }: { done: number; total: number }) {
  const r = 12.5;
  const c = 2 * Math.PI * r;
  const gap = total > 1 ? 3 : 0;
  const seg = c / Math.max(1, total) - gap;
  return (
    <span className="relative flex size-7 shrink-0 items-center justify-center">
      <svg aria-hidden viewBox="0 0 28 28" className="absolute inset-0 -rotate-90">
        {Array.from({ length: total }, (_, i) => (
          <circle
            key={i}
            cx="14"
            cy="14"
            r={r}
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={`${seg} ${c - seg}`}
            strokeDashoffset={-(i * (seg + gap) + gap / 2)}
            className={cn("transition-[stroke] duration-300", i < done ? "stroke-[#4cb0fc]" : "stroke-[#2f2f32]")}
          />
        ))}
      </svg>
      <span className="text-[0.8125rem] font-medium tabular-nums text-fg">{done}</span>
    </span>
  );
}

/** Compact project summary that expands into a task checklist with a footer action. */
export function ProjectCard({
  title,
  status,
  statusTone = "warning",
  statusIcon,
  due,
  members = [],
  tasks,
  remainingLabel = (n) => `${n} left`,
  actionLabel,
  onAction,
  onTaskChange,
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  expandOn = "click",
  className,
}: ProjectCardProps) {
  const panelId = useId();
  const [open, setOpen] = useState(defaultExpanded);
  const [done, setDone] = useState<Record<string, boolean>>(() => Object.fromEntries(tasks.map((t) => [t.id, !!t.done])));
  useEffect(() => setDone(Object.fromEntries(tasks.map((t) => [t.id, !!t.done]))), [tasks]);

  const isOpen = expanded ?? open;
  const toggle = (next: boolean) => {
    setOpen(next);
    onExpandedChange?.(next);
  };
  const count = tasks.filter((t) => done[t.id]).length;
  const hover = expandOn === "hover";

  return (
    <div
      className={cn("w-80 overflow-hidden rounded-xl border border-line bg-[#1c1c1e] shadow-card", className)}
      onMouseEnter={hover ? () => toggle(true) : undefined}
      onMouseLeave={hover ? () => toggle(false) : undefined}
      onFocus={hover ? () => toggle(true) : undefined}
      onBlur={
        hover
          ? (event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) toggle(false);
            }
          : undefined
      }
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        onClick={() => toggle(hover ? true : !isOpen)}
        className="flex h-16 w-full items-center gap-3 pl-3.5 pr-2.5 text-left transition-colors duration-150 hover:bg-white/[0.02] focus-visible:-outline-offset-2"
      >
        <Ring done={count} total={tasks.length} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[0.8125rem] font-medium leading-5 text-fg">{title}</span>
          <span className="flex items-center gap-1.5">
            {status && (
              <span
                className={cn(
                  "inline-flex h-5 items-center gap-1 rounded-[0.3125rem] px-1.5 text-xs font-medium [&_svg]:size-3 [&_svg]:stroke-[2.25]",
                  tones[statusTone],
                )}
              >
                {statusIcon}
                {status}
              </span>
            )}
            {due && <span className="truncate text-xs text-subtle">{due}</span>}
          </span>
        </span>
        {members.length > 0 && (
          <span className="flex shrink-0" aria-label={members.map((m) => m.name).join(", ")}>
            {members.map((member, i) => (
              <span
                key={member.name}
                title={member.name}
                className={cn(
                  "flex size-[1.375rem] items-center justify-center rounded-full border border-[#1c1c1e] text-[0.5625rem] font-medium",
                  i > 0 && "-ml-[0.4375rem]",
                )}
                style={{ background: member.color ?? "#2c2c2f", color: member.textColor ?? "#c4c4c8" }}
              >
                {member.name.charAt(0).toUpperCase()}
              </span>
            ))}
          </span>
        )}
      </button>

      <div
        id={panelId}
        inert={!isOpen}
        className={cn(
          "grid transition-[grid-template-rows] ease-out-quint",
          isOpen ? "grid-rows-[1fr] duration-400" : "grid-rows-[0fr] duration-300",
        )}
      >
        <div className="min-h-0 overflow-hidden">
          <ul className="mx-3 border-t border-line pb-[0.375rem] pt-[0.375rem]">
            {tasks.map((task, index) => {
              const checked = !!done[task.id];
              return (
                <li
                  key={task.id}
                  className={cn(
                    "transition-[opacity,transform] duration-300 ease-out-quint",
                    isOpen ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0",
                  )}
                  style={{ transitionDelay: isOpen ? `${60 + index * 35}ms` : "0ms" }}
                >
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={checked}
                    onClick={() => {
                      setDone((prev) => ({ ...prev, [task.id]: !checked }));
                      onTaskChange?.(task.id, !checked);
                    }}
                    className="group -mx-1 flex h-8 w-[calc(100%+8px)] items-center gap-[0.6875rem] rounded-md px-1 text-left text-[0.8125rem] transition-colors duration-150 hover:bg-white/[0.03]"
                  >
                    <span
                      className={cn(
                        "flex size-3.5 shrink-0 items-center justify-center rounded-full border-[1.5px] transition-colors duration-200",
                        checked ? "border-[#4cb0fc] bg-[#4cb0fc]" : "border-[#4a4a4e] group-hover:border-muted",
                      )}
                    >
                      <Check
                        aria-hidden
                        className={cn(
                          "size-[0.5625rem] stroke-[3.5] text-white transition-[opacity,transform] duration-200 ease-out-quint",
                          checked ? "scale-100 opacity-100" : "scale-50 opacity-0",
                        )}
                      />
                    </span>
                    <span className={cn("truncate transition-colors duration-200", checked ? "text-[#85858a]" : "text-fg")}>
                      {task.label}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="flex h-11 items-center justify-between border-t border-line pl-3 pr-2">
            <span className="text-xs text-subtle">{remainingLabel(tasks.length - count)}</span>
            {actionLabel && (
              <button
                type="button"
                onClick={onAction}
                className="inline-flex h-7 items-center gap-1.5 rounded-md bg-[#f0f0f0] pl-2.5 pr-2 text-[0.8125rem] font-medium text-solid-fg transition-[background-color,transform] duration-150 ease-out-quint hover:bg-white active:scale-[0.97]"
              >
                {actionLabel}
                <ArrowRight aria-hidden className="size-3.5 stroke-[2.25]" />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
