// Reuses: _parts model marks (in the story). Vertical picker wheel that auto-advances.
import { useEffect, useState, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { K } from "../_parts";

export interface ModelWheelItem {
  /** Name shown in the row. */
  label: string;
  /** Brand mark shown before the name. */
  icon: ReactNode;
}

export interface ModelWheelProps {
  /** Rows of the wheel, in list order; the wheel loops. */
  items: ModelWheelItem[];
  /** Index of the highlighted row (controlled). Omit to let the wheel run on its own. */
  active?: number;
  /** Start the wheel on this row when uncontrolled. */
  initialIndex?: number;
  /** Advance on its own. */
  autoPlay?: boolean;
  /** Milliseconds each row stays highlighted. */
  interval?: number;
  /** Called when the highlighted row changes. */
  onActiveChange?: (index: number) => void;
  className?: string;
}

/** Offsets (still px) of rows from the centre row, and their look. */
const Y = [0, 37.5, 67.5, 91];
const SCALE = [1, 0.96, 0.8, 0.66];
const BLUR = [0, 0, 1, 2];
const ALPHA = [1, 0.58, 0.5, 0.22];
/** Brand marks stay brighter than their labels. */
const ICON_ALPHA = [1, 0.9, 0.42, 0.14];

/** A vertical wheel: the highlighted row sits in a pill, neighbours shrink and fade away. */
export function ModelWheel({ items, active, initialIndex = 0, autoPlay = true, interval = 2000, onActiveChange, className }: ModelWheelProps) {
  const reduce = useReducedMotion();
  const [own, setOwn] = useState(initialIndex);
  const idx = active ?? own;
  const n = items.length;

  useEffect(() => {
    if (!autoPlay || reduce || active !== undefined || n < 2) return;
    const t = window.setInterval(() => {
      setOwn((i) => (i + 1) % n);
    }, interval);
    return () => window.clearInterval(t);
  }, [autoPlay, reduce, active, n, interval]);

  useEffect(() => {
    onActiveChange?.(idx);
  }, [idx, onActiveChange]);

  const rows = [] as { i: number; d: number }[];
  for (let d = -3; d <= 3; d++) rows.push({ i: (((idx + d) % n) + n) % n, d });

  return (
    <div
      role="listbox"
      aria-label="Models"
      className={cn("relative shrink-0", className)}
      style={{ width: 120 * K, height: 190 * K }}
    >
      {rows.map(({ i, d }) => {
        const a = Math.abs(d);
        const y = Math.sign(-d) * Y[a] * K;
        const item = items[i];
        return (
          <motion.div
            key={i}
            role="option"
            aria-selected={d === 0}
            className={cn(
              "absolute left-1/2 top-1/2 flex items-center justify-center gap-2 whitespace-nowrap rounded-xl text-[1rem] font-medium",
              d === 0 ? "bg-[#2c2c2f] text-fg" : "text-muted",
            )}
            style={{ width: 108, height: 38, marginLeft: -54, marginTop: -19, x: 0 }}
            initial={false}
            animate={{ y, scale: SCALE[a], filter: `blur(${BLUR[a]}px)` }}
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
