import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface ToolActivityTool {
  /** Unique id. */
  id: string;
  /** Name, used for accessible labels. */
  label: string;
  /** Dot colour. */
  color: string;
}

export interface ToolActivityDay {
  /** Day label (shown under the column when `tick` is true). */
  label: string;
  /** Show the label on the axis. */
  tick?: boolean;
  /** Calls per tool, in `tools` order. */
  counts: number[];
}

/** Every UI text of the card that is not a prop of its own (title, today label, unit and action label have props). Entries with values are functions. */
export interface ToolActivityLabels {
  /** Muted line under the total when no `caption` is given, e.g. "14 days · 5 tools". */
  caption: (days: number, tools: number) => string;
  /** Accessible name of the dot matrix. The total arrives formatted; `title` is the card title when it is plain text. */
  summary: (info: { total: string; days: number; tools: string[]; title: string }) => string;
}

const defaultLabels: ToolActivityLabels = {
  caption: (days, tools) => `${days} days · ${tools} tools`,
  summary: ({ total, days, title }) => `${title ? `${title}: ` : ""}${total} calls over ${days} days – arrow keys show each day and its calls`,
};

export interface ToolActivityProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card title. */
  title: ReactNode;
  /** Icon in the header tile. */
  icon?: ReactNode;
  /** Tools, one row each. */
  tools: ToolActivityTool[];
  /** Days oldest first; the last one is "today". */
  days: ToolActivityDay[];
  /** Calls made before the charted window's last day (added to today's count for the headline). */
  previousCalls?: number;
  /** Simulate incoming calls on today's column. */
  live?: boolean;
  /** Ms between simulated calls. */
  interval?: number;
  /** Calls added to today's column at each simulated call. Defaults to 1. */
  callsPerTick?: number;
  /** Tool indexes that receive the simulated calls, one per tick, in a loop. Defaults to a repeatable pseudo-random pattern. */
  liveRows?: number[];
  /** Colour of today's count. */
  accent?: string;
  /** Index of the day shown by the arrow keys (controlled). */
  activeDay?: number | null;
  /** Initial day shown by the arrow keys. */
  defaultActiveDay?: number | null;
  /** Called when the arrow keys move to another day. */
  onActiveDayChange?: (index: number | null) => void;
  /** Label of the today pill. */
  todayLabel?: ReactNode;
  /** Noun after the total. */
  unit?: ReactNode;
  /** Muted line under the total; defaults to "N days · N tools". */
  caption?: ReactNode;
  /** Label of the header action. */
  actionLabel?: ReactNode;
  /** Header action handler; the action is hidden when omitted. */
  onAction?: () => void;
  /** Disables the header action. */
  disabled?: boolean;
  /** BCP 47 locale of the call counts (defaults to English). */
  locale?: string;
  /** Formats the total number of calls. Defaults to `Intl.NumberFormat` with `locale`. */
  formatCount?: (value: number) => string;
  /** Override any UI text. */
  labels?: Partial<ToolActivityLabels>;
  className?: string;
}

const COL = 19.25;
const ROW = 16.5;
// api-audit-ignore format the default locale is a single named constant, kept so counts render as before
const DEFAULT_LOCALE = "en-US";
const KEYFRAMES =
  "@keyframes ui-aact-in{from{opacity:0;transform:scale(0.3)}to{opacity:1;transform:scale(1)}}" +
  "@keyframes ui-aact-pop{0%{opacity:0;transform:scale(0.3)}45%{opacity:1;transform:scale(1.7)}100%{opacity:1;transform:scale(1)}}";

/** Tool-call dot matrix (tools × days). While `live`, today's column lights up as calls arrive and the counters tick. */
export function ToolActivity({
  title,
  icon,
  tools,
  days,
  previousCalls = 0,
  live = true,
  interval = 190,
  callsPerTick = 1,
  liveRows,
  accent = "#f45cae",
  activeDay: activeDayProp,
  defaultActiveDay = null,
  onActiveDayChange,
  todayLabel = "Today",
  unit = "calls",
  caption,
  actionLabel = "Open",
  onAction,
  disabled,
  locale = DEFAULT_LOCALE,
  formatCount,
  labels: labelOverrides,
  className,
  ...rest
}: ToolActivityProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const nf = useMemo(() => new Intl.NumberFormat(locale), [locale]);
  const count = formatCount ?? ((v: number) => nf.format(v));
  const last = days.length - 1;
  // simulated calls per tool on today's column (missing entries count as 0)
  const [added, setAdded] = useState<number[]>([]);
  const n = useRef(0);
  const [activeDay, setActiveDay] = useControllableState<number | null>({ value: activeDayProp, defaultValue: defaultActiveDay, onChange: onActiveDayChange });
  const rowsKey = liveRows?.join(",");

  useEffect(() => {
    setAdded([]);
    n.current = 0;
  }, [tools, days]);

  useEffect(() => {
    if (!live) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => {
      const i = n.current++;
      const row = liveRows?.length
        ? liveRows[i % liveRows.length]
        : Math.floor((((i * 2654435761) >>> 0) / 4294967296) * tools.length);
      setAdded((prev) => Array.from({ length: tools.length }, (_, r) => (prev[r] ?? 0) + (r === row ? callsPerTick : 0)));
    }, interval);
    return () => window.clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, interval, tools.length, callsPerTick, rowsKey]);

  const max = useMemo(() => tools.map((_, r) => Math.max(1, ...days.map((d) => d.counts[r] ?? 0))), [tools, days]);
  const todayCounts = tools.map((_, r) => (days[last]?.counts[r] ?? 0) + (added[r] ?? 0));
  const today = todayCounts.reduce((a, b) => a + b, 0);
  const total = previousCalls + today;

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    setActiveDay((cur) => Math.min(last, Math.max(0, (cur ?? (step > 0 ? -1 : last + 1)) + step)));
  }

  return (
    <section {...rest} className={cn("@container w-full max-w-[31.25rem] rounded-xl bg-white/2 p-0.5 ring-inset-soft", className)}>
      <style href="ui-tool-activity" precedence="default">{KEYFRAMES}</style>
      <header className="flex h-12 items-center gap-2.5 pl-3 pr-2.5">
        {icon != null && (
          <span aria-hidden className="flex size-7 items-center justify-center rounded-[8px] bg-card text-[#f5a15c] ring-card [&_svg]:size-4">
            {icon}
          </span>
        )}
        <h3 className="mr-auto truncate text-sm font-medium leading-5 text-white">{title}</h3>
        {onAction && (
          <button
            type="button"
            onClick={onAction}
            disabled={disabled}
            className="group/open inline-flex h-7 items-center gap-1.5 rounded-[6px] bg-card pl-2.5 pr-2 text-[13px] font-medium text-white ring-card transition-colors duration-[160ms] hover:bg-[#252528] disabled:pointer-events-none disabled:opacity-45"
          >
            {actionLabel}
            <ArrowRight aria-hidden className="size-3.5 stroke-[1.5] text-subtle transition-[transform] duration-200 ease-grow group-hover/open:[transform:translateX(2px)]" />
          </button>
        )}
      </header>

      <div className="flex h-[150px] rounded-[10px] bg-card ring-card @max-[30rem]:h-auto @max-[30rem]:flex-col">
        <div className="flex w-[198.5px] shrink-0 flex-col justify-center pl-[18px] shadow-[inset_-0.5px_0_0_0_var(--color-line)] @max-[30rem]:w-full @max-[30rem]:py-4 @max-[30rem]:shadow-[inset_0_-0.5px_0_0_var(--color-line)]">
          <span className="flex h-[22px] w-fit items-center gap-1 rounded-[6px] bg-card px-2 text-[10px] font-medium uppercase tracking-[0.5px] text-white/90 ring-card">
            {todayLabel}
            <span className="text-white/28">·</span>
            <b className="font-medium tabular-nums" style={{ color: accent }}>{today}</b>
          </span>
          <p className="mt-3 flex items-baseline gap-1 text-[18px] leading-6 tracking-[-0.2px] tabular-nums" aria-live="off">
            <span className="font-medium text-white">{count(total)}</span>
            <span className="text-subtle">{unit}</span>
          </p>
          <p className="mt-0.5 text-xs leading-4 text-subtle">
            {caption ?? text.caption(days.length, tools.length)}
          </p>
        </div>

        <div
          role="group"
          tabIndex={0}
          onKeyDown={onKeyDown}
          onBlur={() => setActiveDay(null)}
          aria-label={text.summary({ total: count(total), days: days.length, tools: tools.map((t) => t.label), title: typeof title === "string" ? title : "" })}
          className="relative flex-1 outline-none focus-visible:ring-1 focus-visible:ring-inset focus-visible:ring-white/20 @max-[30rem]:h-[150px] @max-[30rem]:flex-none"
        >
          {days.map((day, c) =>
            tools.map((tool, r) => {
              const calls = c === last ? todayCounts[r] : (day.counts[r] ?? 0);
              const lit = calls > 0;
              const level = lit ? 0.35 + 0.65 * Math.min(1, calls / max[r]) : 0;
              return (
                <span
                  key={`${c}-${r}-${lit ? 1 : 0}`}
                  className={cn(
                    "absolute size-[7px] rounded-[50%]",
                    lit ? "animate-[ui-aact-pop_0.36s_var(--ease-grow)_both]" : "animate-[ui-aact-in_0.36s_var(--ease-grow)_both] bg-white/10",
                  )}
                  style={{
                    left: 20 + c * COL,
                    top: 26.5 + r * ROW,
                    animationDelay: `${(c + r) * 14}ms`,
                    background: lit ? `color-mix(in srgb, ${tool.color} ${Math.round(level * 1000) / 10}%, transparent)` : undefined,
                  }}
                />
              );
            }),
          )}
          {days.map((day, c) =>
            day.tick || c === activeDay ? (
              <span
                key={day.label}
                className={cn("absolute -translate-x-1/2 text-center text-[10px] leading-3 tabular-nums", c === activeDay ? "text-white/90" : "text-white/28")}
                style={{ left: 20 + c * COL + 3.5, top: 115 }}
              >
                {day.label}
              </span>
            ) : null,
          )}
        </div>
      </div>
    </section>
  );
}
