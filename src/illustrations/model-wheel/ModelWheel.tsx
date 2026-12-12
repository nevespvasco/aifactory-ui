// Reuses: _parts model marks (in the story). Vertical picker wheel that auto-advances.
import { useEffect, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { K } from "../_parts";

export interface ModelWheelItem {
  /** Name shown in the row. */
  label: string;
  /** Brand mark shown before the name. */
  icon: ReactNode;
}

export interface ModelWheelProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Rows of the wheel, in list order; the wheel loops. */
  items: ModelWheelItem[];
  /** Index of the highlighted row (controlled). Omit to let the wheel run on its own. */
  active?: number;
  /** Start the wheel on this row when uncontrolled. */
  defaultActive?: number;
  /** @deprecated Use `defaultActive`. */
  initialIndex?: number;
  /** Advance on its own. */
  autoPlay?: boolean;
  /** Milliseconds each row stays highlighted. */
  interval?: number;
  /** Called when the highlighted row changes (also when `autoPlay` advances it). Not called on mount. */
  onActiveChange?: (index: number) => void;
  /** Accessible name. Without it the illustration is decorative (`aria-hidden`); with it the root is `role="img"`. */
  label?: string;
}

/** Offsets (still px) of rows from the centre row, and their look. */
const Y = [0, 37.8, 68.2, 87.5];
/** Outer rows are squashed (wider than tall) and sharp, like rows turning away on a drum. */
const SCALE_X = [1, 0.98, 0.91, 0.92];
const SCALE_Y = [1, 0.92, 0.64, 0.42];
const ALPHA = [1, 0.7, 0.46, 0.17];
/** Brand marks stay brighter than their labels. */
const ICON_ALPHA = [1, 0.8, 0.6, 0.21];

/** A vertical wheel: the highlighted row sits in a pill, neighbours shrink and fade away. */
export function ModelWheel({ items, active, defaultActive, initialIndex, autoPlay = true, interval = 2000, onActiveChange, label, className, style, ...rest }: ModelWheelProps) {
  const reduce = useReducedMotion();
  const [idx, setIdx] = useControllableState({ value: active, defaultValue: defaultActive ?? initialIndex ?? 0, onChange: onActiveChange });
  const n = items.length;
  const a11y = label !== undefined ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };

  useEffect(() => {
    if (!autoPlay || reduce || active !== undefined || n < 2) return;
    const t = window.setInterval(() => {
      setIdx((i) => (i + 1) % n);
    }, interval);
    return () => window.clearInterval(t);
  }, [autoPlay, reduce, active, n, interval, setIdx]);

  const rows = [] as { i: number; d: number }[];
  if (n > 0) for (let d = -3; d <= 3; d++) rows.push({ i: (((idx + d) % n) + n) % n, d });

  return (
    <div
      {...a11y}
      {...rest}
      className={cn("relative shrink-0", className)}
      style={{ ...style, width: 120 * K, height: 190 * K, clipPath: `inset(${95 * K - 99.75}px 0)` }}
    >
      {rows.map(({ i, d }) => {
        const a = Math.abs(d);
        const y = Math.sign(-d) * Y[a] * K;
        const item = items[i];
        return (
          <motion.div
            key={i}
            className={cn(
              "absolute left-1/2 top-1/2 flex items-center justify-center gap-[0.625rem] whitespace-nowrap rounded-xl text-[1rem] font-medium",
              d === 0 ? "bg-[#2c2c2f] text-[#fafafa]" : "text-muted",
            )}
            style={{ width: 108, height: 38, marginLeft: -54, marginTop: -19, x: 0 }}
            initial={false}
            animate={{ y, scaleX: SCALE_X[a], scaleY: SCALE_Y[a] }}
            transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 22 }}
          >
            <motion.span
              className="flex size-[1.125rem] items-center justify-center text-[1.125rem]"
              initial={false}
              animate={{ opacity: ICON_ALPHA[a] }}
              transition={reduce ? { duration: 0 } : { duration: 0.3 }}
            >
              {item.icon}
            </motion.span>
            <motion.span initial={false} animate={{ opacity: ALPHA[a] }} transition={reduce ? { duration: 0 } : { duration: 0.3 }}>
              {item.label}
            </motion.span>
          </motion.div>
        );
      })}
    </div>
  );
}
