import { useState, type ReactNode } from "react";
import { Popover } from "radix-ui";
import { ChevronDown, ChevronRight, ClipboardCheck, Pause, Play } from "lucide-react";
import { cn } from "@/lib/cn";

export type RunningTaskStatus = "running" | "paused" | "needs-you";

export interface RunningTask {
  /** Stable id passed to callbacks. */
  id: string;
  /** Task name. */
  name: ReactNode;
  /** What it is doing right now ("Embedding chunks"). */
  detail?: ReactNode;
  /** Steps finished. */
  step: number;
  /** Total steps. */
  total: number;
  /** `running` shows a pause button, `paused` a resume button, `needs-you` a badge and an Open button. */
  status: RunningTaskStatus;
  /** Ring colour while active; paused tasks are always grey. */
  tone?: "amber" | "orange" | "teal" | "blue";
}

export interface RunningNowProps {
  /** Background tasks, in display order. */
  tasks: RunningTask[];
  /** Panel heading. */
  heading?: ReactNode;
  /** Controlled open state of the panel. */
  open?: boolean;
  /** Initial open state when uncontrolled. */
  defaultOpen?: boolean;
  /** Called when the panel opens or closes. */
  onOpenChange?: (open: boolean) => void;
  /** Called when a running task's pause button is pressed. */
  onPause?: (id: string) => void;
  /** Called when a paused task's resume button is pressed. */
  onResume?: (id: string) => void;
  /** Called when the Open button of a task that needs attention is pressed. */
  onOpenTask?: (id: string) => void;
  /** Badge text for tasks waiting on the user. */
  needsYouLabel?: ReactNode;
  /** Label of the footer link; the footer is hidden without `onOpenAll`. */
  openAllLabel?: ReactNode;
  /** Called when the footer link is pressed. */
  onOpenAll?: () => void;
  /** Keep focus/scroll free outside the panel (non-modal, default) or trap it. */
  modal?: boolean;
  className?: string;
}

const tones = { amber: "#e9c24a", orange: "#f0a04f", teal: "#4fd1c5", blue: "#5b8def" } as const;

/** Ring with a pie wedge showing step/total. */
function ProgressPie({ value, color }: { value: number; color: string }) {
  const r = 3.4;
  const c = 2 * Math.PI * (r / 2);
  return (
    <svg viewBox="0 0 14 14" className="size-3.5 shrink-0" aria-hidden>
      <circle cx="7" cy="7" r="5.75" fill="none" stroke={color} strokeWidth="1.5" />
      <circle
        cx="7"
        cy="7"
        r={r / 2}
        fill="none"
        stroke={color}
        strokeWidth={r}
        strokeDasharray={`${Math.min(1, Math.max(0, value)) * c} ${c}`}
        transform="rotate(-90 7 7)"
        style={{ transition: "stroke-dasharray 500ms cubic-bezier(0.22,1,0.36,1)" }}
      />
    </svg>
  );
}

/** Top-bar status pill that opens a panel of background tasks with progress and quick controls. */
export function RunningNow({
  tasks,
  heading = "Background tasks",
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  onPause,
  onResume,
  onOpenTask,
  needsYouLabel = "Needs you",
  openAllLabel = "Open Tasks",
  onOpenAll,
  modal = false,
  className,
}: RunningNowProps) {
  const [inner, setInner] = useState(defaultOpen);
  const open = openProp ?? inner;
  const running = tasks.filter((t) => t.status === "running").length;
  const waiting = tasks.filter((t) => t.status === "needs-you").length;

  return (
    <Popover.Root
      open={open}
      modal={modal}
      onOpenChange={(o) => {
        setInner(o);
        onOpenChange?.(o);
      }}
    >
      <Popover.Trigger
        className={cn(
          "group inline-flex h-7 select-none items-center gap-2 rounded-md border border-line bg-surface pl-2.5 pr-2 text-[0.75rem] text-muted",
          "transition-colors duration-150 hover:bg-raised data-[state=open]:bg-[#202022]",
          className,
        )}
      >
        <span aria-hidden className="size-2 rounded-full border-[1.5px] border-[#4fd1c5]" />
        <span>
          <b className="font-medium tabular-nums text-fg">{running}</b> running
        </span>
        {waiting > 0 && (
          <>
            <span aria-hidden className="px-0.5 text-faint">
              ·
            </span>
            <span aria-hidden className="size-1.5 rounded-full bg-[#e9c24a]" />
            <span>
              <b className="font-medium tabular-nums text-fg">{waiting}</b> needs you
            </span>
          </>
        )}
        <ChevronDown
          className="size-3.5 text-subtle transition-transform duration-200 ease-out-quint group-data-[state=open]:rotate-180"
          strokeWidth={1.5}
        />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          align="end"
          sideOffset={6}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={modal ? undefined : (e) => openProp === true && e.preventDefault()}
          className="z-50 w-[21.25rem] max-w-[var(--radix-popover-content-available-width)] origin-[var(--radix-popover-content-transform-origin)] animate-pop-in overflow-hidden rounded-xl border border-line bg-[#1e1e20] shadow-overlay outline-none"
        >
          <h4 className="m-0 flex h-[1.9375rem] items-end gap-1.5 px-3 pb-[0.3125rem] text-[0.625rem] font-medium uppercase leading-4 tracking-[0.07em] text-subtle">
            {heading}
            <span className="tabular-nums text-faint">{tasks.length}</span>
          </h4>
          <ul className="m-0 list-none p-0 pb-[0.25rem] pt-[0.125rem]">
            {tasks.map((t) => {
              const paused = t.status === "paused";
              const color = paused ? "#77777c" : tones[t.tone ?? "amber"];
              const label = typeof t.name === "string" ? t.name : "task";
              return (
                <li key={t.id} className="flex h-[3.25rem] items-center gap-2.5 pl-[0.8125rem] pr-2.5 transition-colors duration-150 hover:bg-white/[0.02]">
                  <ProgressPie value={t.total ? t.step / t.total : 0} color={color} />
                  <div className="min-w-0 flex-1">
                    <p className="m-0 truncate text-[0.8125rem] font-medium leading-[1.125rem] text-fg">{t.name}</p>
                    {t.detail != null && <p className="m-0 truncate text-[0.75rem] leading-[1.125rem] text-subtle">{t.detail}</p>}
                  </div>
                  {t.status === "needs-you" ? (
                    <>
                      <span className="-mr-1 inline-flex h-[1.125rem] shrink-0 items-center rounded-[0.3125rem] bg-warning-bg px-1.5 text-[0.6875rem] font-medium text-[#e9c24a]">
                        {needsYouLabel}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenTask?.(t.id)}
                        className="inline-flex h-7 shrink-0 items-center rounded-md border border-line bg-surface px-2 text-[0.75rem] font-medium text-fg shadow-card transition-colors duration-150 hover:bg-raised active:scale-[0.97]"
                      >
                        Open
                      </button>
                    </>
                  ) : (
                    <>
                      <span
                        className="shrink-0 text-[0.75rem] tabular-nums text-subtle"
                        aria-label={`${t.step} of ${t.total} steps`}
                      >
                        {t.step}/{t.total}
                      </span>
                      <button
                        type="button"
                        aria-label={paused ? `Resume ${label}` : `Pause ${label}`}
                        onClick={() => (paused ? onResume?.(t.id) : onPause?.(t.id))}
                        className="ml-0.5 inline-flex size-7 shrink-0 items-center justify-center rounded-md text-subtle transition-colors duration-150 hover:bg-raised hover:text-fg active:scale-[0.94]"
                      >
                        {paused ? <Play className="size-3" strokeWidth={1.5} /> : <Pause className="size-3" strokeWidth={1.5} />}
                      </button>
                    </>
                  )}
                </li>
              );
            })}
          </ul>
          {onOpenAll && (
            <button
              type="button"
              onClick={onOpenAll}
              className="group flex h-[2.375rem] w-full items-center gap-2 border-t border-line pl-[0.8125rem] pr-[0.5625rem] text-left text-[0.8125rem] font-medium text-fg -outline-offset-2 transition-colors duration-150 hover:bg-white/[0.03]"
            >
              <ClipboardCheck className="size-3.5 text-subtle" strokeWidth={1.5} />
              <span className="flex-1">{openAllLabel}</span>
              <ChevronRight className="size-3.5 text-subtle transition-transform duration-200 ease-out-quint group-hover:translate-x-0.5" strokeWidth={1.5} />
            </button>
          )}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
