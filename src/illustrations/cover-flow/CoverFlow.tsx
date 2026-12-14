import type { HTMLAttributes, KeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export interface CoverFlowItem {
  /** Name shown under the carousel. */
  name: string;
  /** Gradient start colour (hex). */
  from: string;
  /** Gradient end colour (hex). */
  to: string;
}

/** Translatable text of the carousel. */
export interface CoverFlowLabels {
  /** Accessible name of the carousel. */
  covers: string;
  /** Accessible name of the previous button. */
  previous: string;
  /** Accessible name of the next button. */
  next: string;
  /** Accessible name of a cover (suffix " (selected)" on the active one). */
  cover: (name: string, selected: boolean) => string;
  /** Accessible name of a dot. */
  show: (name: string) => string;
  /** Shown instead of the caption when there are no covers. */
  empty: string;
}

const defaultLabels: CoverFlowLabels = {
  covers: "Covers",
  previous: "Previous",
  next: "Next",
  cover: (name, selected) => `${name}${selected ? " (selected)" : ""}`,
  show: (name) => `Show ${name}`,
  empty: "No covers",
};

export interface CoverFlowProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "defaultValue"> {
  /** The covers, left to right. */
  items: CoverFlowItem[];
  /** Selected index (controlled). */
  activeIndex?: number;
  // api-audit-ignore default-only `defaultIndex` pairs with the long-standing `activeIndex` (kept for compatibility).
  /** Initially selected index when uncontrolled. */
  defaultIndex?: number;
  /** Called when the selection changes. */
  onActiveChange?: (index: number) => void;
  /** Overrides for the built-in text. */
  labels?: Partial<CoverFlowLabels>;
}

const CARD_W = 239.5;
const CARD_H = 321;
const TILT = 57;
const DEPTH = -360;
const FIRST_GAP = 215;
const STEP = 68.4;

function place(d: number) {
  if (d === 0) return { x: 0, z: 0, rotateY: 0 };
  const side = Math.sign(d);
  return { x: side * (FIRST_GAP + STEP * (Math.abs(d) - 1)), z: DEPTH, rotateY: -side * TILT };
}

const face = (c: CoverFlowItem) => `linear-gradient(168deg, ${c.from}, ${c.to})`;

/**
 * A 3D cover-flow carousel of gradient swatches with floor reflections, prev/next buttons and
 * dots. Arrow keys move the selection.
 */
export function CoverFlow({ items, activeIndex, defaultIndex = 0, onActiveChange, labels: labelOverrides, className, onKeyDown, style, ...rest }: CoverFlowProps) {
  const fit = useFitScale<HTMLDivElement>(894);
  const reduced = useReducedMotion();
  const labels = { ...defaultLabels, ...labelOverrides };
  const [active, setActive] = useControllableState({ value: activeIndex, defaultValue: defaultIndex, onChange: onActiveChange });
  const go = (i: number) => {
    if (items.length === 0) return;
    setActive(Math.min(items.length - 1, Math.max(0, i)));
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(e);
    if (e.defaultPrevented) return;
    if (e.key === "ArrowLeft") (e.preventDefault(), go(active - 1));
    if (e.key === "ArrowRight") (e.preventDefault(), go(active + 1));
  };
  const spring = reduced ? { duration: 0 } : { type: "spring" as const, stiffness: 150, damping: 24 };
  const current = items[active];

  return (
    <div
      role="group"
      aria-roledescription="carousel"
      aria-label={labels.covers}
      tabIndex={0}
      {...rest}
      ref={fit.ref}
      style={{ ...style, ...fit.style }}
      onKeyDown={onKey}
      className={cn(
        "relative h-[36.25rem] w-[55.875rem] overflow-hidden rounded-[1.125rem] border border-line bg-canvas outline-none focus-visible:ring-2 focus-visible:ring-accent/60",
        className,
      )}
    >
      <div className="absolute inset-x-0 top-[4.375rem]" style={{ height: CARD_H, perspective: 1450 }}>
        <div className="relative size-full" style={{ transformStyle: "preserve-3d" }}>
          {items.map((item, i) => {
            const d = i - active;
            const target = place(d);
            const side = d !== 0;
            return (
              <motion.button
                key={item.name + i}
                type="button"
                tabIndex={-1}
                aria-label={labels.cover(item.name, d === 0)}
                onClick={() => go(i)}
                className="absolute top-0 cursor-pointer border-0 bg-transparent p-0"
                style={{ left: "50%", marginLeft: -CARD_W / 2, width: CARD_W, height: CARD_H, transformStyle: "preserve-3d", zIndex: 100 - Math.abs(d) }}
                initial={false}
                animate={target}
                transition={spring}
              >
                <div className="absolute inset-0 overflow-hidden rounded-[0.875rem]" style={{ background: face(item), boxShadow: "0 1px 0 rgba(0,0,0,0.5)" }}>
                  <motion.div
                    className="absolute inset-0"
                    style={{ background: `linear-gradient(${d < 0 ? 90 : 270}deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.3) 100%), rgba(31,31,33,0.4)` }}
                    initial={false}
                    animate={{ opacity: side ? 1 : 0 }}
                    transition={spring}
                  />
                  {side && <div className="absolute inset-0 rounded-[0.875rem] ring-1 ring-inset ring-white/15" />}
                </div>
                <div
                  aria-hidden
                  className="pointer-events-none absolute inset-x-0 overflow-hidden"
                  style={{
                    top: CARD_H + 2,
                    height: 100,
                    opacity: side ? 0.55 : 0.4,
                    maskImage: "linear-gradient(to bottom, rgba(0,0,0,0.85), transparent)",
                    WebkitMaskImage: "linear-gradient(to bottom, rgba(0,0,0,0.85), transparent)",
                  }}
                >
                  <div className="absolute inset-x-0 top-0 rounded-[0.875rem]" style={{ height: CARD_H, background: face(item), transform: "scaleY(-1)", filter: `blur(1px) ${side ? "brightness(0.6)" : ""}` }} />
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        aria-label={labels.previous}
        disabled={active === 0}
        onClick={() => go(active - 1)}
        className="absolute left-[17.78125rem] top-[30.5625rem] grid size-8 place-items-center rounded-full border border-line-strong bg-canvas text-fg outline-none transition-colors hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent/70 disabled:opacity-35 disabled:hover:bg-canvas"
      >
        <ChevronLeft className="size-4" />
      </button>
      <button
        type="button"
        aria-label={labels.next}
        disabled={active === items.length - 1}
        onClick={() => go(active + 1)}
        className="absolute left-[36rem] top-[30.5625rem] grid size-8 place-items-center rounded-full border border-line-strong bg-canvas text-fg outline-none transition-colors hover:bg-raised focus-visible:ring-2 focus-visible:ring-accent/70 disabled:opacity-35 disabled:hover:bg-canvas"
      >
        <ChevronRight className="size-4" />
      </button>

      <div className="absolute inset-x-0 top-[30.4375rem] flex justify-center" aria-live="polite">
        <AnimatePresence mode="popLayout">
          <motion.div
            key={active}
            className="text-center"
            initial={reduced ? { opacity: 0 } : { opacity: 0, filter: "blur(8px)", y: 6 }}
            animate={{ opacity: 1, filter: "blur(0px)", y: 0 }}
            exit={reduced ? { opacity: 0 } : { opacity: 0, filter: "blur(8px)", y: -6 }}
            transition={{ duration: reduced ? 0 : 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            {current ? (
              <>
                <p className="text-[0.875rem] font-semibold leading-5 text-fg">{current.name}</p>
                <p className="text-[0.75rem] leading-[1.125rem] text-muted">
                  {current.from.toUpperCase()} <span className="text-[#909096] light:text-[#68686e]">→</span> {current.to.toUpperCase()}
                </p>
              </>
            ) : (
              <p className="text-[0.875rem] leading-5 text-muted">{labels.empty}</p>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="absolute inset-x-0 top-[34.1875rem] flex items-center justify-center gap-[0.71875rem]">
        {items.map((item, i) => (
          <button
            key={item.name + i}
            type="button"
            aria-label={labels.show(item.name)}
            aria-current={i === active}
            onClick={() => go(i)}
            className="grid h-3 place-items-center outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
          >
            <span className={cn("block h-1 rounded-full transition-all duration-300", i === active ? "w-3 bg-white" : "w-1 bg-[#46464a] hover:bg-[#6a6a6e]")} />
          </button>
        ))}
      </div>
    </div>
  );
}
