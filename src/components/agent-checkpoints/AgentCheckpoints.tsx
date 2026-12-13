import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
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
const BLUE = "#0d8bf2";
const RING = { boxShadow: "0 0 0 0.5px rgba(255,255,255,0.1), 0 1px 2px rgba(0,0,0,0.4)" };

function CheckpointsGlyph() {
  return (
    <svg aria-hidden viewBox="0 0 14 14" className="size-4 shrink-0">
      <path d="M4 3.500v5.200a2 2 0 0 0 2 2h2.500" fill="none" stroke="#6f6f75" strokeWidth="1.400" strokeLinecap="round" />
      <circle cx="4" cy="3.200" r="2" fill="#9b9ba0" />
      <circle cx="10" cy="10.700" r="2" fill="#9b9ba0" />
    </svg>
  );
}

/** Label of the newest checkpoint: a bright band sweeps across it while it streams in. */
function SweepText({ text, animate }: { text: string; animate: boolean }) {
  if (!animate) return <span className="truncate text-[#e8e8e9]">{text}</span>;
  return (
    <span
      className="animate-[ui-shine_0.8s_linear_0.7s_infinite] truncate bg-clip-text text-[#e8e8e9] [-webkit-text-fill-color:transparent]"
      style={{
        backgroundImage: "linear-gradient(90deg, #e8e8e9 0%, #e8e8e9 45%, #77777c 55%, #77777c 100%)",
        backgroundSize: "300% 100%",
      }}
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
  interval = 1460,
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
      className={cn("w-[30rem] max-w-full rounded-xl bg-[#1c1c1f] pb-2.5", className)}
      style={{ ...RING, ...props.style }}
    >
      <div className="flex h-[2.375rem] items-end gap-2 pb-[0.4375rem] pl-[0.9375rem] pr-4">
        <span className="mb-[0.0625rem]">
          <CheckpointsGlyph />
        </span>
        <h3 className="ml-px text-[0.8125rem] font-medium text-white">{title}</h3>
        {subtitle && <p className="min-w-0 flex-1 truncate text-[0.8125rem] text-[#828284]">{subtitle}</p>}
        <p role="status" aria-live="polite" className="ml-auto shrink-0 text-xs tabular-nums text-[#828284]">
          {count} {count === 1 ? "checkpoint" : "checkpoints"}
          {last?.cost ? ` · ${last.cost}` : ""}
        </p>
      </div>

      <div className="relative">
        <svg aria-hidden width={36} height={Math.max(count, 1) * ROW_H} className="absolute left-0 top-0 overflow-visible">
          <rect
            x={21.25}
            y={15}
            width={1.5}
            rx={0.75}
            fill={BLUE}
            height={Math.max(count - 1, 0) * ROW_H}
            className="transition-[height] duration-500 ease-out-quint"
          />
          {visible.map((c, i) => {
            const current = i === count - 1;
            return (
              <g
                key={c.id}
                className={cn(play && "animate-[ui-pop_0.18s_var(--ease-grow)_both]")}
                style={{ transformBox: "fill-box", transformOrigin: "center" }}
              >
                <circle
                  cx={22}
                  cy={i * ROW_H + 15}
                  r={3}
                  fill={current ? "#45a6f5" : BLUE}
                  className="transition-[fill]"
                />
              </g>
            );
          })}
        </svg>
        <ol className="relative">
          {visible.map((c, i) => {
            const current = i === count - 1;
            const Row = interactive ? "button" : "div";
            return (
              <li key={c.id}>
                <Row
                  {...(interactive
                    ? { type: "button" as const, disabled, onClick: () => onCheckpointSelect?.(c) }
                    : {})}
                  aria-current={current ? "step" : undefined}
                  className={cn(
                    "group flex w-full items-center pr-3.5 text-left",
                    play && "animate-[ui-in_0.18s_var(--ease-grow)_both] [--in-y:4px]",
                    interactive &&
                      "transition-colors hover:bg-white/[0.03] disabled:pointer-events-none disabled:opacity-50",
                  )}
                  style={{ height: ROW_H }}
                >
                  <span className="shrink-0" style={{ width: 44 }} />
                  <span
                    className="flex shrink-0 items-center justify-center rounded-[0.3125rem] bg-[#1c1c1f] [&_svg]:size-3"
                    style={{ ...RING, marginLeft: -6, width: 18, height: 18 }}
                  >
                    {c.icon}
                  </span>
                  <span className="flex min-w-0 flex-1 text-[0.8125rem]" style={{ marginLeft: 7 }}>
                    <SweepText text={c.label} animate={play && current} />
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 text-xs text-[#5c5c5e]" style={{ width: 70 }}>
                    {c.files != null && (
                      <>
                        <Folder aria-hidden className="size-[0.6875rem] fill-current" strokeWidth={0} />
                        <span>
                          {c.files} {c.files === 1 ? "file" : "files"}
                        </span>
                      </>
                    )}
                  </span>
                  <span className="shrink-0 text-right text-xs tabular-nums text-[#828284]" style={{ width: 28 }}>{c.time}</span>
                </Row>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
