import { useEffect, useMemo, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface TokenBudgetModel {
  /** Key referenced by `TokenBudgetRun.model`. */
  id: string;
  /** Legend label. */
  label: string;
  /** Legend swatch colour. */
  color: string;
  /** Bar colour (defaults to `color` at reduced opacity). */
  barColor?: string;
}

export interface TokenBudgetRun {
  /** Stable id (used for the slide animation). */
  id: string;
  /** Model id. */
  model: string;
  /** Tokens used by the run. */
  tokens: number;
}

/** Every UI text of the card that is not a prop of its own (title, action label and model labels have props). Entries with values are functions. */
export interface TokenBudgetLabels {
  /** Unit after the average, e.g. "avg / run". */
  avgPerRun: string;
  /** Name of the limit marker. */
  limit: string;
  /** Status while no run is over the limit. */
  withinBudget: string;
  /** Status when runs are over the limit, e.g. "3 over budget". */
  overBudget: (count: number) => string;
  /** Accessible name of the chart. The numbers arrive formatted with `formatTokens`. */
  summary: (info: { runs: number; average: string; limit: string; over: number }) => string;
}

const defaultLabels: TokenBudgetLabels = {
  avgPerRun: "avg / run",
  limit: "Limit",
  withinBudget: "Within budget",
  overBudget: (count) => `${count} over budget`,
  summary: ({ runs, average, limit, over }) => `${runs} runs, average ${average} tokens, limit ${limit}, ${over} over budget`,
};

export interface TokenBudgetProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Card title. */
  title: ReactNode;
  /** Icon in the header tile. */
  icon?: ReactNode;
  /** Per-run token budget. */
  limit: number;
  /** Models for colours and the legend. */
  models: TokenBudgetModel[];
  /** Runs initially on the chart, oldest first. */
  runs: TokenBudgetRun[];
  /** Runs that arrive one at a time while `live` (cycled when exhausted). */
  incoming?: TokenBudgetRun[];
  /** Stream `incoming` runs into the chart. */
  live?: boolean;
  /** Ms between incoming runs. */
  interval?: number;
  /** Number of bars kept on screen. */
  maxBars?: number;
  /** Label of the header action. */
  actionLabel?: ReactNode;
  /** Header action handler; the action is hidden when omitted. */
  onAction?: () => void;
  /** Disables the header action. */
  disabled?: boolean;
  /** Formats token counts (`166k`). */
  formatTokens?: (n: number) => string;
  /** Override any UI text. */
  labels?: Partial<TokenBudgetLabels>;
  className?: string;
}

const defaultFormat = (n: number) => (n >= 1000 ? `${Math.round(n / 1000)}k` : String(Math.round(n)));

const STEP = 16.5;
const BAR_W = 5;
const PLOT_H = 45; // px between 0 and the limit line
const HEAD = 12; // px above the limit line for over-budget bars

/** Per-run token chart against a budget line; new runs slide in from the right while `live`. */
export function TokenBudget({
  title,
  icon,
  limit,
  models,
  runs,
  incoming,
  live = true,
  interval = 800,
  maxBars = 26,
  actionLabel = "Open",
  onAction,
  disabled,
  formatTokens = defaultFormat,
  labels: labelOverrides,
  className,
  ...rest
}: TokenBudgetProps) {
  const text = { ...defaultLabels, ...labelOverrides };
  const [extra, setExtra] = useState<TokenBudgetRun[]>([]);
  const tick = useRef(0);

  useEffect(() => {
    setExtra([]);
    tick.current = 0;
  }, [runs, incoming]);

  useEffect(() => {
    if (!live || !incoming?.length) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const t = window.setInterval(() => {
      const i = tick.current++;
      const src = incoming[i % incoming.length];
      setExtra((prev) => [...prev, { ...src, id: `${src.id}:${i}` }].slice(-(maxBars + 1)));
    }, interval);
    return () => window.clearInterval(t);
  }, [live, incoming, interval, maxBars]);

  const all = useMemo(() => [...runs, ...extra], [runs, extra]);
  // one extra bar on the left stays mounted so it can fade out while sliding
  const shown = all.slice(-(maxBars + 1));
  const visible = all.slice(-maxBars);
  const offset = shown.length - visible.length;
  const avg = visible.length ? visible.reduce((s, r) => s + r.tokens, 0) / visible.length : 0;
  const over = visible.filter((r) => r.tokens > limit).length;
  const byId = useMemo(() => new Map(models.map((m) => [m.id, m])), [models]);
  const plotW = (maxBars - 1) * STEP + BAR_W + 10;
  // the plot sits in a 456px content box at the reference width
  const fit = useFitScale<HTMLDivElement>(456);

  return (
    <section {...rest} className={cn("@container w-full max-w-[31.25rem] rounded-[0.875rem] border border-line bg-[#232325] p-0.5 shadow-card", className)}>
      <header className="flex h-[3rem] items-center gap-2.5 pl-3 pr-2">
        {icon != null && (
          <span aria-hidden className="flex size-7 items-center justify-center rounded-md border border-line bg-surface text-success [&_svg]:size-3.5 [&_svg]:stroke-2">
            {icon}
          </span>
        )}
        <h3 className="mr-auto truncate text-sm font-medium text-fg">{title}</h3>
        {onAction && (
          <button
            type="button"
            onClick={onAction}
            disabled={disabled}
            className="inline-flex h-7 items-center gap-1.5 rounded-md border border-line bg-surface pl-2.5 pr-2 text-[0.8125rem] font-medium text-fg transition-colors duration-150 hover:bg-hover active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45"
          >
            {actionLabel}
            <ArrowRight aria-hidden className="size-3.5 stroke-[1.5] text-muted" />
          </button>
        )}
      </header>

      <div className="rounded-xl border border-line bg-surface px-[1.125rem] pb-[0.875rem] pt-[0.8125rem]">
        <div className="flex h-6 items-center @max-[28rem]:h-auto @max-[28rem]:flex-wrap @max-[28rem]:justify-between @max-[28rem]:gap-x-3 @max-[28rem]:gap-y-1">
          <p className="flex items-baseline gap-1 whitespace-nowrap">
            <span className="text-[1.125rem] font-medium tabular-nums text-fg">{formatTokens(avg)}</span>
            <span className="text-xs text-muted">{text.avgPerRun}</span>
          </p>
          <span aria-hidden className="ml-4 h-px flex-1 bg-gradient-to-r from-transparent to-line-strong @max-[28rem]:hidden" />
          <span className="flex h-[1.375rem] items-center gap-1.5 rounded-sm border border-line bg-sunken px-2 text-[0.65625rem] font-medium uppercase tracking-[0.02em]">
            <span className="text-fg-soft">{text.limit}</span>
            <span className="text-faint">·</span>
            <span className="text-[#ec5fa8]">{formatTokens(limit)}</span>
          </span>
          <span aria-hidden className="mr-4 h-px flex-1 bg-gradient-to-l from-transparent to-line-strong @max-[28rem]:hidden" />
          <p className={cn("whitespace-nowrap text-[0.78125rem]", over ? "text-[#ec5fa8]" : "text-muted")} aria-live="polite">
            {over ? text.overBudget(over) : text.withinBudget}
          </p>
        </div>

        <div
          ref={fit.ref}
          className="relative mt-2"
          style={{ height: PLOT_H + HEAD + 8, ...fit.style }}
          role="img"
          aria-label={text.summary({ runs: visible.length, average: formatTokens(avg), limit: formatTokens(limit), over })}
        >
          <span className="absolute left-0 text-[0.65625rem] leading-none text-[#ec5fa8]" style={{ top: HEAD - 4 }}>
            {formatTokens(limit).toLowerCase()}
          </span>
          <span className="absolute left-0 text-[0.65625rem] leading-none text-faint" style={{ top: HEAD + PLOT_H - 4 }}>0</span>
          <div className="absolute overflow-hidden" style={{ left: 34, top: 0, width: plotW, height: HEAD + PLOT_H + 1 }}>
            <span className="absolute inset-x-0 h-px bg-[#ec5fa8]/70" style={{ top: HEAD }} />
            {shown.map((run, i) => {
              const slot = i - offset;
              const m = byId.get(run.model);
              const h = Math.max(2, Math.min((run.tokens / limit) * PLOT_H, PLOT_H + HEAD - 1));
              const isOver = run.tokens > limit;
              return (
                <span
                  key={run.id}
                  className="absolute bottom-0 origin-bottom animate-[tb-grow_0.5s_var(--ease-out-quint)_both] overflow-hidden rounded-t-full rounded-b-[1px] transition-[left,opacity] ease-out-quint"
                  style={{
                    left: 5 + slot * STEP,
                    width: BAR_W,
                    height: h,
                    opacity: slot < 0 ? 0 : slot === 0 && offset > 0 ? 0.45 : 1,
                    transitionDuration: `${Math.min(interval, 600)}ms`,
                    animationDelay: extra.length ? "0ms" : `${i * 14}ms`,
                    background: m?.barColor ?? m?.color ?? "var(--color-muted)",
                  }}
                >
                  {isOver && (
                    <span
                      className="absolute inset-x-0 top-0"
                      style={{
                        height: h - PLOT_H,
                        background: "repeating-linear-gradient(-30deg,#ec5fa8 0 3px,transparent 3px 4.5px),#1b1b1d",
                      }}
                    />
                  )}
                </span>
              );
            })}
          </div>
        </div>

        <ul className="ml-[2rem] mt-2.5 flex flex-wrap gap-x-4 gap-y-1">
          {models.map((m) => (
            <li key={m.id} className="flex items-center gap-1.5 text-xs leading-4 text-muted">
              <span aria-hidden className="size-2 rounded-[0.125rem]" style={{ background: m.color }} />
              {m.label}
            </li>
          ))}
        </ul>
      </div>
      <style>{"@keyframes tb-grow{from{transform:scaleY(0)}to{transform:none}}"}</style>
    </section>
  );
}
