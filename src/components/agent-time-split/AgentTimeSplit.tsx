import { useEffect, useId, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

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
  /** Segment whose legend entry is emphasised (the others dim). Controlled; `null` means none. */
  highlightedSegmentId?: string | null;
  /** Initial highlighted segment when uncontrolled. */
  defaultHighlightedSegmentId?: string | null;
  /** Called when hovering or focusing a segment starts or ends. */
  onHighlightedSegmentChange?: (id: string | null) => void;
  /** Accessible name of a segment's stat, `{label}`, `{time}` and `{percent}` are replaced. */
  statLabel?: string;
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

const KEYFRAMES = [
  "@keyframes ui-atsc-grow{from{opacity:0;transform:scaleY(0.2)}to{transform:scaleY(1)}}",
  "@keyframes ui-atsc-shine{from{opacity:0;transform:scaleY(0.2)}to{transform:scaleY(1)}}",
].join("");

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
  highlightedSegmentId,
  defaultHighlightedSegmentId = null,
  onHighlightedSegmentChange,
  statLabel = "{label}: {time}, {percent}%",
  className,
}: AgentTimeSplitProps) {
  const id = useId();
  const reduced = useReducedMotion();
  const play = animate && !reduced;
  const [extra, setExtra] = useState<Record<string, number>>({});
  const [highlighted, setHighlighted] = useControllableState<string | null>({
    value: highlightedSegmentId,
    defaultValue: defaultHighlightedSegmentId,
    onChange: onHighlightedSegmentChange,
  });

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

  const tickList: { id: string; color: string; live: boolean }[] = [];
  rows.forEach((s, si) => {
    for (let k = 0; k < tickCounts[si]!; k++) {
      tickList.push({ id: s.id, color: s.color, live: s.id === activeSegmentId && k === tickCounts[si]! - 1 });
    }
  });

  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn("@container w-[31.25rem] max-w-full rounded-xl bg-white/2 p-0.5 ring-inset-soft", className)}
    >
      <style href="ui-agent-time-split" precedence="default">
        {KEYFRAMES}
      </style>
      <header className="flex h-12 items-center gap-2.5 pr-2.5 pl-3">
        {icon && (
          <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-card text-[#b77cf5] ring-card [&_svg]:size-4 [&_svg]:stroke-2">
            {icon}
          </span>
        )}
        <h3 id={`${id}-title`} className="min-w-0 flex-1 truncate text-sm font-medium text-white">
          {title}
        </h3>
        {onAction && (
          <button
            type="button"
            onClick={onAction}
            className="group inline-flex h-7 shrink-0 items-center gap-1.5 rounded-sm bg-card pr-2 pl-2.5 text-[13px] font-medium text-white ring-card transition-colors duration-[160ms] ease-[ease] hover:bg-[#252528]"
          >
            {actionLabel}
            <ArrowRight
              className="size-3.5 text-subtle transition-transform duration-200 ease-[cubic-bezier(0.32,0.72,0.24,1)] group-hover:[transform:translateX(2px)]"
              strokeWidth={1.75}
            />
          </button>
        )}
      </header>

      <div className="rounded-[10px] bg-card px-[18px] pt-6 pb-6 ring-card">
        <div className="flex items-center justify-between gap-4">
          <p className="text-lg/6 font-medium tracking-[-0.2px] text-white tabular-nums" aria-live="off">
            {formatDuration(total)}
          </p>
          <div className="flex items-center gap-3.5" aria-hidden>
            {rows.map((s) => (
              <span
                key={s.id}
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs text-subtle [transition:color_0.16s_ease,opacity_0.2s_ease]",
                  highlighted === s.id && "text-white/90",
                  highlighted != null && highlighted !== s.id && "opacity-40",
                )}
              >
                <i className="size-2 rounded-[2px]" style={{ background: s.color }} />
                {s.label}
              </span>
            ))}
          </div>
        </div>

        <div aria-hidden className="mt-3 flex h-5 gap-[2.2px]">
          {tickList.map((t, i) => (
            <span
              key={i}
              className={cn(
                "h-full flex-1 origin-bottom rounded-[1.5px]",
                play && (t.live ? "animate-[ui-atsc-shine_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]" : "animate-[ui-atsc-grow_0.42s_cubic-bezier(0.32,0.72,0.24,1)_both]"),
              )}
              style={{
                background: t.color,
                animationDelay: play ? `${i * 0.009}s` : undefined,
                opacity: highlighted != null && highlighted !== t.id ? 0.22 : undefined,
              }}
            />
          ))}
        </div>

        <div
          className="mt-3 grid gap-x-3 @max-[30rem]:grid-cols-2! @max-[30rem]:gap-y-3"
          style={{ gridTemplateColumns: `repeat(${rows.length}, 106px)` }}
        >
          {rows.map((s, i) => (
            <div
              key={s.id}
              tabIndex={0}
              aria-label={statLabel
                .replace("{label}", s.label)
                .replace("{time}", formatDuration(s.minutes))
                .replace("{percent}", String(percents[i]))}
              onMouseEnter={() => setHighlighted(s.id)}
              onMouseLeave={() => setHighlighted(null)}
              onFocus={() => setHighlighted(s.id)}
              onBlur={() => setHighlighted(null)}
              className={cn(
                "px-2.5 pt-0.5 outline-none transition-opacity duration-200 ease-[ease]",
                highlighted != null && highlighted !== s.id && "opacity-40",
              )}
            >
              <p className="text-[13px]/4 font-medium text-fg tabular-nums">{formatDuration(s.minutes)}</p>
              <p className="mt-0.5 text-[11px]/3.5 text-subtle tabular-nums">{percents[i]}%</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
