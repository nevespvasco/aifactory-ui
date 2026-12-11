import { useEffect, useId, useState, type ComponentType, type HTMLAttributes, type SVGProps } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";

export interface LayerStackItem {
  /** Row title. */
  title: string;
  /** Short label on the right of the row. */
  tag: string;
  /** Icon engraved on the layer while it is selected (any lucide-style icon component). */
  icon: ComponentType<SVGProps<SVGSVGElement> & { size?: number | string }>;
}

/** Translatable text of the stack. */
export interface LayerStackLabels {
  /** Accessible name of the row list. */
  layers: string;
}

const defaultLabels: LayerStackLabels = { layers: "Layers" };

export interface LayerStackProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "defaultValue"> {
  /** One layer and one row per item, top to bottom. */
  items: LayerStackItem[];
  /** Selected index (controlled). */
  activeIndex?: number;
  // api-audit-ignore default-only `defaultIndex` pairs with the long-standing `activeIndex` (kept for compatibility).
  /** Initially selected index when uncontrolled. */
  defaultIndex?: number;
  /** Called when a row is chosen or the autoplay advances. */
  onActiveChange?: (index: number) => void;
  /** Cycles through the rows on its own. */
  autoPlay?: boolean;
  /** Milliseconds between autoplay steps. */
  interval?: number;
  /** Accent colour of the selected layer and row. */
  accent?: string;
  /** Overrides for the built-in text. */
  labels?: Partial<LayerStackLabels>;
}

const W = 185;
const THICK = 8;
const SIDE = (W + 10) / Math.SQRT2;
const FACE_H = (SIDE * Math.SQRT2) / 2;
const BASE_GAP = 24.5;
/** Gap above a layer that sits 0, 1, 2... layers above the selected one (the stack spreads out around the selection). */
const ABOVE_GAPS = [53.5, 41.5, 32, 27];
/** Gap below the selected layer. */
const BELOW_GAP = 31.5;
const ROW_H = 48.6;

/** Top vertex of every layer for the given selected index (bottom layer is pinned). */
function layerTops(count: number, active: number) {
  const tops = new Array<number>(count);
  tops[count - 1] = 146;
  for (let i = count - 2; i >= 0; i--) {
    const gap = i + 1 <= active ? (ABOVE_GAPS[active - (i + 1)] ?? BASE_GAP) : i === active ? BELOW_GAP : BASE_GAP;
    tops[i] = tops[i + 1] - gap;
  }
  return tops;
}

/**
 * An isometric stack of slabs next to a list: choosing a row lifts that slab out of the stack
 * and spreads the others apart. Hand-drawn SVG, no 3D transforms.
 */
export function LayerStack({
  items,
  activeIndex,
  defaultIndex = 0,
  onActiveChange,
  autoPlay = true,
  interval = 2500,
  accent = "#6f8fff",
  labels: labelOverrides,
  className,
  style,
  ...rest
}: LayerStackProps) {
  const reduced = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(W + 55 + 231);
  const labels = { ...defaultLabels, ...labelOverrides };
  const [active, select] = useControllableState({ value: activeIndex, defaultValue: defaultIndex, onChange: onActiveChange });
  const [paused, setPaused] = useState(false);
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");

  useEffect(() => {
    if (!autoPlay || paused || activeIndex !== undefined || items.length < 2) return;
    const t = setTimeout(() => select((active + 1) % items.length), interval);
    return () => clearTimeout(t);
  }, [autoPlay, paused, active, interval, activeIndex, items.length, select]);

  const tops = layerTops(items.length, active);
  const ease = reduced ? { duration: 0 } : { duration: 0.65, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <div {...rest} ref={fit.ref} className={cn("flex items-center gap-[3.4375rem]", className)} style={{ ...style, ...fit.style }}>
      <svg viewBox={`0 0 ${W} 262`} width={W} height={262} className="shrink-0 overflow-visible" aria-hidden>
        <defs>
          <radialGradient id={`${uid}-glow`}>
            <stop offset="0" stopColor="#2f6bff" stopOpacity="0.32" />
            <stop offset="1" stopColor="#2f6bff" stopOpacity="0" />
          </radialGradient>
        </defs>
        {items.map((item, i) => ({ item, i })).reverse().map(({ item, i }) => {
          const on = i === active;
          const Icon = item.icon;
          const place = `translate(${W / 2} ${FACE_H / 2}) scale(1 0.5) rotate(45)`;
          return (
            <motion.g key={item.title} initial={{ y: tops[i] }} animate={{ y: tops[i] }} transition={ease}>
              <motion.ellipse
                cx={W / 2}
                cy={FACE_H + 14}
                rx={105}
                ry={34}
                fill={`url(#${uid}-glow)`}
                initial={false}
                animate={{ opacity: on ? 1 : 0 }}
                transition={ease}
              />
              <g transform={`translate(0 ${THICK}) ${place}`}>
                <rect x={-SIDE / 2} y={-SIDE / 2} width={SIDE} height={SIDE} rx={13} fill={on ? "#2f6bff" : "rgba(255,255,255,0.035)"} stroke={on ? "#2f6bff" : "rgba(255,255,255,0.1)"} strokeWidth={0.75} />
              </g>
              <g transform={place}>
                <rect
                  x={-SIDE / 2}
                  y={-SIDE / 2}
                  width={SIDE}
                  height={SIDE}
                  rx={13}
                  fill={on ? "rgba(29,43,87,0.94)" : i < active ? "rgba(255,255,255,0.03)" : "rgba(255,255,255,0.06)"}
                  stroke={on ? accent : "rgba(255,255,255,0.15)"}
                  strokeWidth={on ? 1.2 : 0.75}
                  style={{ transition: "fill .4s, stroke .4s" }}
                />
                <g style={{ opacity: on ? 1 : 0, transition: "opacity .4s" }}>
                  <Icon x={-11} y={-11} width={22} height={22} strokeWidth={1.4} stroke={accent} fill="none" />
                </g>
              </g>
            </motion.g>
          );
        })}
      </svg>
      <div
        role="group"
        aria-label={labels.layers}
        className="relative w-[14.4375rem] shrink-0 rounded-2xl bg-[#181819] p-[0.4375rem]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
      >
        <motion.div
          aria-hidden
          className="absolute inset-x-1.5 top-0 h-[3.125rem] rounded-xl bg-[#232325]"
          initial={false}
          animate={{ y: 6.3 + ROW_H * active }}
          transition={ease}
        />
        {items.map((item, i) => (
          <button
            key={item.title}
            type="button"
            aria-pressed={i === active}
            onClick={() => select(i)}
            className="relative flex h-[3.0375rem] w-full items-center justify-between rounded-xl px-[0.84375rem] text-left text-[0.79375rem] font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-accent/70"
            style={{ color: i === active ? accent : "#f1f1f3" }}
          >
            <span className="whitespace-nowrap">{item.title}</span>
            <span className="text-[0.7rem] font-normal text-[#8c8c91]">{item.tag}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
