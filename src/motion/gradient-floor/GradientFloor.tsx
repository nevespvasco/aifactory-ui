import type { HTMLAttributes, ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface GradientFloorColors {
  /** Bright core along the bottom edge. */
  floor: string;
  /** Soft tint that wraps the floor. */
  haze: string;
  /** Cool blobs that wander across the floor. */
  cool: string;
  /** Warm blob that rises and falls in the middle. */
  warm: string;
  /** Wide band glowing above the floor. */
  band: string;
}

export const defaultFloorColors: GradientFloorColors = {
  floor: "#ffffff",
  haze: "#c4a8ff",
  cool: "#5b8def",
  warm: "#ff8a6b",
  band: "#b23a68",
};

export interface GradientFloorProps extends HTMLAttributes<HTMLDivElement> {
  /** Colour roles. Missing roles fall back to `defaultFloorColors`. */
  colors?: Partial<GradientFloorColors>;
  /** Seconds for one full loop of the blobs. */
  duration?: number;
  /** Background behind the glow. */
  background?: string;
  /** Freeze every layer on the loop's first frame (what `prefers-reduced-motion` already does). */
  paused?: boolean;
  /** Content layered above the glow. */
  children?: ReactNode;
}

/**
 * A dark panel lit from below: a bright floor with a warm blob that rises in the middle and cool blobs that drift
 * across it on a loop. Fills its parent, so give it a size and a radius.
 */
export function GradientFloor({ colors, duration = 3, background = "#111113", paused = false, className, style, children, ...props }: GradientFloorProps) {
  const reduced = useReducedMotion() || paused;
  const c = { ...defaultFloorColors, ...colors };
  // One shared loop; each layer animates opacity/scale on its own keyframe times (0..1 of the loop).
  const loop = (times: number[]) =>
    reduced ? { duration: 0 } : { duration, repeat: Infinity, ease: "linear" as const, times };
  const blob = "absolute bottom-0 origin-bottom";
  // Reduced motion freezes every layer on its first keyframe (the loop start).
  const kf = <T,>(v: T[]) => (reduced ? v[0] : v);
  const radial = (stops: string) => `radial-gradient(ellipse 50% 100% at 50% 100%, ${stops})`;
  const warmStops = `${c.floor} 0%, ${c.floor}dd 14%, ${c.warm} 34%, ${c.warm}ee 48%, ${c.warm}b0 64%, ${c.warm}55 82%, ${c.warm}00 100%`;
  const coolStops = `${c.cool} 0%, ${c.cool}ee 30%, ${c.cool}99 50%, ${c.cool}44 75%, ${c.cool}00 100%`;
  return (
    <div className={cn("relative isolate overflow-hidden", className)} style={{ background, ...style }} {...props}>
      <div aria-hidden className="pointer-events-none absolute inset-0">
        {/* wide magenta band above the floor */}
        <div
          className="absolute inset-x-[-10%] bottom-0 h-[56%]"
          style={{ background: radial(`${c.band} 0%, ${c.band}aa 45%, ${c.band}00 100%`).replace("50% 100% at 50% 100%", "62% 100% at 38% 100%"), filter: "blur(10px)" }}
        />
        {/* warm blob rising in the middle */}
        <motion.div
          className={blob}
          style={{ left: "50%", marginLeft: "-30%", width: "60%", height: "100%", background: radial(warmStops), filter: "blur(12px)" }}
          animate={{ opacity: kf([1, 0.35, 0, 0, 0, 0, 0.6, 0.85, 1, 0.9]), scaleY: kf([0.95, 0.6, 0.4, 0.4, 0.4, 0.4, 0.6, 0.8, 1, 0.9]) }}
          transition={loop([0, 0.08, 0.17, 0.25, 0.4, 0.5, 0.58, 0.67, 0.85, 1])}
        />
        {/* warm blob clipped at the left edge */}
        <motion.div
          className={blob}
          style={{ left: "0%", marginLeft: "-20%", width: "40%", height: "80%", background: radial(warmStops), filter: "blur(12px)" }}
          animate={{ opacity: kf([0, 0, 0.9, 1, 0.8, 0.3, 0, 0]) }}
          transition={loop([0, 0.25, 0.33, 0.42, 0.5, 0.58, 0.7, 1])}
        />
        {/* lavender floor */}
        <div
          className="absolute inset-x-0 bottom-0 h-[34%]"
          style={{ background: `linear-gradient(to top, ${c.haze} 0%, ${c.haze}f9 10%, ${c.haze}e7 20%, ${c.haze}ca 30%, ${c.haze}a7 40%, ${c.haze}80 50%, ${c.haze}58 60%, ${c.haze}34 70%, ${c.haze}18 80%, ${c.haze}06 90%, ${c.haze}00 100%)` }}
        />
        {/* bright core along the bottom edge, strongest in the middle */}
        <div
          className="absolute inset-x-0 bottom-0 h-[9%]"
          style={{ background: `linear-gradient(to top, ${c.floor}dd, ${c.floor}00)` }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[28%]"
          style={{ background: `radial-gradient(ellipse 32% 100% at 50% 100%, ${c.floor} 0%, ${c.floor}cc 35%, ${c.floor}00 100%)` }}
        />
        {/* cool blob, right side */}
        <motion.div
          className={blob}
          style={{ left: "80%", marginLeft: "-28%", width: "50%", height: "26%", background: radial(coolStops), filter: "blur(10px)" }}
          animate={{ opacity: kf([1, 0.9, 0.5, 0, 0, 0.5, 1]) }}
          transition={loop([0, 0.2, 0.3, 0.4, 0.75, 0.9, 1])}
        />
        {/* cool blob, left side */}
        <motion.div
          className={blob}
          style={{ left: "24%", marginLeft: "-28%", width: "50%", height: "26%", background: radial(coolStops), filter: "blur(10px)" }}
          animate={{ opacity: kf([0, 0, 0.9, 0.8, 0.5, 0]) }}
          transition={loop([0, 0.4, 0.5, 0.75, 0.92, 1])}
        />
      </div>
      {children && <div className="relative z-10 size-full">{children}</div>}
    </div>
  );
}
