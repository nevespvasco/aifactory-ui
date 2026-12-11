import { forwardRef, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";

export interface MeterSegment {
  /** Stable id. */
  id: string;
  /** Name, used in the accessible description. */
  label: string;
  /** Share of `max`. */
  value: number;
  /** Any CSS colour; defaults to a neutral ramp by position. */
  color?: string;
}

export interface MeterProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Current value (ignored when `segments` is set: their sum is the value). */
  value?: number;
  /** Upper bound; `undefined` draws an open track with no fill. */
  max?: number;
  /** Stacked parts of one bar (for example what filled a prompt). */
  segments?: MeterSegment[];
  /** From this fraction of `max` the bar turns `warning`; at 1 it turns `danger`. */
  warnAt?: number;
  /** Accessible name. */
  label: string;
  /** Text for assistive tech, for example "1.2k of 4k tokens". Defaults to `value of max`. */
  valueText?: string;
  /** Text shown in front of the bar. */
  caption?: ReactNode;
  /** Text shown after the bar. */
  trailing?: ReactNode;
  /** Bar height. */
  size?: "sm" | "md";
}

const ramp = ["#ececee", "#9b9ba0", "#6f6f75", "#4d4d52", "#3a3a3e", "#2c2c2f"];

/** A horizontal meter: a value against a limit (turning warning and danger), or one bar made of several parts. */
export const Meter = forwardRef<HTMLDivElement, MeterProps>(function Meter(
  { value = 0, max, segments, warnAt = 0.8, label, valueText, caption, trailing, size = "sm", className, ...props },
  ref,
) {
  const total = segments ? segments.reduce((sum, s) => sum + s.value, 0) : value;
  const ratio = max && max > 0 ? Math.min(1, total / max) : 0;
  const tone = !segments && max && max > 0 ? (total / max >= 1 ? "bg-danger" : total / max >= warnAt ? "bg-warning" : "bg-fg-soft") : "bg-fg-soft";
  const text = valueText ?? (max !== undefined ? `${total} of ${max}` : String(total));
  return (
    <div ref={ref} className={cn("flex min-w-0 items-center gap-2 text-[0.75rem] text-muted", className)} {...props}>
      {caption && <span className="shrink-0">{caption}</span>}
      <div
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max ?? total}
        aria-valuenow={Math.min(total, max ?? total)}
        aria-valuetext={text}
        className={cn("relative flex min-w-0 flex-1 gap-px overflow-hidden rounded-full bg-hover", size === "sm" ? "h-1.5" : "h-2")}
      >
        {segments ? (
          segments.map((s, i) => (
            <span key={s.id} title={`${s.label}: ${s.value}`} className="h-full min-w-[2px]" style={{ width: `${(s.value / Math.max(total, max ?? 0, 1)) * 100}%`, background: s.color ?? ramp[Math.min(i, ramp.length - 1)] }} />
          ))
        ) : max !== undefined ? (
          <span className={cn("h-full rounded-full transition-[width] duration-300 ease-out-quint", tone)} style={{ width: `${ratio * 100}%` }} />
        ) : null}
      </div>
      {trailing && <span className="shrink-0 tabular-nums">{trailing}</span>}
    </div>
  );
});
