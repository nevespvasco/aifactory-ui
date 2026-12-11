import { useEffect, useState, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface LatencyBucket {
  /** Axis label for the bucket, e.g. the hour `"06"`. Must be unique. */
  label: string;
  /** Fastest latency in the bucket. */
  low: number;
  /** Slowest latency in the bucket. */
  high: number;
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
  /** Text of the header button. */
  openLabel?: string;
  /** Called when the header button is pressed. Hidden when omitted. */
  onOpen?: () => void;
  className?: string;
}

const STEP = 16.85;
const BAR = 5.5;
const PX_PER_UNIT = 33;
const LINE_Y = 50.5;
const EASE = [0.22, 1, 0.36, 1] as const;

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
  openLabel = "Open",
  onOpen,
  className,
}: LatencyRangeProps) {
  const reduce = useReducedMotion();
  const size = Math.min(windowSize, data.length);
  const lastStart = Math.max(0, data.length - size);
  const [start, setStart] = useState(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setMounted(true), size * 45 + 500);
    return () => clearTimeout(t);
  }, [size]);

  useEffect(() => {
    if (!autoPlay || start >= lastStart) return;
    const t = setTimeout(() => setStart((s) => Math.min(lastStart, s + 1)), interval);
    return () => clearTimeout(t);
  }, [autoPlay, interval, start, lastStart]);

  const s = Math.min(start, lastStart);
  const visible = data.slice(s, s + size);
  const [lo, hi] = visible.length ? getRange(visible, threshold) : [0, 0];
  const y = (v: number) => LINE_Y + (threshold - Math.min(v, max)) * PX_PER_UNIT;
  const width = (size - 1) * STEP + BAR + 12;
  const f = (v: number) => v.toFixed(1);

  return (
    <section className={cn("w-[500px] rounded-xl border border-line bg-overlay p-px shadow-card", className)}>
      <header className="flex h-[49px] items-center gap-[10px] pr-[9px] pl-[11px]">
        {icon && (
          <span className="grid size-7 shrink-0 place-items-center rounded-md bg-surface text-[#f0609a] shadow-[0_0_0_1px_rgb(255_255_255/0.05)] [&_svg]:size-[15px] [&_svg]:stroke-[2]">
            {icon}
          </span>
        )}
        <h3 className="flex-1 truncate text-[14px] font-medium text-fg">{title}</h3>
        {onOpen && (
          <button
            type="button"
            onClick={onOpen}
            className="group flex h-7 items-center gap-[7px] rounded-md bg-surface pr-[9px] pl-[11px] text-[13px] font-medium text-fg shadow-[0_0_0_1px_rgb(255_255_255/0.05)] transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.97]"
          >
            {openLabel}
            <ArrowRight className="size-[13px] stroke-[1.5] text-muted transition-transform duration-200 ease-out-quint group-hover:translate-x-0.5" />
          </button>
        )}
      </header>

      <div className="flex h-[150px] rounded-[10px] bg-surface shadow-[0_0_0_1px_rgb(255_255_255/0.05)]">
        <div className="w-[198px] shrink-0 border-r border-line pt-[37px] pl-[18px]">
          <p className="inline-flex h-[22px] items-center gap-[5px] rounded-[5px] border border-line px-[7px] bg-sunken/40 text-[10px] font-medium tracking-[0.05em] uppercase">
            <span className="text-fg-soft">{nowLabel}</span>
            <span className="text-faint">·</span>
            <span className="text-[#e9559a] tabular-nums">
              {f(hi)}
              {unit}
            </span>
          </p>
          <p className="mt-[12px] text-[17px] leading-6 font-medium text-fg tabular-nums" aria-live="polite">
            {f(lo)} – {f(hi)}
            {unit}
          </p>
          <p className="text-[12.5px] leading-[18px] text-subtle">{caption}</p>
        </div>

        <div
          className="relative flex-1 overflow-hidden"
          role="img"
          aria-label={`${title}: ${f(lo)} to ${f(hi)}${unit} ${caption.toLowerCase()} over ${visible[0]?.label}–${visible[visible.length - 1]?.label}, threshold ${f(threshold)}${unit}`}
        >
          <div className="absolute top-0 bottom-0" style={{ right: 14, width }}>
            <div className="absolute left-0 right-[-1px] h-px bg-[#b8457c]" style={{ top: LINE_Y }} />
            <AnimatePresence initial={false}>
              {visible.map((b, i) => {
                const top = y(b.high);
                const height = Math.max(BAR, y(b.low) - top);
                const above = Math.max(0, LINE_Y - top);
                const isNow = i === size - 1;
                const clipped = b.high > max;
                const x = 6 + i * STEP;
                return (
                  <motion.div
                    key={b.label}
                    className="absolute top-0 left-0"
                    style={{ width: BAR }}
                    initial={
                      reduce
                        ? false
                        : mounted
                          ? { x, opacity: 0 }
                          : { x, opacity: 0, y: 6 }
                    }
                    animate={{ x, y: 0, opacity: i === 0 ? 0.45 : 1 }}
                    exit={{ x: x - STEP, opacity: 0 }}
                    transition={
                      mounted
                        ? { duration: 0.55, ease: EASE }
                        : { duration: 0.35, ease: EASE, delay: 0.15 + i * 0.045 }
                    }
                  >
                    <div
                      className="absolute left-0 w-full overflow-hidden rounded-full"
                      style={{
                        top,
                        height,
                        background:
                          above > 0
                            ? `linear-gradient(to bottom, #f7a56c 0px, #f0629c ${above}px, #24566b ${above}px)`
                            : "#24566b",
                      }}
                    >
                      <motion.div
                        className="absolute inset-0 bg-[#3b9df5]"
                        initial={false}
                        animate={{ opacity: isNow ? 1 : 0 }}
                        transition={{ duration: 0.35, delay: isNow && mounted ? 0.3 : 0 }}
                      />
                      {clipped && <div className="absolute top-[3.5px] -left-1 h-[1.5px] w-4 -rotate-[24deg] bg-surface" />}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
            {visible.map((b, i) =>
              (size - 1 - i) % labelEvery === 0 ? (
                <span
                  key={i}
                  className="absolute top-[120px] w-8 -translate-x-1/2 text-center text-[10px] leading-[14px] tracking-[0.04em] text-faint tabular-nums"
                  style={{ left: 6 + i * STEP + BAR / 2 - (i === size - 1 ? 4 : 0) }}
                >
                  {b.label}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
