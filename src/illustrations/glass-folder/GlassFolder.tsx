import { useId, type HTMLAttributes } from "react";
import { motion, useReducedMotion } from "motion/react";
import { RimGlowShape } from "../_parts/rim-glow";
import { cn } from "@/lib/cn";

export interface GlassFolderProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "onDrag" | "onDragStart" | "onDragEnd" | "onAnimationStart" | "onAnimationEnd" | "style"> {
  /** Folder body colour (top, bottom). */
  body?: [string, string];
  /** Rim colour of the frosted front panel. */
  rim?: string;
  /** Colour of the blurred core of the front panel. */
  core?: string;
  /** Fill of the documents peeking out of the folder, left to right. */
  sheets?: [string, string, string];
  /** Whether the documents drift and the folder fades in on mount. */
  animated?: boolean;
  /** Accessible name. Without it the illustration is decorative (`aria-hidden`); with it the root is `role="img"`. */
  label?: string;
}

const back =
  "M0 12Q0 0 12 0H64Q72 0 77 5L83 11Q86 14 92 14H212Q224 14 224 26V175Q224 187 212 187H12Q0 187 0 175Z";

/**
 * A macOS-style folder whose front flap is frosted glass: dark documents peek out behind it.
 * Frosted fill is drawn by `_parts/rim-glow`.
 */
export function GlassFolder({
  body = ["#4aa6ea", "#3a8fd3"],
  rim = "#3f9be0",
  core = "#3f6c8c",
  sheets = ["#2b2c33", "#33343b", "#2a2b31"],
  animated = true,
  label,
  className,
  ...rest
}: GlassFolderProps) {
  const reduced = useReducedMotion();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const a11y = label !== undefined ? { role: "img", "aria-label": label } : { "aria-hidden": true as const };
  const live = animated && !reduced;
  const drift = (delay: number) =>
    live ? { animate: { y: [0, -2.5, 0] }, transition: { duration: 4, repeat: Infinity, ease: "easeInOut" as const, delay } } : {};
  return (
    <motion.div
      {...a11y}
      {...rest}
      className={cn("relative h-[11.6875rem] w-[14rem]", className)}
      initial={live ? { opacity: 0, y: 6 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      style={{ filter: "drop-shadow(0 7px 7px rgba(0,0,0,0.5))" }}
    >
      <svg viewBox="0 0 224 187" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id={`${uid}-body`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={body[0]} />
            <stop offset="1" stopColor={body[1]} />
          </linearGradient>
          <linearGradient id={`${uid}-floor`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2e86cc" stopOpacity="0" />
            <stop offset="1" stopColor="#2c86cd" stopOpacity="0.95" />
          </linearGradient>
        </defs>
        <path d={back} fill={`url(#${uid}-body)`} />
        <motion.rect x="21" y="26" width="62" height="60" rx="5" fill={sheets[0]} {...drift(0)} />
        <motion.rect x="58" y="21" width="108" height="70" rx="5" fill={sheets[1]} style={{ rotate: -1.5, originX: "50%", originY: "100%" }} {...drift(0.6)} />
        <motion.rect x="160" y="29" width="54" height="60" rx="4" fill={sheets[2]} style={{ rotate: 3, originX: "50%", originY: "100%" }} {...drift(1.2)} />
        <RimGlowShape
          d="M10 40H214Q224 40 224 50V177Q224 187 214 187H10Q0 187 0 177V50Q0 40 10 40Z"
          rim={rim}
          core={core}
          inset={11}
          blur={7}
        >
          <rect x="0" y="152" width="224" height="35" fill={`url(#${uid}-floor)`} />
        </RimGlowShape>
        <path d="M10.500 40.500H213.500Q223.500 40.500 223.500 50.500" fill="none" stroke="rgba(255,255,255,0.3)" />
      </svg>
    </motion.div>
  );
}
