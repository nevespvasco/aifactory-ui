import { useEffect, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";

export interface LatencyBucket {
  /** Axis label for the bucket, e.g. the hour `"06"`. Must be unique. */
  label: string;
  /** Fastest latency in the bucket. */
  low: number;
  /** Slowest latency in the bucket. */
  high: number;
  /** Heading of the detail tooltip, e.g. `"11:00"`. Defaults to `label`. */
  time?: string;
  /** Runs in the bucket, shown in the tooltip. */
  runs?: number;
  /** 95th percentile latency, shown in the tooltip. */
  p95?: number;
  /** Median latency, shown in the tooltip. */
  p50?: number;
}

export interface LatencyRangeProps {
  /** Card title. */
  title: string;
  /** Icon in the header tile. */
  icon?: ReactNode;
  /** All buckets, oldest first. Only `windowSize` are visible at a time. */
  data: LatencyBucket[];
  /** Number of buckets shown. */
  windowSize?: number;
  /** Latency above which a bar is drawn as a breach. */
  threshold: number;
  /** Value at which bars are clipped and marked as broken. */
  max?: number;
  /** Unit appended to values. */
  unit?: string;
  /** Caption under the range. */
  caption?: string;
  /** Label before the current value in the badge. */
  nowLabel?: string;
  /** A label is drawn under every n-th bucket, counted back from the newest. */
  labelEvery?: number;
  /** Advances the window through `data` one bucket per `interval`, like a live feed. */
  autoPlay?: boolean;
  /** Milliseconds between buckets when `autoPlay` is on. */
  interval?: number;
  /** Derives the summary range from the visible buckets. Defaults to lowest low and highest high capped at `threshold`. */
  getRange?: (visible: LatencyBucket[], threshold: number) => [number, number];
  /** Accessible name of the chart. Defaults to "Latency by hour, N hours – arrow keys show each one". */
  chartLabel?: string;
  /** Word after the run count in the tooltip. */
  runsLabel?: string;
  /** Index (within the visible window) of the bucket whose detail is shown. `null` shows none. */
  activeIndex?: number | null;
  /** Initial `activeIndex` when uncontrolled. */
  defaultActiveIndex?: number | null;
  /** Called when hover or arrow keys change the shown bucket. */
  onActiveIndexChange?: (index: number | null) => void;
  /** Text of the header button. */
  openLabel?: string;
  /** Called when the header button is pressed. Hidden when omitted. */
  onOpen?: () => void;
  className?: string;
}

const PX_PER_UNIT = 35;
const LINE_Y = 51;
const BAR = 6;
const PAD = 14;

const defaultRange = (v: LatencyBucket[], t: number): [number, number] => [
  Math.min(...v.map((b) => b.low)),
  Math.min(t, Math.max(...v.map((b) => b.high))),
];

/** Live latency card: floating range bars per bucket against a threshold line, with the stable range summarised. */
export function LatencyRange({
  title,
  icon,
  data,
  windowSize = 16,
  threshold,
  max = threshold * 1.5,
  unit = "s",
  caption = "Stable range",
  nowLabel = "Now",
  labelEvery = 4,
  autoPlay = true,
  interval = 2600,
  getRange = defaultRange,
  chartLabel,
  runsLabel = "runs",
  activeIndex,
  defaultActiveIndex = null,
  onActiveIndexChange,
  openLabel = "Open",
  onOpen,
  className,
}: LatencyRangeProps) {
  const size = Math.min(windowSize, data.length);
  const lastStart = Math.max(0, data.length - size);
  const [start, setStart] = useState(0);
  const [active, setActive] = useControllableState<number | null>({
    value: activeIndex,
    defaultValue: defaultActiveIndex,
    onChange: onActiveIndexChange,
  });

  useEffect(() => {
    if (!autoPlay || start >= lastStart) return;
    const t = setTimeout(() => setStart((s) => Math.min(lastStart, s + 1)), interval);
    return () => clearTimeout(t);
  }, [autoPlay, interval, start, lastStart]);

  const s = Math.min(start, lastStart);
  const visible = data.slice(s, s + size);
  const [lo, hi] = visible.length ? getRange(visible, threshold) : [0, 0];
  const y = (v: number) => LINE_Y + (threshold - Math.min(v, max)) * PX_PER_UNIT;
  const f = (v: number) => v.toFixed(1);
  const col = (i: number) => `calc(${PAD}px + (100% - ${PAD * 2}px) * ${(i + 0.5) / size})`;
  const shown = active !== null && active !== undefined && active < size ? active : null;
  const tip = shown !== null ? visible[shown] : undefined;

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const w = (r.width - PAD * 2) / size;
    setActive(Math.max(0, Math.min(size - 1, Math.round((e.clientX - r.left - PAD) / w))));
  };
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const d = e.key === "ArrowRight" ? 1 : -1;
      setActive(shown === null ? (d > 0 ? 0 : size - 1) : Math.max(0, Math.min(size - 1, shown + d)));
    } else if (e.key === "Home") setActive(0);
    else if (e.key === "End") setActive(size - 1);
    else if (e.key === "Escape") setActive(null);
  };

  return (
    <section className={cn("@container w-[31.25rem] max-w-full rounded-xl bg-white/[0.02] p-0.5 ring-inset-soft", className)}>
      <style>{"@keyframes ui-ltrc-grow{from{opacity:0;transform:scaleY(.2)}}"}</style>
      <header className="flex h-12 items-center gap-2.5 pr-2.5 pl-3">
        {icon && (
          <span className="grid size-7 shrink-0 place-items-center rounded-[0.5rem] bg-card text-[#f45cae] ring-card light:text-[#c92a82] [&_svg]:size-4 [&_svg]:stroke-[2]">
            {icon}
          </span>
        )}
        <h3 className="flex-1 truncate text-[0.875rem] font-medium text-white">{title}</h3>
        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            className="group flex h-7 items-center gap-1.5 rounded-[0.375rem] bg-card pr-2 pl-2.5 text-[0.8125rem] font-medium text-white ring-card transition-colors duration-[160ms] hover:bg-[#252528]"
          >
            {openLabel}
            <ArrowRight className="size-3.5 stroke-[1.5] text-subtle transition-[transform] duration-200 ease-grow group-hover:[transform:translateX(2px)]" />
          </button>
        )}
      </header>

      <div className="flex h-[9.375rem] @max-[30.5rem]:h-auto @max-[30.5rem]:flex-col rounded-[0.625rem] bg-card ring-card">
        <div className="w-[40%] shrink-0 pt-[2.3125rem] pl-[1.125rem] shadow-[inset_-0.5px_0_0_0_rgb(255_255_255/0.08)] @max-[30.5rem]:w-full @max-[30.5rem]:pt-[1.125rem] @max-[30.5rem]:pb-3 @max-[30.5rem]:shadow-[inset_0_-0.5px_0_0_rgb(255_255_255/0.08)]">
          <span className="inline-flex h-5 items-center gap-1 rounded-[0.375rem] bg-card px-2 text-[0.625rem] font-medium tracking-[0.5px] text-fg uppercase ring-card">
            {nowLabel}
            <span className="text-white/50 light:text-black/60">·</span>
            <b className="font-medium text-[#f45cae] tabular-nums light:text-[#c92a82]">
              {f(hi)}
              {unit}
            </b>
          </span>
          <p className="mt-3.5 text-[1.125rem] leading-[1.3125rem] font-medium tracking-[-0.2px] text-white tabular-nums" aria-live="polite">
            {f(lo)} – {f(hi)}
            {unit}
          </p>
          <p className="mt-1 text-xs leading-[0.9375rem] text-subtle">{caption}</p>
        </div>

        <div
          role="group"
          tabIndex={0}
          aria-label={chartLabel ?? `Latency by hour, ${size} hours – arrow keys show each one`}
          onPointerDown={onPointerMove}
          onPointerMove={onPointerMove}
          onPointerLeave={() => setActive(null)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
          className="relative flex-1 outline-none [--lat-below:rgb(60_194_244/0.33)] [--lat-hot:#f45cae] [--lat-warm:#f7a35c] [--lat-now:#2f9bff] light:[--lat-below:rgb(20_179_240/0.3)] light:[--lat-hot:#ee3e9e] light:[--lat-warm:#f28a2e] light:[--lat-now:#0190fe] @max-[30.5rem]:h-[9.375rem] @max-[30.5rem]:flex-none"
        >
          <div className="absolute h-px bg-[#f45cae]/50 light:bg-[#ee3e9e]/45" style={{ top: LINE_Y - 0.5, left: PAD, right: PAD }} />
          {visible.map((b, i) => {
            const top = y(b.high);
            const height = Math.max(BAR, y(b.low) - top);
            const above = Math.max(0, LINE_Y - top);
            const isNow = i === size - 1;
            return (
              <span
                key={s + i}
                className={cn(
                  "absolute origin-bottom animate-[ui-ltrc-grow_0.52s_var(--ease-grow)_both] rounded-[3px] [transition:opacity_0.16s_ease,left_0.62s_var(--ease-grow)] motion-reduce:animate-none",
                  i === 0 && "[mask-image:linear-gradient(to_top,black,rgb(0_0_0/0.3))]",
                )}
                style={{
                  left: col(i),
                  marginLeft: -BAR / 2,
                  width: BAR,
                  top,
                  height,
                  animationDelay: `${i * 0.03}s`,
                  opacity: shown !== null && shown !== i ? 0.35 : undefined,
                  background: isNow
                    ? "linear-gradient(to top, var(--lat-now), var(--lat-now))"
                    : above > 0
                      ? `linear-gradient(in oklab to top, var(--lat-below) ${height - above}px, var(--lat-hot) ${height - above}px, var(--lat-warm))`
                      : "linear-gradient(to top, var(--lat-below), var(--lat-below))",
                  boxShadow: isNow ? "0 0 10px -2px color-mix(in srgb, var(--lat-now) 60%, transparent)" : undefined,
                }}
              />
            );
          })}
          {visible.map((b, i) => {
            const on = shown === null ? (size - 1 - i) % labelEvery === 0 : i === shown;
            return (
              <span
                key={s + i}
                className={cn(
                  "absolute top-[7.5rem] w-8 text-center text-[0.625rem] leading-[0.875rem] tabular-nums [transition:color_0.16s_ease,left_0.62s_var(--ease-grow)]",
                  on ? "visible" : "invisible",
                  shown === i ? "text-fg" : "text-white/50 light:text-black/60",
                )}
                style={{ left: col(i), transform: `translateX(calc(-50% - ${i === size - 1 ? 2.5 : 0}px))` }}
              >
                {b.label}
              </span>
            );
          })}
          {tip && shown !== null && (
            <div
              key={shown}
              className="pointer-events-none absolute z-10 -translate-y-1/2 flex flex-col gap-0.5 min-w-[7.25rem] rounded-[0.5rem] bg-card px-2.5 py-2 text-xs leading-4 whitespace-nowrap text-white animate-[ui-fade_0.16s_var(--ease-grow)_both]"
              style={{
                boxShadow: "0 0 0 0.5px rgb(255 255 255 / 0.12), 0 12px 28px -10px rgb(0 0 0 / 0.6)",
                top: `max(35px, ${y(tip.high)}px)`,
                ...(shown < size * 0.6
                  ? { left: `calc(${col(shown)} + ${BAR / 2 + 7.5 - 0.5}px)` }
                  : { right: `calc(100% - ${col(shown)} + ${BAR / 2 + 7.5}px)` }),
              }}
            >
              <p className="flex font-medium text-fg">
                {tip.time ?? tip.label}
                {tip.runs !== undefined && (
                  <span className="font-normal text-subtle">
                    &nbsp;· {tip.runs.toLocaleString()} {runsLabel}
                  </span>
                )}
              </p>
              {tip.p95 !== undefined && (
                <p className="flex justify-between gap-4 text-subtle">
                  p95 <span className="font-medium text-[#f45cae] tabular-nums light:text-[#c92a82]">{f(tip.p95)}{unit}</span>
                </p>
              )}
              {tip.p50 !== undefined && (
                <p className="flex justify-between gap-4 text-subtle">
                  p50 <span className="font-medium text-fg tabular-nums">{f(tip.p50)}{unit}</span>
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
