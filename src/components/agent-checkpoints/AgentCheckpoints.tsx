import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Folder } from "lucide-react";
import { cn } from "@/lib/cn";

export interface AgentCheckpoint {
  /** Stable id. */
  id: string;
  /** What the agent finished at this checkpoint. */
  label: string;
  /** Mark of the tool the work happened in (16px glyph, e.g. a brand SVG). */
  icon?: ReactNode;
  /** Number of files changed since the previous checkpoint. */
  files?: number;
  /** Elapsed run time at this checkpoint, already formatted (e.g. "0:30"). */
  time: string;
  /** Total spend of the run up to this checkpoint, already formatted (e.g. "$0.08"). */
  cost?: string;
}

export interface AgentCheckpointsProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  /** Heading. */
  title?: string;
  /** Task the run belongs to, shown after the heading. */
  subtitle?: string;
  /** Checkpoints, oldest first. */
  checkpoints: AgentCheckpoint[];
  /** Reveal checkpoints one by one as if the run were live. When false all are shown. */
  autoPlay?: boolean;
  /** Checkpoints already visible when auto-play starts. */
  initialCount?: number;
  /** Time between two checkpoints during auto-play, in ms. */
  interval?: number;
  /** Start again from `initialCount` after the last checkpoint. */
  loop?: boolean;
  /** Called when a checkpoint is activated (e.g. to restore it). Rows become buttons when set. */
  onCheckpointSelect?: (checkpoint: AgentCheckpoint) => void;
  /** Disables row interaction. */
  disabled?: boolean;
}

const ROW_H = 30;
const EASE = [0.22, 1, 0.36, 1] as const;
const BLUE = "#0d8bf2";

function CheckpointsGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-3.5 shrink-0">
      <path d="M4 3.500v5.200a2 2 0 0 0 2 2h2.500" fill="none" stroke="#6f6f75" strokeWidth="1.400" strokeLinecap="round" />
      <circle cx="4" cy="3.200" r="2" fill="#9b9ba0" />
      <circle cx="10" cy="10.700" r="2" fill="#9b9ba0" />
    </svg>
  );
}

/** Label that sweeps from dim to bright once, the way freshly streamed text settles. */
function SweepText({ text, animate }: { text: string; animate: boolean }) {
  if (!animate) return <span className="truncate text-[#dedee0]">{text}</span>;
  return (
    <motion.span
      className="truncate bg-clip-text text-transparent"
      style={{
        backgroundImage: "linear-gradient(90deg, #dedee0 0%, #dedee0 45%, #77777c 55%, #77777c 100%)",
        backgroundSize: "300% 100%",
      }}
      initial={{ backgroundPositionX: "100%" }}
      animate={{ backgroundPositionX: "0%" }}
      transition={{ duration: 1.1, ease: "linear", delay: 0.1 }}
    >
      {text}
    </motion.span>
  );
}

/**
 * Timeline of the checkpoints an agent saved during a run. In auto-play the checkpoints arrive
 * one by one: the card grows, the rail extends and the header total updates.
 */
export function AgentCheckpoints({
  title = "Checkpoints",
  subtitle,
  checkpoints,
  autoPlay = false,
  initialCount = 1,
  interval = 1350,
  loop = false,
  onCheckpointSelect,
  disabled,
  className,
  ...props
}: AgentCheckpointsProps) {
  const reduced = useReducedMotion();
  const play = autoPlay && !reduced;
  const total = checkpoints.length;
  const start = Math.min(Math.max(initialCount, 0), total);
  const [count, setCount] = useState(play ? start : total);

  useEffect(() => {
    setCount(play ? start : total);
  }, [play, start, total]);

  useEffect(() => {
    if (!play) return;
    if (count < total) {
      const t = setTimeout(() => setCount((c) => c + 1), interval);
      return () => clearTimeout(t);
    }
    if (loop) {
      const t = setTimeout(() => setCount(start), interval * 3);
      return () => clearTimeout(t);
    }
  }, [play, count, total, interval, loop, start]);

  const visible = checkpoints.slice(0, count);
  const last = visible[visible.length - 1];
  const interactive = !!onCheckpointSelect;

  return (
    <div
      {...props}
      className={cn("w-[30rem] max-w-full rounded-xl border border-line bg-[#1c1c1e] pb-2.5 shadow-card", className)}
    >
      <div className="flex h-[2.375rem] items-end gap-2 pb-[0.4375rem] pl-[0.9375rem] pr-4">
        <span className="mb-[0.1875rem]">
          <CheckpointsGlyph />
        </span>
        <h3 className="ml-px text-[0.8125rem] font-medium text-fg">{title}</h3>
        {subtitle && <p className="min-w-0 flex-1 truncate text-[0.8125rem] text-muted">{subtitle}</p>}
        <p role="status" aria-live="polite" className="ml-auto shrink-0 text-xs tabular-nums text-muted">
          {count} {count === 1 ? "checkpoint" : "checkpoints"}
          {last?.cost ? ` · ${last.cost}` : ""}
        </p>
      </div>

      <div className="relative">
        {/* rail */}
        <div
          aria-hidden
          className="absolute rounded-full transition-[height] duration-500 ease-out-quint"
          style={{ left: 21.25, top: 15, width: 1.5, background: BLUE, height: Math.max(count - 1, 0) * ROW_H }}
        />
        <ol className="relative">
          <AnimatePresence initial={false}>
            {visible.map((c, i) => {
              const current = i === count - 1;
              const Row = interactive ? "button" : "div";
              return (
                <motion.li
                  key={c.id}
                  initial={play ? { height: 0, opacity: 0, filter: "blur(4px)" } : false}
                  animate={{ height: ROW_H, opacity: 1, filter: "blur(0px)" }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.45, ease: EASE }}
                  className="overflow-hidden"
                >
                  <Row
                    {...(interactive
                      ? { type: "button" as const, disabled, onClick: () => onCheckpointSelect?.(c) }
                      : {})}
                    aria-current={current ? "step" : undefined}
                    className={cn(
                      "group flex w-full items-center pr-3.5 text-left",
                      interactive &&
                        "transition-colors duration-150 hover:bg-white/[0.03] disabled:pointer-events-none disabled:opacity-50",
                    )}
                    style={{ height: ROW_H }}
                  >
                    <span className="flex shrink-0 justify-center" style={{ width: 44 }}>
                      <span
                        className="rounded-full transition-[width,height,background-color] duration-300 ease-out-quint"
                        style={{
                          width: current ? 8 : 6,
                          height: current ? 8 : 6,
                          background: current ? "#45a6f5" : BLUE,
                        }}
                      />
                    </span>
                    <span className="flex shrink-0 items-center justify-center rounded-[0.3125rem] border border-line bg-sunken [&_svg]:size-3"
                      style={{ marginLeft: -6, width: 19, height: 19 }}>
                      {c.icon}
                    </span>
                    <span className="flex min-w-0 flex-1" style={{ marginLeft: 6.5, fontSize: 13.25 }}>
                      <SweepText text={c.label} animate={play && i >= start} />
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5 text-subtle" style={{ width: 70, fontSize: 12.5 }}>
                      {c.files != null && (
                        <>
                          <Folder aria-hidden className="size-[0.6875rem] fill-current" strokeWidth={0} />
                          <span>
                            {c.files} {c.files === 1 ? "file" : "files"}
                          </span>
                        </>
                      )}
                    </span>
                    <span className="shrink-0 text-right tabular-nums text-muted" style={{ width: 28, fontSize: 13 }}>{c.time}</span>
                  </Row>
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ol>
      </div>
    </div>
  );
}
