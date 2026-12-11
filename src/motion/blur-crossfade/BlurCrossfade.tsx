import { useEffect, useState, type HTMLAttributes, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface BlurCrossfadeProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** One entry per slide. Only the active one is mounted. */
  items: ReactNode[];
  /** Controlled active index. */
  index?: number;
  /** Initial index when uncontrolled. */
  defaultIndex?: number;
  /** Called when autoplay advances. */
  onIndexChange?: (index: number) => void;
  /** Milliseconds between automatic advances. `0` disables autoplay. */
  interval?: number;
  /** Seconds for the whole crossfade. */
  duration?: number;
  /** Blur radius in px at the start of the entrance and end of the exit. */
  blur?: number;
  /** Vertical travel in px (positive enters from below). */
  distance?: number;
}

/** Cycles through `items` with a soft blur + fade between them. The container takes the size of the visible item. */
export function BlurCrossfade({
  items,
  index,
  defaultIndex = 0,
  onIndexChange,
  interval = 0,
  duration = 0.45,
  blur = 8,
  distance = 6,
  className,
  ...props
}: BlurCrossfadeProps) {
  const reduced = useReducedMotion();
  const [inner, setInner] = useState(defaultIndex);
  const active = (index ?? inner) % Math.max(items.length, 1);

  useEffect(() => {
    if (!interval || reduced || items.length < 2) return;
    const id = window.setInterval(() => {
      const next = (active + 1) % items.length;
      setInner(next);
      onIndexChange?.(next);
    }, interval);
    return () => window.clearInterval(id);
  }, [interval, reduced, items.length, active, onIndexChange]);

  const hidden = reduced ? { opacity: 0 } : { opacity: 0, filter: `blur(${blur}px)`, y: distance };
  const exit = reduced ? { opacity: 0 } : { opacity: 0, filter: `blur(${blur}px)`, y: -distance };
  return (
    <div className={cn("relative", className)} aria-live="polite" {...props}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div
          key={active}
          initial={hidden}
          animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
          exit={exit}
          transition={{ duration: reduced ? 0 : duration, ease: [0.22, 1, 0.36, 1] }}
        >
          {items[active]}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
