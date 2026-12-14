import { useEffect, useId, useState, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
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

function CheckpointsGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-4 shrink-0 text-white/50">
      <path d="M4 3.500v5.200a2 2 0 0 0 2 2h2.500" fill="none" stroke="currentColor" strokeWidth="1.400" strokeLinecap="round" />
      <circle cx="4" cy="3.200" r="2" fill="currentColor" />
      <circle cx="10" cy="10.700" r="2" fill="currentColor" />
    </svg>
  );
}

/** Label of the newest checkpoint: a bright band sweeps across it while it streams in. */
function SweepText({ text, animate }: { text: string; animate: boolean }) {
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    if (!animate) return;
    const t = setTimeout(() => setSettled(true), 720);
    return () => clearTimeout(t);
  }, [animate]);
  if (!animate) return <span className="truncate text-white/90">{text}</span>;
  return (
    <span
      className={cn(
        "animate-[ui-shine_0.8s_linear_infinite] truncate bg-linear-to-r from-white/90 from-45% to-white/45 to-55% bg-[length:300%_100%] bg-clip-text",
        settled ? "text-white/90" : "text-transparent",
      )}
    >
      {text}
    </span>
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
  interval = 1440,
  loop = false,
  onCheckpointSelect,
  disabled,
  className,
  ...props
}: AgentCheckpointsProps) {
  const glintId = useId();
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
    <div {...props} className={cn("ring-card w-[30rem] max-w-full rounded-xl bg-card pb-2.5", className)}>
      <div className="flex h-[2.375rem] items-start gap-2 pl-3.5 pr-3.5 pt-3.5">
        <CheckpointsGlyph />
        <h3 className="text-[0.8125rem] font-medium leading-4 text-white">{title}</h3>
        {subtitle && <p className="min-w-0 flex-1 truncate text-[0.8125rem] leading-4 text-white/50 light:text-black/60">{subtitle}</p>}
        <p role="status" aria-live="polite" className="ml-auto mr-[1.5px] shrink-0 text-xs tabular-nums leading-[0.9375rem] text-white/50 light:text-black/60">
          {count} {count === 1 ? "checkpoint" : "checkpoints"}
          {last?.cost ? ` · ${last.cost}` : ""}
        </p>
      </div>

      <div className="relative">
        <svg
          aria-hidden
          width={36}
          height={Math.max(count, 1) * ROW_H}
          className="absolute left-0 top-0 overflow-visible text-white/62"
        >
          <defs>
            <linearGradient id={glintId} x1="0" x2="1" y1="0" y2="0">
              <stop offset="0" stopColor="white" stopOpacity="0" />
              <stop offset="0.5" stopColor="white" stopOpacity="0.12" />
              <stop offset="1" stopColor="white" stopOpacity="0" />
            </linearGradient>
          </defs>
          {visible.map((c, i) => {
            const current = i === count - 1;
            return (
              <g key={c.id}>
                {i > 0 && (
                  <path
                    d={`M22 ${(i - 1) * ROW_H + 15}V${i * ROW_H + 15}`}
                    pathLength={1}
                    strokeDasharray={1}
                    fill="none"
                    stroke="#0190fe"
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    className={cn(play && "animate-[ui-draw_0.22s_cubic-bezier(0.32,0.72,0.24,1)_both]")}
                  />
                )}
                <g
                  className={cn(play && "animate-[ui-pop_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both]")}
                  style={{ transformBox: "fill-box", transformOrigin: "center" }}
                >
                  <circle
                    cx={22}
                    cy={i * ROW_H + 15}
                    r={3.5}
                    fill={current && play ? "#4fb0fe" : "#0190fe"}
                    className="transition-[fill] duration-200"
                  />
                  {play && current && (
                  <motion.rect
                    x={18}
                    y={i * ROW_H + 7}
                    width={8}
                    height={16}
                    fill={`url(#${glintId})`}
                    style={{ rotate: 20 }}
                    initial={{ x: -10 }}
                    animate={{ x: 10 }}
                    transition={{ duration: 0.7, delay: 0.12, ease: "easeInOut" }}
                  />
                )}
                </g>
              </g>
            );
          })}
        </svg>
        <ol
          className="relative transition-[height] duration-[220ms] ease-grow"
          style={{ height: Math.max(count, 1) * ROW_H }}
        >
          {visible.map((c, i) => {
            const current = i === count - 1;
            const Row = interactive ? "button" : "div";
            return (
              <li key={c.id} className={cn(play && "animate-[ui-in_0.18s_cubic-bezier(0.32,0.72,0.24,1)_both] [--in-y:4px]")}>
                <Row
                  {...(interactive
                    ? { type: "button" as const, disabled, onClick: () => onCheckpointSelect?.(c) }
                    : {})}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "group flex w-full items-center pr-3.5 text-left",
                    interactive &&
                      "transition-colors hover:bg-white/[0.03] disabled:pointer-events-none disabled:opacity-50",
                  )}
                  style={{ height: ROW_H }}
                >
                  <span
                    className="ring-card ml-[2.375rem] flex size-[1.125rem] shrink-0 items-center justify-center rounded-[0.3125rem] bg-card [&_svg]:size-[0.6875rem]"
                  >
                    {c.icon}
                  </span>
                  <span className="ml-[0.4375rem] flex min-w-0 flex-1 text-[0.8125rem] leading-4">
                    <SweepText text={c.label} animate={play && current} />
                  </span>
                  {c.files != null && (
                    <span className="mr-[1.3125rem] flex shrink-0 items-center gap-1 text-xs leading-[0.9375rem] text-white/[0.28]">
                      <Folder aria-hidden className="size-3 fill-white/45 text-white/50" strokeWidth={0} />
                      <span className="tabular-nums">
                        {c.files} {c.files === 1 ? "file" : "files"}
                      </span>
                    </span>
                  )}
                  <span className="shrink-0 text-right text-xs leading-[0.9375rem] tabular-nums text-white/50 light:text-black/60">{c.time}</span>
                </Row>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
