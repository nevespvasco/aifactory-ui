import { useState } from "react";
import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/cn";

export interface RatingProps {
  /** Current rating (controlled). Fractions are drawn as partial stars in read-only mode. */
  value?: number;
  /** Initial rating (uncontrolled). */
  defaultValue?: number;
  /** Fires when the user picks a rating. */
  onValueChange?: (value: number) => void;
  /** Number of stars. */
  max?: number;
  /** Star size: sm 14px (summaries), md 18px (input). */
  size?: "sm" | "md";
  /** Display only: no hover, focus or selection. */
  readOnly?: boolean;
  /** Disables the control. */
  disabled?: boolean;
  /** Word for each star value (index 0 = one star), shown next to the stars by `showLabel`. */
  labels?: string[];
  /** Renders the word for the selected value after the stars. */
  showLabel?: boolean;
  /** Accessible name of each star (`n` of `max`). Defaults to "n out of max". */
  itemLabel?: (n: number, max: number) => string;
  /** Accessible name of the read-only summary (`value` of `max`). Defaults to "value out of max". */
  summaryLabel?: (value: number, max: number) => string;
  /** Accessible name of the group. */
  "aria-label"?: string;
  /** Class for the root. */
  className?: string;
}

const STAR =
  "M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.12 2.12 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.12 2.12 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.12 2.12 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.12 2.12 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.12 2.12 0 0 0 1.597-1.16z";

function StarShape({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} style={style} fill="currentColor" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
      <path d={STAR} />
    </svg>
  );
}

const GOLD = "text-[#f0bd1a]";
const POP = "@keyframes ui-rating-pop{0%{transform:scale(.6)}60%{transform:scale(1.22)}to{transform:scale(1)}}";

/** Star rating: a radio group, or a read-only fractional summary. */
export function Rating({
  value,
  defaultValue = 0,
  onValueChange,
  max = 5,
  size = "md",
  readOnly,
  disabled,
  labels,
  showLabel,
  itemLabel = (n, m) => `${n} out of ${m}`,
  summaryLabel = (v, m) => `${v} out of ${m}`,
  className,
  ...props
}: RatingProps) {
  const [inner, setInner] = useState(defaultValue);
  const [pops, setPops] = useState(0);
  const current = value ?? inner;
  const px = size === "sm" ? "size-3.5" : "size-[18px]";
  const stars = Array.from({ length: max }, (_, i) => i + 1);

  if (readOnly) {
    return (
      <span
        role="img"
        aria-label={props["aria-label"] ?? summaryLabel(current, max)}
        className={cn("inline-flex items-center", size === "sm" ? "gap-px" : "gap-1.5", className)}
      >
        {stars.map((n) => {
          const fill = Math.min(1, Math.max(0, current - n + 1));
          return (
            <span key={n} className={cn("relative", px)}>
              <StarShape className={cn("block size-full text-white/14")} />
              {fill > 0 && (
                <StarShape
                  className={cn("absolute inset-0 size-full", GOLD)}
                  style={fill < 1 ? { clipPath: `inset(0 ${(1 - fill) * 100}% 0 0)` } : undefined}
                />
              )}
            </span>
          );
        })}
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center", className)}>
      <style href="ui-rating-pop" precedence="default">{POP}</style>
      <RadioGroup.Root
        aria-label={props["aria-label"]}
        orientation="horizontal"
        disabled={disabled}
        value={current ? String(current) : ""}
        onValueChange={(next) => {
          setInner(Number(next));
          setPops((p) => p + 1);
          onValueChange?.(Number(next));
        }}
        className={cn("inline-flex items-center gap-0.5", disabled && "opacity-45")}
      >
        {stars.map((n) => {
          const filled = n <= current;
          const pop = filled && pops > 0;
          return (
            <RadioGroup.Item
              key={n}
              value={String(n)}
              aria-label={itemLabel(n, max)}
              className={cn(
                "group/star grid place-items-center rounded-md outline-none disabled:pointer-events-none focus-visible:ring-1 focus-visible:ring-white/30",
                size === "sm" ? "size-4" : "size-6",
              )}
            >
              <span
                key={filled ? `on-${pops}` : "off"}
                style={pop ? { animationDelay: `${(n - 1) * 0.04}s` } : undefined}
                className={cn(
                  "relative transition-transform duration-[160ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/star:transform-[scale(1.12)] group-active/star:transform-[scale(0.95)]",
                  pop && "animate-[ui-rating-pop_0.42s_cubic-bezier(0.22,1,0.36,1)_both] motion-reduce:animate-none",
                  px,
                )}
              >
                <StarShape className="block size-full text-white/14 transition-colors group-hover/star:text-white/22" />
                {filled && <StarShape className={cn("absolute inset-0 size-full", GOLD)} />}
              </span>
            </RadioGroup.Item>
          );
        })}
      </RadioGroup.Root>
      {showLabel && (
        <span aria-hidden className="ml-auto min-w-16 pl-3 text-right text-xs text-muted">
          {labels?.[current - 1] ?? ""}
        </span>
      )}
    </span>
  );
}
