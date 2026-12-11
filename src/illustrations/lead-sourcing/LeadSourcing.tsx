// Reuses: _parts (LogoTile, K). A source tile feeding a central tool, with empty slots waiting around it.
import type { ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { K, LogoTile } from "../_parts";

export interface LeadSourcingProps {
  /** Mark of the large centre tile. */
  center: ReactNode;
  /** Mark of the tile on the left. */
  left?: ReactNode;
  /** Mark of the tile on the right. */
  right?: ReactNode;
  /** Marks for the four corner slots (top-left, top-right, bottom-left, bottom-right). Empty slots stay blank. */
  corners?: [ReactNode?, ReactNode?, ReactNode?, ReactNode?];
  /** Colours of the glow beneath the centre tile (left, right). */
  glow?: [string, string];
  /** Breathe the glow. */
  pulse?: boolean;
  className?: string;
}

const OX = 220;
const OY = 97;
const px = (n: number, o: number) => (n - o) * K;
const SLOTS: [number, number][] = [[305, 138], [495, 138], [305, 325], [495, 325]];

/** Tiles on a row joined by thin wires; the four corner tiles are placeholders that can be filled. */
export function LeadSourcing({ center, left, right, corners = [], glow = ["#f4a46c", "#8b7cff"], pulse = true, className }: LeadSourcingProps) {
  const reduce = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(360 * K);
  const tile = (node: ReactNode, cx: number, cy: number, size: number, extra?: string) => (
    <LogoTile
      size={size * K}
      radius={size * K * 0.24}
      className={cn("absolute [&_svg]:size-[46%]", extra)}
      style={{ left: px(cx - size / 2, OX), top: px(cy - size / 2, OY) }}
    >
      {node}
    </LogoTile>
  );
  return (
    <div ref={fit.ref} className={cn("relative shrink-0", className)} style={{ width: 360 * K, height: 268 * K, ...fit.style }}>
      <svg viewBox={`${OX} ${OY} 360 268`} className="absolute inset-0 size-full" aria-hidden>
        <g fill="none" strokeWidth="1.5">
          <path d="M310 232H356M444 232H490" stroke="rgba(255,255,255,0.2)" />
          <path d="M222 232H240M560 232H617" stroke="rgba(255,255,255,0.05)" />
        </g>
      </svg>
      <motion.span
        aria-hidden
        className="pointer-events-none absolute rounded-full blur-[0.75rem]"
        style={{
          left: px(367, OX), top: px(274, OY), width: 66 * K, height: 20 * K,
          background: `linear-gradient(90deg, ${glow[0]}, ${glow[1]})`,
        }}
        animate={pulse && !reduce ? { opacity: [0.7, 0.95, 0.7] } : { opacity: 0.85 }}
        transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
      />
      {SLOTS.map(([x, y], i) => (
        <span key={i} className="contents">
          {tile(corners[i], x, y, 70, "!bg-none !bg-[#232326] !shadow-[0_0_0_1px_rgba(255,255,255,0.07),0_12px_18px_-6px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.03),inset_0_-6px_0_rgba(0,0,0,0.2)]")}
        </span>
      ))}
      {tile(left, 275, 232, 73, "!shadow-[0_0_0_1px_rgba(255,255,255,0.045),0_10px_18px_-4px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.08),inset_0_-6px_0_rgba(0,0,0,0.2)] [&_svg]:!size-[55%]")}
      {tile(right, 525, 232, 73, "!shadow-[0_0_0_1px_rgba(255,255,255,0.045),0_10px_18px_-4px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.08),inset_0_-6px_0_rgba(0,0,0,0.2)] [&_svg]:!size-[55%]")}
      {tile(center, 400, 232, 90, "z-10 !bg-[linear-gradient(180deg,#27262b,#222126)] !shadow-[0_14px_22px_-4px_rgba(0,0,0,0.75),inset_0_1px_0_rgba(255,255,255,0.07),inset_0_-1.5px_0_rgba(255,255,255,0.6)]")}
    </div>
  );
}
