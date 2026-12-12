import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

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
  /** Accessible name of the dot matrix. The total arrives formatted. */
  summary: (info: { total: string; days: number; tools: string[] }) => string;
}

const defaultLabels: ToolActivityLabels = {
  caption: (days, tools) => `${days} days · ${tools} tools`,
  summary: ({ total, days, tools }) => `${total} calls over ${days} days across ${tools.join(", ")}`,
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
const OFF = "#2f2f32";
// api-audit-ignore format the default locale is a single named constant, kept so counts render as before
const DEFAULT_LOCALE = "en-US";

/** Tool-call dot matrix (tools × days). While `live`, today's column lights up as calls arrive and the counters tick. */
export function ToolActivity({
  title,
  icon,
  tools,
  days,
  previousCalls = 0,
  live = true,
  interval = 190,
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
  const [pulse, setPulse] = useState<{ row: number; n: number } | null>(null);
  const n = useRef(0);

  useEffect(() => {
    setAdded([]);
    n.current = 0;
  }, [tools, days]);

  useEffect(() => {
    if (!live) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => {
      const i = n.current++;
      // deterministic pseudo-random row so the demo is repeatable
      const row = Math.floor((((i * 2654435761) >>> 0) / 4294967296) * tools.length);
      setAdded((prev) => Array.from({ length: tools.length }, (_, r) => (prev[r] ?? 0) + (r === row ? 1 : 0)));
      setPulse({ row, n: i });
    }, interval);
    return () => window.clearInterval(t);
  }, [live, interval, tools.length]);

  const max = useMemo(() => tools.map((_, r) => Math.max(1, ...days.map((d) => d.counts[r] ?? 0))), [tools, days]);
  const todayCounts = tools.map((_, r) => (days[last]?.counts[r] ?? 0) + (added[r] ?? 0));
  const today = todayCounts.reduce((a, b) => a + b, 0);
  const total = previousCalls + today;
  const w = (days.length - 1) * COL + 7;
  const h = (tools.length - 1) * ROW + 7;

  return (
    <section {...rest} className={cn("@container w-full max-w-[31.25rem] rounded-[0.875rem] border border-line bg-[#232325] p-0.5 shadow-card", className)}>
      <header className="flex h-[3rem] items-center gap-2.5 pl-3 pr-2.5">
        {icon != null && (
          <span aria-hidden className="flex size-7 items-center justify-center rounded-md border border-line bg-surface text-[#f0995a] [&_svg]:size-3.5">
            {icon}
          </span>
        )}
        <h3 className="mr-auto truncate text-sm font-medium text-fg">{title}</h3>
        {onAction && (
          <button
            type="button"
            onClick={onAction}
            disabled={disabled}
            className="inline-flex h-7 items-center gap-2 rounded-md border border-line bg-surface pl-2.5 pr-2 text-[0.8125rem] font-medium text-fg transition-colors duration-150 hover:bg-hover active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
          >
            {actionLabel}
            <ArrowRight aria-hidden className="size-3.5 stroke-[1.5] text-muted" />
          </button>
        )}
      </header>

      <div className="flex h-[9.375rem] rounded-xl border border-line bg-surface @max-[30rem]:h-auto @max-[30rem]:flex-col">
        <div className="flex w-[12.375rem] shrink-0 flex-col justify-center border-r border-line pl-[1.0625rem] @max-[30rem]:w-full @max-[30rem]:border-b @max-[30rem]:border-r-0 @max-[30rem]:py-4">
          <span className="flex h-[1.375rem] w-fit items-center gap-1.5 rounded-sm border border-line bg-sunken px-2 text-[0.65625rem] font-medium uppercase tracking-[0.06em]">
            <span className="text-fg-soft">{todayLabel}</span>
            <span className="text-faint">·</span>
            <span className="tabular-nums text-[#ec5fa8]">{today}</span>
          </span>
          <p className="mt-[0.8125rem] flex items-baseline gap-1.5 text-[1.125rem] leading-6" aria-live="off">
            <span className="font-medium tabular-nums text-fg">{count(total)}</span>
            <span className="text-muted">{unit}</span>
          </p>
          <p className="mt-0.5 text-xs leading-5 text-subtle">
            {caption ?? text.caption(days.length, tools.length)}
          </p>
        </div>

        <div className="relative flex-1 @max-[30rem]:h-[9.375rem] @max-[30rem]:flex-none">
          <div
            role="img"
            aria-label={text.summary({ total: count(total), days: days.length, tools: tools.map((t) => t.label) })}
            className="absolute"
            style={{ left: 19, top: 26, width: w, height: h }}
          >
            {days.map((day, c) =>
              tools.map((tool, r) => {
                const count = c === last ? todayCounts[r] : (day.counts[r] ?? 0);
                const level = count <= 0 ? 0 : 0.35 + 0.65 * Math.min(1, count / max[r]);
                const pulsing = c === last && pulse?.row === r;
                return (
                  <span
                    key={`${c}-${r}`}
                    className="absolute size-[0.4375rem] animate-[fade-in_0.4s_var(--ease-out-quint)_both] rounded-full"
                    style={{ left: c * COL, top: r * ROW, background: OFF, animationDelay: `${c * 35}ms`, opacity: c === 0 ? 0.55 : 1 }}
                  >
                    <span
                      key={pulsing ? pulse.n : "idle"}
                      className={cn("absolute inset-0 rounded-full transition-opacity duration-300", pulsing && "animate-[ta-pulse_0.5s_var(--ease-out-quint)]")}
                      style={{ background: tool.color, opacity: level }}
                    />
                  </span>
                );
              }),
            )}
          </div>
          {days.map((day, c) =>
            day.tick ? (
              <span
                key={day.label}
                className="absolute w-8 -translate-x-1/2 text-center text-[0.65625rem] leading-none tabular-nums text-subtle"
                style={{ left: 19 + c * COL + 3.5, top: 116 }}
              >
                {day.label}
              </span>
            ) : null,
          )}
        </div>
      </div>
      <style>{"@keyframes ta-pulse{0%{transform:scale(1)}35%{transform:scale(1.7);opacity:1}100%{transform:scale(1)}}"}</style>
    </section>
  );
}
