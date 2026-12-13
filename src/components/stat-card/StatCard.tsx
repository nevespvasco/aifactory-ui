import { useEffect, useId, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface StatDelta {
  /** Text inside the badge, e.g. `16.5%`. */
  label: string;
  /** Arrow direction; `flat` shows no arrow. */
  direction: "up" | "down" | "flat";
  /** Whether the change is good (green) or bad (red). Defaults to good. */
  tone?: "good" | "bad" | "neutral";
}

/** One reading of the chart: shown in the tooltip while the point is active. */
export interface StatPoint {
  /** What the point is, e.g. a date. */
  label: ReactNode;
  /** The reading, e.g. `$403`. */
  value: ReactNode;
}

/** UI text of a stat card, so it can be translated. */
export interface StatCardLabels {
  /** Screen-reader text of an upward delta. */
  up: string;
  /** Screen-reader text of a downward delta. */
  down: string;
  /** Screen-reader text of a delta without change. */
  flat: string;
  /** Second half of the chart's accessible name, after the chart title. */
  chartHint: string;
  /** Chart title when `chartLabel` is not given; the card label goes in front. */
  perDay: string;
}

const defaultCardLabels: StatCardLabels = {
  up: "up",
  down: "down",
  flat: "unchanged",
  chartHint: "use the arrow keys to read the values",
  perDay: "per day",
};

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
  /** Chart colour. Defaults to the text colour for lines and blue for bars. */
  color?: string;
  /** Count-up and chart reveal on mount / value change. */
  animate?: boolean;
  /** One reading per entry of `data`, shown in a tooltip while a point is hovered or reached with the arrow keys. */
  points?: StatPoint[];
  /** Accessible title of the chart. Defaults to the label followed by `labels.perDay`. */
  chartLabel?: string;
  /** Point shown in the tooltip (controlled). `null` for none. */
  activeIndex?: number | null;
  /** Initially active point when uncontrolled. */
  defaultActiveIndex?: number | null;
  /** Called when the active point changes. */
  onActiveIndexChange?: (index: number | null) => void;
  /** Called when the card is clicked (the whole card is one button). */
  onSelect?: () => void;
  /** Override any UI text. */
  labels?: Partial<StatCardLabels>;
}

const W = 282;
const H = 40;
const COUNT_STEPS = 14;
const COUNT_TICK = 48;
const easeOut = (t: number) => 1 - Math.pow(1 - t, 2);

function useCountUp(target: number, enabled: boolean) {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  const first = useRef(true);
  useEffect(() => {
    if (!enabled) {
      setShown(target);
      from.current = target;
      return;
    }
    const origin = first.current ? 0 : from.current;
    first.current = false;
    let step = 0;
    let id = 0;
    setShown(origin);
    const tick = () => {
      step += 1;
      const v = origin + (target - origin) * easeOut(step / COUNT_STEPS);
      from.current = v;
      setShown(v);
      if (step < COUNT_STEPS) id = window.setTimeout(tick, COUNT_TICK);
    };
    id = window.setTimeout(tick, 2);
    return () => window.clearTimeout(id);
  }, [target, enabled]);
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
  color,
  animate = true,
  points,
  chartLabel,
  activeIndex: activeProp,
  defaultActiveIndex = null,
  onActiveIndexChange,
  onSelect,
  labels,
  className,
  ...rest
}: StatCardProps) {
  const t = { ...defaultCardLabels, ...labels };
  const reduce = useReducedMotion();
  const play = animate && !reduce;
  const shown = useCountUp(value, play);
  const gid = useId();
  const [active, setActive] = useControllableState<number | null>({
    value: activeProp,
    defaultValue: defaultActiveIndex,
    onChange: (v) => onActiveIndexChange?.(v),
  });

  const tone = delta?.tone ?? "good";
  const flat = delta?.direction === "flat" || tone === "neutral";
  const dirText = delta ? (delta.direction === "up" ? t.up : delta.direction === "down" ? t.down : t.flat) : "";
  const labelText = typeof label === "string" ? label : undefined;
  const summary = [
    `${labelText ?? ""}${labelText ? ": " : ""}${format(value)}`,
    delta ? `${dirText}${delta.direction === "flat" ? "" : ` ${delta.label}`}${typeof deltaCaption === "string" ? ` ${deltaCaption}` : ""}` : "",
  ]
    .filter(Boolean)
    .join(", ");
  const count = data?.length ?? 0;
  const groupName = `${chartLabel ?? `${labelText ?? ""} ${t.perDay}`.trim()} \u2013 ${t.chartHint}`;

  const move = (to: number | null) => setActive(to === null ? null : Math.max(0, Math.min(count - 1, to)));

  return (
    <section
      {...rest}
      className={cn(
        "relative flex min-w-0 flex-col rounded-[10px] bg-surface p-4 ring-card transition-shadow duration-[160ms] hover:ring-card-strong",
        className,
      )}
    >
      <button
        type="button"
        aria-label={summary}
        onClick={onSelect}
        className="absolute inset-0 rounded-[10px] outline-none"
      />
      <div className="pointer-events-none relative flex min-w-0 flex-col">
        <span className="block text-[13px] leading-4 tabular-nums text-fg-soft">{label}</span>
        <span className="mt-[5px] block text-[24px] font-medium leading-[29px] tracking-[-0.24px] text-white tabular-nums">
          <span aria-hidden>{format(shown)}</span>
          <span className="sr-only">{format(value)}</span>
        </span>
        {delta ? (
          <span className="mt-1.5 flex items-center gap-1.5 text-[12px] leading-[15px] tabular-nums text-muted">
            <span
              className={cn(
                "inline-flex h-5 items-center gap-1 rounded-[5px] px-1.5 font-medium",
                flat ? "bg-fill text-fg-soft" : tone === "bad" ? "bg-[#ff6b5f]/12 text-[#ff8a7a]" : "bg-[#7dcf9f]/12 text-[#5fc88a]",
              )}
            >
              <span className="sr-only">
                {dirText}
                {delta.direction === "flat" ? "" : ` ${delta.label}`}
                {deltaCaption ? " " : ""}
                {deltaCaption}
              </span>
              {flat ? null : (
                <svg aria-hidden viewBox="0 0 7 7" className={cn("size-[7px]", delta.direction === "down" && "rotate-180")}>
                  <path d="M3.5 1 6.5 6h-6Z" fill="currentColor" />
                </svg>
              )}
              <span aria-hidden>{delta.label}</span>
            </span>
            {deltaCaption ? <span aria-hidden>{deltaCaption}</span> : null}
          </span>
        ) : null}
      </div>
      {count > 1 ? (
        <div
          role="group"
          aria-label={groupName}
          tabIndex={0}
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            const x = (e.clientX - r.left) / r.width;
            move(chart === "bars" ? Math.floor(x * count) : Math.round(x * (count - 1)));
          }}
          onPointerLeave={() => move(null)}
          onBlur={() => move(null)}
          onKeyDown={(e) => {
            const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (e.key === "Escape") return move(null);
            if (e.key === "Home") return (e.preventDefault(), move(0));
            if (e.key === "End") return (e.preventDefault(), move(count - 1));
            if (!step) return;
            e.preventDefault();
            move((active ?? (step > 0 ? -1 : count)) + step);
          }}
          className="group/chart relative z-10 mt-3 h-10 w-full outline-none"
        >
          <ChartView
            key={`${chart}:${data!.join(",")}`}
            data={data!}
            chart={chart}
            color={color}
            gid={gid}
            play={play}
            active={active}
          />
          <Tooltip data={data} count={count} chart={chart} active={active} point={active === null ? undefined : points?.[active]} />
        </div>
      ) : null}
    </section>
  );
}

function pointX(chart: "line" | "bars", i: number, n: number) {
  return chart === "bars" ? ((i + 0.5) / n) * 100 : (i / (n - 1)) * 100;
}

function Tooltip({ data, count, chart, active, point }: { data?: number[]; count: number; chart: "line" | "bars"; active: number | null; point?: StatPoint }) {
  const on = active !== null && !!point;
  const x = active === null ? 0 : pointX(chart, active, count);
  const flip = x > 60;
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none absolute inset-0", chart === "line" ? "transition-opacity" : "", on || chart === "bars" ? "opacity-100" : "opacity-0")}
    >
      {chart === "line" && active !== null && data ? (
        <span
          className="absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#0190fe]"
          style={{ left: `${x}%`, top: lineY(data, active) }}
        />
      ) : null}
      <div
        className={cn(
          "absolute flex h-5 items-center gap-1.5 whitespace-nowrap rounded-md bg-[#ededed] pl-[7px] pr-2 text-[11px] leading-4 text-[#111] shadow-[0_4px_12px_rgb(0_0_0/0.4)] transition-[opacity,transform] duration-[140ms,180ms] ease-[ease,cubic-bezier(0.22,1,0.36,1)]",
          on ? "opacity-100" : "opacity-0",
        )}
        style={{
          left: `${x}%`,
          top: data && active !== null ? pointY(chart, data, active) : 0,
          transform: `translate(${flip ? "calc(-100% - 8px)" : "8px"}, -10px) scale(${on ? 1 : 0.96})`,
        }}
      >
        <span className="font-medium">{point?.value}</span>
        <span className="opacity-65">{point?.label}</span>
      </div>
    </div>
  );
}

function ChartView({
  data,
  chart,
  color,
  gid,
  play,
  active,
}: {
  data: number[];
  chart: "line" | "bars";
  color?: string;
  gid: string;
  play: boolean;
  active: number | null;
}) {
  return (
    <>
      <style href="ui-stat-card-draw" precedence="default">
        {"@keyframes ui-stat-card-draw{from{clip-path:inset(-10% 100% -10% 0)}to{clip-path:inset(-10% -2% -10% 0)}}"}
      </style>
      {chart === "line" ? (
        <LineChart data={data} color={color} gid={gid} play={play} />
      ) : (
        <BarChart data={data} color={color ?? "#0190fe"} play={play} active={active} />
      )}
    </>
  );
}

const barScale = (data: number[]) => Math.min(0.5, 40 / (Math.max(...data) || 1));
const barH = (data: number[], i: number) => Math.max(2, data[i] * barScale(data));
const pointY = (chart: "line" | "bars", data: number[], i: number) => (chart === "bars" ? H - barH(data, i) : lineY(data, i));

function lineY(data: number[], i: number) {
  const min = Math.min(...data);
  const span = Math.max(...data) - min || 1;
  return 4 + (1 - (data[i] - min) / span) * (H - 8);
}

function LineChart({ data, color, gid, play }: { data: number[]; color?: string; gid: string; play: boolean }) {
  const pts = data.map((d, i) => [(i / (data.length - 1)) * W, lineY(data, i)] as const);
  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  return (
    <svg
      aria-hidden
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      className={cn("absolute inset-0 size-full overflow-visible", color ? undefined : "text-fg", play && "animate-[ui-stat-card-draw_1.1s_cubic-bezier(0.22,1,0.36,1)_both]")}
      style={color ? { color } : undefined}
    >
      <defs>
        <linearGradient id={`${gid}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity="0.16" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L${W} ${H}L0 ${H}Z`} fill={`url(#${gid}-fill)`} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function BarChart({ data, color, play, active }: { data: number[]; color: string; play: boolean; active: number | null }) {
  const bw = data.length <= 7 ? 18 : 5;
  return (
    <div className="absolute inset-0 flex items-end">
      {data.map((d, i) => (
        <span key={i} className="flex flex-1 justify-center">
          <span
            className={cn("block origin-bottom rounded-[3px] transition-opacity duration-[160ms]", active !== null && active !== i && "opacity-40", play && "animate-[ui-grow-y_0.7s_cubic-bezier(0.22,1,0.36,1)_both]")}
            style={{ width: bw, height: barH(data, i), background: color, animationDelay: play ? `${i * 18}ms` : undefined }}
          />
        </span>
      ))}
    </div>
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
  const [hover, setHover] = useState<{ i: number; n: number } | null>(null);
  return (
    <section {...rest} className={cn("w-[40rem] max-w-full", className)}>
      <header className="mb-3 flex h-6 items-center justify-between">
        <h2 className="text-[13px] font-medium leading-4 text-fg">{title}</h2>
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
                    "h-6 rounded-[6px] px-2 text-[12px] font-medium transition-colors duration-[16ms]",
                    active ? "bg-white/10 text-fg" : "text-fg-soft hover:text-fg",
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
        {stats.map(({ id, labels: cardOverrides, onActiveIndexChange, activeIndex, ...stat }) => {
          const n = stat.data?.length ?? 0;
          const shared = hover && n > 1 && hover.n > 1 ? Math.round((hover.i / (hover.n - 1)) * (n - 1)) : null;
          return (
            <StatCard
              key={id}
              {...stat}
              activeIndex={activeIndex !== undefined ? activeIndex : shared}
              onActiveIndexChange={(i) => {
                setHover(i === null ? null : { i, n });
                onActiveIndexChange?.(i);
              }}
              labels={{ ...cardLabels, ...cardOverrides }}
            />
          );
        })}
      </div>
    </section>
  );
}
