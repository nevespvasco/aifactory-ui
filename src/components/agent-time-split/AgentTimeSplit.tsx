import { useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface TimeSplitSegment {
  /** Stable id. */
  id: string;
  /** Legend label. */
  label: string;
  /** Any CSS colour. */
  color: string;
  /** Time spent in this state, in minutes. */
  minutes: number;
}

export interface TimeSplitLive {
  /** Milliseconds between updates. */
  intervalMs: number;
  /** Minutes added to each segment (by id) on every update. */
  increments: Record<string, number>;
}

export interface AgentTimeSplitProps {
  /** Card heading. */
  title: string;
  /** Icon in the header tile. */
  icon?: ReactNode;
  /** Where the agent's time went, in display order. */
  segments: TimeSplitSegment[];
  /** Segment the agent is in right now; its last tick pulses. */
  activeSegmentId?: string;
  /** Number of ticks in the bar. */
  ticks?: number;
  /** Self-updating mode: keeps adding time on an interval, like a live run. */
  live?: TimeSplitLive;
  /** Label of the header button. */
  actionLabel?: string;
  /** Header button handler. Omit to hide the button. */
  onAction?: () => void;
  /** Plays the staggered tick intro on mount. */
  animate?: boolean;
  className?: string;
}

/** "2700" → "45h 00m". */
export function formatDuration(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

/** Splits `total` units across weights so the parts are integers that sum to `total` (largest remainder). */
function apportion(weights: number[], total: number) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (sum <= 0) return weights.map(() => 0);
  const exact = weights.map((w) => (w / sum) * total);
  const out = exact.map(Math.floor);
  let rest = total - out.reduce((a, b) => a + b, 0);
  const order = exact.map((e, i) => [e - Math.floor(e), i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; rest > 0 && k < order.length; k++, rest--) out[order[k]![1]]!++;
  return out;
}

/** Card showing how an agent's time splits across states, as a tick bar with totals. */
export function AgentTimeSplit({
  title,
  icon,
  segments,
  activeSegmentId,
  ticks = 60,
  live,
  actionLabel = "Open",
  onAction,
  animate = true,
  className,
}: AgentTimeSplitProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const [extra, setExtra] = useState<Record<string, number>>({});

  useEffect(() => {
    setExtra({});
    if (!live) return;
    const t = setInterval(() => {
      setExtra((prev) => {
        const next = { ...prev };
        for (const [k, v] of Object.entries(live.increments)) next[k] = (next[k] ?? 0) + v;
        return next;
      });
    }, live.intervalMs);
    return () => clearInterval(t);
  }, [live]);

  const rows = useMemo(
    () => segments.map((s) => ({ ...s, minutes: s.minutes + (extra[s.id] ?? 0) })),
    [segments, extra],
  );
  const total = rows.reduce((a, s) => a + s.minutes, 0);
  const weights = rows.map((s) => s.minutes);
  const tickCounts = apportion(weights, ticks);
  const percents = apportion(weights, 100);

  const tickList: { color: string; live: boolean }[] = [];
  rows.forEach((s, si) => {
    for (let k = 0; k < tickCounts[si]!; k++) {
      tickList.push({ color: s.color, live: s.id === activeSegmentId && k === tickCounts[si]! - 1 });
    }
  });

  const summary = rows.map((s, i) => `${s.label} ${formatDuration(s.minutes)} (${percents[i]}%)`).join(", ");

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("@container w-[31.125rem] max-w-full rounded-[0.875rem] border border-[#323234] bg-[#242426] p-px shadow-card", className)}
    >
      <header className="flex h-[3rem] items-center gap-[0.625rem] pl-3 pr-[0.625rem]">
        {icon && (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-line bg-[#1c1c1e] text-[#b884f0] [&_svg]:size-[0.9375rem] [&_svg]:stroke-[2]">
            {icon}
          </span>
        )}
        <h3 id={`${id}-title`} className="min-w-0 flex-1 truncate text-[0.875rem] font-medium text-fg">
          {title}
        </h3>
        {onAction && (
          <button
            type="button"
            onClick={onAction}
            className="group inline-flex h-7 shrink-0 items-center gap-2 rounded-md border border-line bg-[#1c1c1e] pl-[0.625rem] pr-2 text-[0.8125rem] font-medium text-fg transition-[background-color,transform] duration-150 ease-out-quint hover:bg-[#29292b] active:scale-[0.97]"
          >
            {actionLabel}
            <ArrowRight
              className="size-3 text-[#8c8c8e] transition-transform duration-150 ease-out-quint group-hover:translate-x-0.5 group-hover:text-fg"
              strokeWidth={1.75}
            />
          </button>
        )}
      </header>

      <div className="rounded-[0.75rem] border border-line bg-[#1c1c1e] px-[1.0625rem] pb-[1.4375rem] pt-[1.5rem]">
        <div className="flex items-center justify-between gap-4">
          <p className="text-[1.125rem] font-medium leading-6 text-fg" aria-live="off">
            {formatDuration(total)}
          </p>
          <ul className="flex items-center gap-[0.875rem]" aria-hidden>
            {rows.map((s) => (
              <li key={s.id} className="flex items-center gap-[0.4375rem] text-[0.75rem] text-[#8c8c8e]">
                <span className="size-[0.4375rem] rounded-[0.125rem]" style={{ background: s.color }} />
                {s.label}
              </li>
            ))}
          </ul>
        </div>

        <div role="img" aria-label={`Time split: ${summary}`} className="mt-3 flex h-5 gap-[0.15625rem]">
          {tickList.map((t, i) => (
            <motion.span
              key={i}
              className="relative h-full flex-1 origin-bottom overflow-hidden rounded-[1.5px]"
              style={{ background: t.color }}
              initial={animate && !reduced ? { opacity: 0, scaleY: 0.35 } : false}
              animate={{ opacity: 1, scaleY: 1 }}
              transition={{ duration: 0.3, delay: i * 0.011, ease: [0.22, 1, 0.36, 1] }}
            >
              {t.live && (
                <motion.span
                  className="absolute inset-0 bg-[#e4f1ff]"
                  initial={{ opacity: reduced ? 0.85 : 0 }}
                  animate={reduced ? { opacity: 0.85 } : { opacity: [0.15, 0.9, 0.15] }}
                  transition={reduced ? undefined : { duration: 1.1, ease: "easeInOut", repeat: Infinity, delay: 0.5 }}
                />
              )}
            </motion.span>
          ))}
        </div>

        <dl className="mt-[0.875rem] grid @max-[30rem]:grid-cols-2! @max-[30rem]:gap-y-3" style={{ gridTemplateColumns: `repeat(${rows.length}, 118px)` }}>
          {rows.map((s, i) => (
            <div key={s.id} className="relative pl-[0.625rem]">
              <span aria-hidden className="absolute inset-y-0 left-0 w-[1.5px] rounded-full" style={{ background: s.color }} />
              <dt className="sr-only">{s.label}</dt>
              <dd className="text-[0.8125rem] font-medium leading-[1rem] tabular-nums text-fg">{formatDuration(s.minutes)}</dd>
              <dd className="mt-px text-[0.6875rem] leading-[0.875rem] tabular-nums text-[#8c8c8e]">{percents[i]}%</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
