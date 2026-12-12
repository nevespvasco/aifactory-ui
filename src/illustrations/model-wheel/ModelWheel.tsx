// Reuses: _parts model marks (in the story). Vertical picker wheel that auto-advances.
import { useCallback, useEffect, useRef, type FocusEvent, type HTMLAttributes, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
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
  /**
   * Let people roll the wheel: mouse wheel or trackpad (one row per notch), dragging, and the arrow, Page and Home/End keys.
   * Off by default, because the wheel then captures the page scroll while the pointer is over it. The root becomes a focusable
   * vertical `slider` (it needs `label` as its name), and `autoPlay` pauses while the pointer or focus is on the wheel.
   */
  interactive?: boolean;
  /** Accessible name. Without it the illustration is decorative (`aria-hidden`); with it the root is `role="img"` (`role="slider"` when `interactive`). */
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

/** Wheel delta (px) that rolls one row; a mouse notch (100) always does. */
const WHEEL_STEP = 50;
/** Shortest time between two wheel steps, so a trackpad flick does not spin the list. */
const WHEEL_GAP = 70;
/** Drag distance (px) that rolls one row. */
const DRAG_STEP = Y[1] * K;

/** A vertical wheel: the highlighted row sits in a pill, neighbours shrink and fade away. */
export function ModelWheel({
  items,
  active,
  defaultActive,
  initialIndex,
  autoPlay = true,
  interval = 2000,
  onActiveChange,
  interactive = false,
  label,
  className,
  style,
  onKeyDown,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPointerCancel,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  ...rest
}: ModelWheelProps) {
  const reduce = useReducedMotion();
  const [idx, setIdx] = useControllableState({ value: active, defaultValue: defaultActive ?? initialIndex ?? 0, onChange: onActiveChange });
  const n = items.length;
  const a11y = interactive
    ? { role: "slider", "aria-label": label, "aria-orientation": "vertical" as const, "aria-valuemin": 0, "aria-valuemax": Math.max(0, n - 1), "aria-valuenow": idx, "aria-valuetext": items[idx]?.label, tabIndex: 0 }
    : label !== undefined
      ? { role: "img", "aria-label": label }
      : { "aria-hidden": true as const };

  const ref = useRef<HTMLDivElement>(null);
  /** Pointer or focus is on the wheel: the auto-advance waits. */
  const holding = useRef({ hover: false, focus: false });
  const drag = useRef<{ y: number } | null>(null);
  const roll = useCallback(
    (by: number) => {
      if (n > 1) setIdx((i) => (((i + by) % n) + n) % n);
    },
    [n, setIdx],
  );

  useEffect(() => {
    if (!autoPlay || reduce || active !== undefined || n < 2) return;
    const t = window.setInterval(() => {
      if (interactive && (holding.current.hover || holding.current.focus || drag.current)) return;
      setIdx((i) => (i + 1) % n);
    }, interval);
    return () => window.clearInterval(t);
  }, [autoPlay, reduce, active, n, interval, interactive, setIdx]);

  // Mouse wheel / trackpad. Native listener: React's `onWheel` is passive and could not keep the page from scrolling.
  useEffect(() => {
    const el = ref.current;
    if (!interactive || !el || n < 2) return;
    let acc = 0;
    let last = 0;
    let idle = 0;
    const onWheel = (e: WheelEvent) => {
      const dy = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 120 : e.deltaY;
      if (!dy || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
      e.preventDefault();
      acc += dy;
      window.clearTimeout(idle);
      idle = window.setTimeout(() => (acc = 0), 160);
      const now = performance.now();
      if (Math.abs(acc) >= WHEEL_STEP && now - last >= WHEEL_GAP) {
        roll(acc > 0 ? 1 : -1);
        acc = 0;
        last = now;
      }
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.clearTimeout(idle);
    };
  }, [interactive, n, roll]);

  const handlers = interactive
    ? {
        onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => {
          onKeyDown?.(e);
          if (e.defaultPrevented || n < 2) return;
          const by = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.key];
          if (by) roll(by);
          else if (e.key === "Home") setIdx(0);
          else if (e.key === "End") setIdx(n - 1);
          else return;
          e.preventDefault();
        },
        onPointerDown: (e: PointerEvent<HTMLDivElement>) => {
          onPointerDown?.(e);
          if (e.button !== 0 || n < 2) return;
          drag.current = { y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        },
        onPointerMove: (e: PointerEvent<HTMLDivElement>) => {
          onPointerMove?.(e);
          const d = drag.current;
          if (!d) return;
          // The list follows the pointer: dragging up brings the next row to the centre.
          let moved = e.clientY - d.y;
          while (Math.abs(moved) >= DRAG_STEP) {
            roll(moved < 0 ? 1 : -1);
            d.y += Math.sign(moved) * DRAG_STEP;
            moved = e.clientY - d.y;
          }
        },
        onPointerUp: (e: PointerEvent<HTMLDivElement>) => {
          onPointerUp?.(e);
          drag.current = null;
        },
        onPointerCancel: (e: PointerEvent<HTMLDivElement>) => {
          onPointerCancel?.(e);
          drag.current = null;
        },
        onPointerEnter: (e: PointerEvent<HTMLDivElement>) => {
          onPointerEnter?.(e);
          holding.current.hover = true;
        },
        onPointerLeave: (e: PointerEvent<HTMLDivElement>) => {
          onPointerLeave?.(e);
          holding.current.hover = false;
        },
        onFocus: (e: FocusEvent<HTMLDivElement>) => {
          onFocus?.(e);
          holding.current.focus = true;
        },
        onBlur: (e: FocusEvent<HTMLDivElement>) => {
          onBlur?.(e);
          holding.current.focus = false;
        },
      }
    : { onKeyDown, onPointerDown, onPointerMove, onPointerUp, onPointerCancel, onPointerEnter, onPointerLeave, onFocus, onBlur };

  const rows = [] as { i: number; d: number }[];
  if (n > 0) for (let d = -3; d <= 3; d++) rows.push({ i: (((idx + d) % n) + n) % n, d });

  return (
    <div
      {...a11y}
      {...rest}
      {...handlers}
      ref={ref}
      className={cn(
        "relative shrink-0",
        interactive && "cursor-grab touch-none select-none active:cursor-grabbing focus-visible:outline-offset-[-0.125rem]",
        className,
      )}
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
            {/* Rows turning away are pure decoration: their name is generated content, so only the highlighted row is text. */}
            <motion.span
              initial={false}
              animate={{ opacity: ALPHA[a] }}
              transition={reduce ? { duration: 0 } : { duration: 0.3 }}
              data-label={d === 0 ? undefined : item.label}
              className={d === 0 ? undefined : "before:content-[attr(data-label)]"}
            >
              {d === 0 ? item.label : null}
            </motion.span>
          </motion.div>
        );
      })}
    </div>
  );
}
