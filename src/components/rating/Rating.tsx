import { useId, useRef, useState } from "react";
import { RadioGroup } from "radix-ui";
import { motion } from "motion/react";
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

const STAR = "M12 3.6l2.5 5.3 5.8.8-4.2 4 1 5.8L12 16.8l-5.1 2.7 1-5.8-4.2-4 5.8-.8z";

function StarShape({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className={className} style={style} fill="currentColor" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round">
      <path d={STAR} />
    </svg>
  );
}

const GOLD = "text-[#f0bd1a]";
const POP_EASE = [0.22, 1, 0.36, 1] as const;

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
  const id = useId();
  const mounted = useRef(false);
  mounted.current = true;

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
        {stars.map((n) => (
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
              className={cn(
                "relative transition-transform duration-[160ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/star:transform-[scale(1.12)] group-active/star:transform-[scale(0.95)]",
                px,
              )}
            >
              <StarShape className="block size-full text-white/14 transition-colors group-hover/star:text-white/22" />
              {n <= current && (
                <motion.span
                  key={`${id}-${n}-${pops}`}
                  className="absolute inset-0 block"
                  initial={pops > 0 ? { transform: "scale(0.6)" } : false}
                  animate={{ transform: "scale(1)" }}
                  transition={{ duration: 0.42, ease: POP_EASE, delay: (n - 1) * 0.04 }}
                >
                  <StarShape className={cn("size-full", GOLD)} />
                </motion.span>
              )}
            </span>
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
      {showLabel && (
        <span aria-hidden className="ml-auto min-w-16 pl-3 text-right text-xs text-muted">
          {labels?.[current - 1] ?? ""}
        </span>
      )}
    </span>
  );
}
