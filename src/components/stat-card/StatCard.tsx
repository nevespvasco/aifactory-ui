import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface StatDelta {
  /** Text inside the badge, e.g. `16.5%`. */
  label: string;
  /** Arrow direction. */
  direction: "up" | "down";
  /** Whether the change is good (green) or bad (red). Defaults to good. */
  tone?: "good" | "bad" | "neutral";
}

/** UI text of a stat card, so it can be translated. */
export interface StatCardLabels {
  /** Screen-reader text of an upward delta. */
  up: string;
  /** Screen-reader text of a downward delta. */
  down: string;
}

const defaultCardLabels: StatCardLabels = { up: "Up", down: "Down" };

export interface StatCardProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Metric name. */
  label: ReactNode;
  /** Final numeric value; counts up to it on mount and when it changes. */
  value: number;
  /** Turns the (animated) number into display text, e.g. `(n) => "$" + n.toFixed(1) + "k"`. */
  format?: (value: number) => string;
  /** Change badge under the value. */
  delta?: StatDelta;
  /** Quiet text after the badge, e.g. `vs last week`. */
  deltaCaption?: ReactNode;
  /** Series for the small chart. */
  data?: number[];
  /** Chart type. */
  chart?: "line" | "bars";
  /** Chart colour. */
  color?: string;
  /** Count-up and chart reveal on mount / value change. */
  animate?: boolean;
  /** Override any UI text. */
  labels?: Partial<StatCardLabels>;
}

const W = 282;
const H = 36;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 4);

function useCountUp(target: number, enabled: boolean, duration = 800) {
  const [shown, setShown] = useState(enabled ? target * 0.9 : target);
  const from = useRef(enabled ? target * 0.9 : target);
  useEffect(() => {
    if (!enabled) {
      setShown(target);
      from.current = target;
      return;
    }
    const start = performance.now();
    const origin = from.current;
    let raf = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const v = origin + (target - origin) * easeOut(t);
      from.current = v;
      setShown(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, enabled, duration]);
  return shown;
}

/** KPI tile: label, large value, change badge and a sparkline or bar strip. */
export function StatCard({
  label,
  value,
  format = (n) => String(Math.round(n)),
  delta,
  deltaCaption,
  data,
  chart = "line",
  color = "#0b8fff",
  animate = true,
  labels,
  className,
  ...rest
}: StatCardProps) {
  const t = { ...defaultCardLabels, ...labels };
  const reduce = useReducedMotion();
  const play = animate && !reduce;
  const shown = useCountUp(value, play);
  const gid = useId();
  const [revealed, setRevealed] = useState(!play);
  useEffect(() => {
    if (!play) return;
    const raf = requestAnimationFrame(() => setRevealed(true));
    return () => cancelAnimationFrame(raf);
  }, [play]);

  const tone = delta?.tone ?? "good";

  return (
    <article {...rest} className={cn("flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 shadow-card", className)}>
      <h3 className="text-[0.8125rem] leading-4 text-muted">{label}</h3>
      <p className="mt-1.5 text-2xl font-medium leading-7 tracking-[-0.01em] text-fg tabular-nums">
        <span className="sr-only">{format(value)}</span>
        <span aria-hidden>{format(shown)}</span>
      </p>
      {delta ? (
        <p className="mt-1.5 flex items-center gap-1.5 text-xs leading-5 text-subtle">
          <span
            className={cn(
              "inline-flex h-5 items-center gap-1 rounded-[0.3125rem] px-1.5 font-medium tabular-nums tracking-wide",
              tone === "good" && "bg-success-bg text-success",
              tone === "bad" && "bg-danger-bg text-[#f08377]",
              tone === "neutral" && "bg-raised text-muted",
            )}
          >
            <svg aria-hidden viewBox="0 0 6 5" className={cn("h-[0.3125rem] w-1.5", delta.direction === "down" && "rotate-180")}>
              <path d="M3 0 6 5H0Z" fill="currentColor" />
            </svg>
            <span className="sr-only">{delta.direction === "up" ? t.up : t.down}</span>
            {delta.label}
          </span>
          {deltaCaption}
        </p>
      ) : null}
      {data && data.length > 1 ? (
        <svg
          aria-hidden
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          className="mt-3.5 h-9 w-full overflow-visible"
        >
          {chart === "line" ? (
            <LineChart data={data} color={color} gid={gid} revealed={revealed} />
          ) : (
            <BarChart data={data} color={color} revealed={revealed} />
          )}
        </svg>
      ) : null}
    </article>
  );
}

function LineChart({ data, color, gid, revealed }: { data: number[]; color: string; gid: string; revealed: boolean }) {
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((d, i) => [(i / (data.length - 1)) * W, 2 + (1 - (d - min) / span) * (H - 6)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  return (
    <>
      <defs>
        <linearGradient id={`${gid}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
        <clipPath id={`${gid}-clip`}>
          <rect
            x="0"
            y="-4"
            height={H + 8}
            width={revealed ? W + 2 : W * 0.9}
            style={{ transition: "width 800ms cubic-bezier(0.22,1,0.36,1)" }}
          />
        </clipPath>
      </defs>
      <g clipPath={`url(#${gid}-clip)`}>
        <path d={`${line}L${W} ${H}L0 ${H}Z`} fill={`url(#${gid}-fill)`} />
        <path d={line} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </g>
    </>
  );
}

function BarChart({ data, color, revealed }: { data: number[]; color: string; revealed: boolean }) {
  const max = Math.max(...data) || 1;
  const slot = W / data.length;
  const bw = 18;
  return (
    <>
      {data.map((d, i) => {
        const h = Math.max(2, (d / max) * (H - 4));
        return (
          <rect
            key={i}
            x={slot * i + (slot - bw) / 2}
            y={H - h}
            width={bw}
            height={h}
            rx="3"
            fill={color}
            style={{
              transformBox: "fill-box",
              transformOrigin: "bottom",
              transform: revealed ? "scaleY(1)" : "scaleY(0.85)",
              transition: `transform 700ms cubic-bezier(0.22,1,0.36,1) ${i * 30}ms`,
            }}
          />
        );
      })}
    </>
  );
}

export interface StatGridRange {
  /** Value reported by `onRangeChange`. */
  value: string;
  /** Short label, e.g. `7D`. */
  label: string;
}

/** UI text of a stat grid, so it can be translated. The card entries apply to every card (a card's own `labels` win). */
export interface StatGridLabels extends StatCardLabels {
  /** Accessible name of the range switch. */
  range: string;
}

const defaultGridLabels: StatGridLabels = { ...defaultCardLabels, range: "Range" };

export interface StatGridProps extends Omit<HTMLAttributes<HTMLElement>, "title" | "children"> {
  /** Heading above the grid. */
  title: ReactNode;
  /** Range options shown top-right. */
  ranges?: StatGridRange[];
  /** Selected range (controlled). */
  range?: string;
  /** Initially selected range when uncontrolled. */
  defaultRange?: string;
  /** Called when a range is picked. */
  onRangeChange?: (value: string) => void;
  /** Override any UI text. */
  labels?: Partial<StatGridLabels>;
  /** One card per entry, laid out two per row. */
  stats: (StatCardProps & { id: string })[];
}

/** Titled 2-column grid of `StatCard`s with a range switch. */
export function StatGrid({ title, ranges, range: rangeProp, defaultRange, onRangeChange, labels, stats, className, ...rest }: StatGridProps) {
  const { range: rangeLabel, ...cardLabels } = { ...defaultGridLabels, ...labels };
  const [range, setRange] = useControllableState<string | undefined>({
    value: rangeProp,
    defaultValue: defaultRange,
    onChange: (v) => v !== undefined && onRangeChange?.(v),
  });
  return (
    <section {...rest} className={cn("w-[40rem] max-w-full", className)}>
      <header className="mb-3 flex h-6 items-center justify-between">
        <h2 className="text-[0.8125rem] font-medium text-fg">{title}</h2>
        {ranges?.length ? (
          <div role="radiogroup" aria-label={rangeLabel} className="flex items-center gap-0.5">
            {ranges.map((r) => {
              const active = r.value === range;
              return (
                <button
                  key={r.value}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  tabIndex={active ? 0 : -1}
                  onClick={() => setRange(r.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
                    e.preventDefault();
                    const i = ranges.findIndex((x) => x.value === range);
                    const next = ranges[(i + (e.key === "ArrowRight" ? 1 : -1) + ranges.length) % ranges.length];
                    setRange(next.value);
                    const group = e.currentTarget.parentElement;
                    requestAnimationFrame(() => group?.querySelector<HTMLElement>('[aria-checked="true"]')?.focus());
                  }}
                  className={cn(
                    "h-6 rounded-sm px-2 text-[0.6875rem] font-medium tracking-wide transition-colors duration-150 ease-out-quint",
                    active ? "bg-[#303033] text-fg" : "text-muted hover:text-fg",
                  )}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </header>
      <div className="grid grid-cols-2 gap-3">
        {stats.map(({ id, labels: cardOverrides, ...stat }) => (
          <StatCard key={id} {...stat} labels={{ ...cardLabels, ...cardOverrides }} />
        ))}
      </div>
    </section>
  );
}
