// Reuses: @/motion/animated-gradient (backdrop), _parts (K). An integration wheel feeding a data source pill.
import { useEffect, useRef, type HTMLAttributes, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { AnimatedGradient } from "@/motion/animated-gradient";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";
import { K } from "../_parts";

export interface IntegrationFlowItem {
  /** Name of the integration (subtitle of its pill). */
  name: string;
  /** Brand mark inside the circle. */
  icon: ReactNode;
}

export interface IntegrationFlowProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Integrations in wheel order, top to bottom. The wheel loops and advances downwards. */
  items: IntegrationFlowItem[];
  /** Title of every integration pill. */
  itemTitle?: string;
  /** Title of the source pill on the left. */
  sourceTitle: string;
  /** Subtitle of the source pill. */
  sourceSubtitle: string;
  /** Mark inside the source pill's circle. */
  sourceIcon: ReactNode;
  /** Index of the highlighted integration (controlled). */
  active?: number;
  /** Start index when uncontrolled. */
  defaultActive?: number;
  /** @deprecated Use `defaultActive`. */
  initialIndex?: number;
  /** Called when the highlighted integration changes (also when `autoPlay` advances it). */
  onActiveChange?: (index: number) => void;
  /** Advance on its own. */
  autoPlay?: boolean;
  /** Milliseconds between steps. */
  interval?: number;
  /** Gradient colours of the backdrop, darkest first. */
  colors?: string[];
  /** Accessible name. Without it the illustration is decorative (`aria-hidden`); with it the root is `role="img"`. */
  label?: string;
}

/** Slot layout of the wheel, relative to the highlighted pill (still px). */
const SLOT: Record<number, { x: number; y: number; o: number; glass: boolean }> = {
  [-2]: { x: 111, y: -250, o: 0.9, glass: false },
  [-1]: { x: 35, y: -125, o: 1, glass: true },
  0: { x: 0, y: 0, o: 1, glass: false },
  1: { x: 35, y: 123, o: 0.45, glass: true },
};
const CY = 232;
const wrap = (i: number, a: number, n: number) => {
  let d = (((i - a) % n) + n) % n;
  if (d > 1) d -= n;
  return Math.max(-2, d);
};

function Circle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "flex shrink-0 items-center justify-center rounded-full bg-white/15 text-[1.625rem] text-white shadow-[inset_0_0_0_1px_rgba(255,255,255,0.18)] [&_svg]:size-[2.125rem]",
        className,
      )}
      style={{ width: 52 * K, height: 52 * K }}
    >
      {children}
    </span>
  );
}

/** A looping wheel of API integrations that hand data to a source pill on the left. */
export function IntegrationFlow({
  items, itemTitle = "API Integration", sourceTitle, sourceSubtitle, sourceIcon, active, defaultActive, initialIndex, onActiveChange, autoPlay = true,
  interval = 4000, colors = ["#6f3d3e", "#b4564a", "#c9603f"], label, className, style, ...rest
}: IntegrationFlowProps) {
  const reduce = useReducedMotion();
  // Design width = content width of the stage it is drawn in (844 px at the 894 px reference).
  const fit = useFitScale<HTMLDivElement>(844);
  const [idx, setIdx] = useControllableState({ value: active, defaultValue: defaultActive ?? initialIndex ?? 2, onChange: onActiveChange });
  const n = items.length;
  const a11y = label !== undefined ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  const prev = useRef<Record<number, number>>({});

  useEffect(() => {
    if (!autoPlay || reduce || active !== undefined || n < 2) return;
    const t = window.setInterval(() => setIdx((i) => (((i - 1) % n) + n) % n), interval);
    return () => window.clearInterval(t);
  }, [autoPlay, reduce, active, n, interval, setIdx]);

  return (
    <div
      {...a11y}
      {...rest}
      ref={fit.ref}
      className={cn("relative -my-12 shrink-0 overflow-hidden rounded-[1.125rem] bg-[#1f1f21]", className)}
      style={{ ...style, width: 894, height: 520, ...fit.style }}
    >
      <AnimatedGradient colors={colors} speed={0.5} scale={0.9} warp={0.5} topFade={0} reveal={0} className="absolute inset-0" />
      <div
        aria-hidden
        className="absolute inset-x-0"
        style={{ bottom: 0, height: 245 * K, background: "linear-gradient(to bottom, rgba(31,31,33,0) 0%, rgba(31,31,33,0.3) 36%, rgba(31,31,33,0.8) 62%, #1f1f21 84%)" }}
      />
      <svg className="absolute inset-0" width={894} height={520} viewBox="0 0 800 465" aria-hidden>
        <path d="M542 20Q438 218 540 415" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth={1.4} strokeDasharray="6 7" strokeLinecap="round" />
      </svg>

      <div
        className="absolute flex items-center justify-end gap-3 rounded-full bg-black/45 pl-6 pr-[0.625rem] shadow-[0_10px_30px_-8px_rgba(0,0,0,0.5)] backdrop-blur-sm"
        style={{ left: 62 * K, top: (CY - 35) * K, width: 284 * K, height: 70 * K }}
      >
        <span className="min-w-0 text-right leading-tight">
          <span className="block text-[1.125rem] text-white">{sourceTitle}</span>
          <span className="block truncate text-[1rem] text-white/70">{sourceSubtitle}</span>
        </span>
        <Circle>{sourceIcon}</Circle>
      </div>

      <motion.span
        key={idx}
        aria-hidden
        className="absolute h-px origin-left bg-gradient-to-r from-transparent via-white to-white/0"
        style={{ left: 346 * K, top: CY * K, width: 108 * K }}
        initial={{ scaleX: 0, opacity: 0.9 }}
        animate={reduce ? { opacity: 0 } : { scaleX: [0, 1, 1], opacity: [0.9, 1, 0], x: [0, 0, 30] }}
        transition={{ duration: 1.1, ease: "easeOut" }}
      />

      {items.map((it, i) => {
        const d = wrap(i, idx, n);
        const s = SLOT[d] ?? SLOT[-2];
        const jump = prev.current[i] !== undefined && Math.abs(prev.current[i] - d) > 2;
        prev.current[i] = d;
        const w = d === -2 ? 210 : 218;
        return (
          <motion.div
            key={it.name}
            role="img"
            aria-label={`${itemTitle} ${it.name}`}
            className={cn(
              "absolute flex items-center gap-3 rounded-full pl-[0.625rem] text-white shadow-[0_10px_30px_-8px_rgba(0,0,0,0.5)] backdrop-blur-sm",
              s.glass ? "bg-white/15" : "bg-black/45",
            )}
            style={{ left: (454 + s.x) * K, top: (CY - 35) * K, width: w * K, height: 70 * K }}
            initial={false}
            animate={{ y: s.y * K, opacity: s.o, x: 0 }}
            transition={jump || reduce ? { duration: 0 } : { type: "spring", stiffness: 90, damping: 18 }}
          >
            <Circle>{it.icon}</Circle>
            <span className="min-w-0 leading-tight">
              <span className="block truncate text-[1.125rem]">{itemTitle}</span>
              <span className="block truncate text-[1rem] text-white/65">{it.name}</span>
            </span>
          </motion.div>
        );
      })}
    </div>
  );
}
