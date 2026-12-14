import { useEffect, useRef, useState, type ReactNode } from "react";
import { Popover } from "radix-ui";
import {
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  Pause,
  Play,
} from "lucide-react";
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

/** Fixed UI texts of the pill and panel. */
export interface RunningNowLabels {
  /** Word after the running count in the pill. */
  running: string;
  /** Word after the waiting count in the pill. */
  needsYou: string;
  /** Prefix of the detail line of a paused task. */
  paused: string;
  /** Pause button name prefix ("Pause Ingest pipeline"). */
  pause: string;
  /** Resume button name prefix. */
  resume: string;
  /** Text and name prefix of the button of a task that needs you. */
  open: string;
}

const defaultLabels: RunningNowLabels = {
  running: "running",
  needsYou: "needs you",
  paused: "Paused",
  pause: "Pause",
  resume: "Resume",
  open: "Open",
};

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
  /** Called when the main area of a task row is pressed. */
  onTaskClick?: (id: string) => void;
  /** Summary read by assistive tech for the pill; receives the running and waiting counts. */
  formatSummary?: (running: number, waiting: number) => string;
  /** Fixed UI texts. */
  labels?: Partial<RunningNowLabels>;
  /** Render the panel in a portal on `document.body` (default) or in place, next to the pill. */
  portal?: boolean;
  /** Keep focus/scroll free outside the panel (non-modal, default) or trap it. */
  modal?: boolean;
  className?: string;
}

const tones = {
  amber: "text-[#e6c24d] light:text-[#e8b000]",
  orange: "text-[#f2a15c] light:text-[#f28a2e]",
  teal: "text-[#4fc3b4] light:text-[#13b3a0]",
  blue: "text-[#5b8def]",
} as const;

const SWAP_MS = 340;

/** Text that slides out and in when `value` changes (a counter, a status line). The outgoing text keeps its element. */
function Swap({
  value,
  children,
  className,
}: {
  value: string | number;
  children: ReactNode;
  className?: string;
}) {
  type Item = { key: number; value: string | number; node: ReactNode; phase: "rest" | "in" | "out" };
  const [items, setItems] = useState<Item[]>([{ key: 0, value, node: children, phase: "rest" }]);
  const shown = useRef(children);
  const top = items[items.length - 1];
  let list = items;
  if (top.value !== value) {
    list = [
      ...items.filter((i) => i.phase !== "out").map((i) => ({ ...i, node: i === top ? shown.current : i.node, phase: "out" as const })),
      { key: top.key + 1, value, node: children, phase: "in" },
    ];
    setItems(list);
  }
  shown.current = children;
  const leaving = list.some((i) => i.phase === "out");
  useEffect(() => {
    if (!leaving) return;
    const t = window.setTimeout(() => setItems((l) => l.filter((i) => i.phase !== "out")), SWAP_MS);
    return () => window.clearTimeout(t);
  }, [leaving, list.length]);
  return (
    <span className={cn("relative inline-block", className)}>
      <style href="ui-running-now-swap" precedence="default">
        {
          "@keyframes ui-running-now-out{from{opacity:1;transform:none}to{opacity:0;transform:translateY(-9.6px)}}@keyframes ui-running-now-in{from{opacity:0;transform:translateY(9.6px)}}"
        }
      </style>
      {list.map((i) =>
        i.phase === "out" ? (
          <span
            key={i.key}
            aria-hidden
            className="absolute inset-0 block animate-[ui-running-now-out_0.34s_cubic-bezier(0.22,1,0.36,1)_both]"
          >
            {i.node}
          </span>
        ) : (
          <span
            key={i.key}
            className={cn("block", i.phase === "in" && "animate-[ui-running-now-in_0.34s_cubic-bezier(0.22,1,0.36,1)_both]")}
          >
            {children}
          </span>
        ),
      )}
    </span>
  );
}

/** Ring with a pie wedge showing step/total. */
function ProgressPie({ value, className }: { value: number; className: string }) {
  const c = 2 * Math.PI * 2;
  return (
    <svg
      viewBox="0 0 14 14"
      className={cn("size-3.5 shrink-0 transition-colors duration-400", className)}
      aria-hidden
    >
      <circle
        cx="7"
        cy="7"
        r="5.75"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
      />
      <circle
        cx="7"
        cy="7"
        r="2"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeDasharray={`${Math.min(1, Math.max(0, value)) * c} ${c}`}
        transform="rotate(-90 7 7)"
        style={{
          transition: "stroke-dasharray 0.7s cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
    </svg>
  );
}

function Portal({ portal, children }: { portal: boolean; children: ReactNode }) {
  return portal ? <Popover.Portal>{children}</Popover.Portal> : <>{children}</>;
}

const pillRing =
  "[box-shadow:0_0_0_0.5px_rgba(255,255,255,0.1),0_1px_2px_rgba(0,0,0,0.4)] light:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.06),0_1px_1px_-1px_rgba(0,0,0,0.1),0_1px_2px_0_rgba(0,0,0,0.05)]";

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
  onTaskClick,
  needsYouLabel = "Needs you",
  openAllLabel = "Open Tasks",
  onOpenAll,
  formatSummary,
  labels,
  modal = false,
  portal = true,
  className,
}: RunningNowProps) {
  const text = { ...defaultLabels, ...labels };
  const [inner, setInner] = useState(defaultOpen);
  const [said, setSaid] = useState("");
  const open = openProp ?? inner;
  const running = tasks.filter((t) => t.status === "running").length;
  const waiting = tasks.filter((t) => t.status === "needs-you").length;
  const summary = formatSummary
    ? formatSummary(running, waiting)
    : `${typeof heading === "string" ? heading : "Background tasks"}: ${running} ${text.running}${waiting > 0 ? `, ${waiting} ${text.needsYou}` : ""}`;
  const needsYouText =
    typeof needsYouLabel === "string"
      ? needsYouLabel.toLowerCase()
      : text.needsYou;

  return (
    <Popover.Root
      open={open}
      modal={modal}
      onOpenChange={(o) => {
        setInner(o);
        onOpenChange?.(o);
      }}
    >
      <span className="relative inline-flex">
        <Popover.Trigger
          aria-label={summary}
          className={cn(
            "group inline-flex h-7 select-none items-center gap-1.5 rounded-[6px] bg-surface pl-2.5 pr-2 text-[12px] text-fg-soft",
            pillRing,
            "transition-colors hover:bg-[#252527] light:hover:bg-[#f5f5f5]",
            className,
          )}
        >
          <span
            aria-hidden
            className="size-2 rounded-[50%] [box-shadow:inset_0_0_0_1.5px_#4fc3b4] light:[box-shadow:inset_0_0_0_1.5px_#13b3a0]"
          />
          <span>
            <Swap value={running} className="font-medium tabular-nums text-fg">
              {running}
            </Swap>{" "}
            {text.running}
          </span>
          {waiting > 0 && (
            <>
              <span aria-hidden className="mx-[2.75px] text-white/50 light:text-black/27">
                ·
              </span>
              <span
                aria-hidden
                className="mr-px size-1.5 rounded-[50%] bg-[#e6c24d] light:bg-[#e8b000]"
              />
              <span>
                <Swap
                  value={waiting}
                  className="font-medium tabular-nums text-fg"
                >
                  {waiting}
                </Swap>{" "}
                {text.needsYou}
              </span>
            </>
          )}
          <ChevronDown
            className="size-3 text-muted transition-transform duration-200 ease-out-quint group-data-[state=open]:rotate-180"
            strokeWidth={1.5}
          />
        </Popover.Trigger>
        <span
          role="status"
          className="absolute left-full top-0 size-px overflow-hidden whitespace-nowrap"
        >
          {said}
        </span>
      </span>
      <style href="ui-running-now-pop" precedence="default">
        {"@keyframes ui-running-now-pop{from{opacity:0;transform:scale(0.92)}}"}
      </style>
      <Portal portal={portal}>
        <Popover.Content
          align="end"
          sideOffset={6}
          aria-label={typeof heading === "string" ? heading : undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
          onInteractOutside={
            modal ? undefined : (e) => openProp === true && e.preventDefault()
          }
          className="z-50 w-[21.25rem] max-w-[var(--radix-popover-content-available-width)] origin-[var(--radix-popover-content-transform-origin)] animate-[ui-pop_0.18s_cubic-bezier(0.22,1,0.36,1)_both] [--pop-from:0.98] [--pop-y:-4px] overflow-hidden rounded-[10px] bg-surface [box-shadow:0_0_0_0.5px_rgba(255,255,255,0.1),0_16px_32px_-12px_rgba(0,0,0,0.7)] light:[box-shadow:0_0_0_0.5px_rgba(0,0,0,0.08),0_12px_28px_-10px_rgba(0,0,0,0.16),0_1px_2px_0_rgba(0,0,0,0.05)] outline-none"
        >
          <h4 className="m-0 flex h-3 items-center gap-1.5 px-3 pt-0 text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-muted mt-3">
            {heading}
            <span className="tracking-normal tabular-nums text-white/50 light:text-black/27">
              {tasks.length}
            </span>
          </h4>
          <ul className="m-0 mt-2 list-none px-1 pb-1">
            {tasks.map((t) => {
              const paused = t.status === "paused";
              const waitingOnYou = t.status === "needs-you";
              const tone = paused ? "text-muted" : tones[t.tone ?? "amber"];
              const label = typeof t.name === "string" ? t.name : "task";
              const word = paused
                ? text.paused
                : waitingOnYou
                  ? String(needsYouLabel)
                  : text.running;
              const detailText =
                paused &&
                typeof t.detail === "string" &&
                !t.detail.startsWith(text.paused)
                  ? `${text.paused} · ${t.detail}`
                  : t.detail;
              // Starts with the row's visible text, in order (name, detail, badge), so the name contains it.
              const badgeText = waitingOnYou ? String(needsYouLabel) : `${t.step}/${t.total}`;
              const rowName = `${[label, typeof detailText === "string" ? detailText : null, badgeText].filter(Boolean).join(" ")}${waitingOnYou ? `. ${t.step} of ${t.total} steps` : ` – ${word}`}`;
              return (
                <li
                  key={t.id}
                  className="flex h-[52px] items-center rounded-[6px] pr-1.5 transition-colors hover:bg-white/5"
                >
                  <button
                    type="button"
                    aria-label={rowName}
                    onClick={() => onTaskClick?.(t.id)}
                    className="flex h-full min-w-0 flex-1 items-center gap-2.5 rounded-[6px] pl-[9px] pr-1.5 text-left outline-none focus-visible:bg-white/5"
                  >
                    <ProgressPie
                      value={t.total ? t.step / t.total : 0}
                      className={tone}
                    />{" "}
                    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                      <span className="truncate text-[13px] font-medium leading-4 text-fg">
                        {t.name}
                      </span>{" "}
                      {detailText != null && (
                        <Swap
                          value={
                            typeof detailText === "string" ? detailText : ""
                          }
                          className="block h-[15px] overflow-hidden whitespace-nowrap text-[12px] leading-[15px] text-muted"
                        >
                          {detailText}
                        </Swap>
                      )}
                    </span>{" "}
                    <span
                      className={cn(
                        "shrink-0",
                        waitingOnYou
                          ? "animate-[ui-running-now-pop_0.26s_cubic-bezier(0.22,1,0.36,1)_both] rounded-[5px] bg-[#e6c24d]/16 px-1.5 py-0.5 text-[11px] font-medium leading-[14px] text-[#e6c24d] light:bg-[#e8b000]/14 light:text-[#8f6c00]"
                          : "text-[12px] tabular-nums text-muted",
                      )}
                    >
                      {waitingOnYou ? needsYouLabel : badgeText}
                    </span>
                  </button>
                  {waitingOnYou ? (
                    <button
                      type="button"
                      aria-label={`${text.open} ${label} – ${needsYouText}`}
                      onClick={() => onOpenTask?.(t.id)}
                      className={cn(
                        "inline-flex h-7 shrink-0 animate-[ui-running-now-pop_0.26s_cubic-bezier(0.22,1,0.36,1)_both] items-center rounded-[6px] bg-surface px-2 text-[12px] font-medium text-fg transition-colors hover:bg-[#272729] light:hover:bg-[#f5f5f5]",
                        pillRing,
                      )}
                    >
                      {text.open}
                    </button>
                  ) : (
                    <button
                      type="button"
                      aria-label={`${paused ? text.resume : text.pause} ${label}`}
                      onClick={() => {
                        setSaid(
                          `${paused ? text.resume : text.pause} ${label}`,
                        );
                        if (paused) onResume?.(t.id);
                        else onPause?.(t.id);
                      }}
                      className="ml-1.5 inline-flex size-7 shrink-0 items-center justify-center rounded-[6px] text-muted outline-none transition-colors hover:bg-white/9 hover:text-fg"
                    >
                      {paused ? (
                        <Play className="size-3.5" strokeWidth={1.5} />
                      ) : (
                        <Pause className="size-3.5" strokeWidth={1.5} />
                      )}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {onOpenAll && (
            <div className="border-t border-white/8 p-1">
              <button
                type="button"
                onClick={onOpenAll}
                className="group flex h-8 w-full items-center gap-2 rounded-lg pl-[9px] pr-2 text-left text-[13px] text-fg outline-none transition-colors hover:bg-white/5 focus-visible:bg-white/5"
              >
                <ClipboardCheck
                  className="size-3.5 text-muted"
                  strokeWidth={1.5}
                />
                <span className="flex-1">{openAllLabel}</span>
                <ChevronRight className="size-3 text-muted" strokeWidth={1.5} />
              </button>
            </div>
          )}
        </Popover.Content>
      </Portal>
    </Popover.Root>
  );
}
