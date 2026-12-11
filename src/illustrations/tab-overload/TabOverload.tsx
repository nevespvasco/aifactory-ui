import type { HTMLAttributes } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";

export interface TabOverloadProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Number of browser windows in the pile. */
  count?: number;
  /** Colours of the three title-bar dots on the front window. */
  dots?: [string, string, string];
  /** Glow colours on the front window (left edge, top). */
  glow?: [string, string];
  /** Sideways step between windows in px. */
  stepX?: number;
  /** Vertical step between windows in px (each window sits this much higher than the one behind). */
  stepY?: number;
  /** Accessible name of the pile. Omit to keep it decorative (`aria-hidden`); set it to expose it as `role="img"`. */
  label?: string;
}

const WIN_W = 340;
const WIN_H = 340;

const fadeMask =
  "linear-gradient(to right, #000 40%, transparent 68%), linear-gradient(to bottom, #000 62%, transparent 100%)";

function Skeleton() {
  return (
    <div className="absolute inset-x-1.5 bottom-0 top-[2.3125rem] overflow-hidden rounded-t-[0.625rem] border border-b-0 border-white/[0.06] bg-[#202022]">
      <div className="absolute left-[0.8125rem] top-[1.1875rem] size-[2.9375rem] rounded-[0.625rem] bg-[#2e2e31]" />
      <div className="absolute left-[4.6875rem] top-[1.375rem] flex flex-col gap-[0.21875rem]">
        <i className="block h-[0.5625rem] w-[14.375rem] rounded-[0.1875rem] bg-[#2c2c2f]" />
        <i className="block h-[0.5625rem] w-[14.375rem] rounded-[0.1875rem] bg-[#2c2c2f]" />
        <i className="block h-[0.5625rem] w-[3.375rem] rounded-[0.1875rem] bg-[#2c2c2f]" />
      </div>
      <div className="absolute left-[0.8125rem] top-[4.6875rem] flex flex-col gap-[0.21875rem]">
        <i className="block h-[0.5625rem] w-[18.75rem] rounded-[0.1875rem] bg-[#2c2c2f]" />
        <i className="block h-[0.5625rem] w-[18.75rem] rounded-[0.1875rem] bg-[#2c2c2f]" />
        <i className="block h-[0.5625rem] w-[5.3125rem] rounded-[0.1875rem] bg-[#2c2c2f]" />
      </div>
    </div>
  );
}

/** A pile of staggered browser windows, the front one lit and the rest receding: "too many tabs". */
export function TabOverload({
  count = 3,
  dots = ["#ff6b5c", "#ffbd9c", "#9aa6ff"],
  glow = ["rgba(232,132,92,0.5)", "rgba(168,140,226,0.32)"],
  stepX = 148,
  stepY = 18.5,
  label,
  className,
  style,
  ...rest
}: TabOverloadProps) {
  const reduced = useReducedMotion();
  const total = stepX * (count - 1) + WIN_W;
  const height = WIN_H + stepY * (count - 1);
  const fit = useFitScale<HTMLDivElement>(total);
  return (
    <div {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} {...rest} ref={fit.ref} className={cn("relative", className)} style={{ width: total, height, ...style, ...fit.style }}>
      {Array.from({ length: count }, (_, k) => {
        const depth = count - 1 - k; // 0 = front
        const front = depth === 0;
        return (
          <motion.div
            key={k}
            aria-hidden
            className="absolute rounded-xl"
            style={{
              left: k * stepX,
              top: height - WIN_H - k * stepY,
              width: WIN_W,
              height: WIN_H,
              opacity: front ? 1 : Math.max(0.5, 0.94 - (depth - 1) * 0.12),
              border: "1px solid transparent",
              background: front
                ? "linear-gradient(#19191b,#19191b) padding-box, linear-gradient(180deg,#e6d6f6 0%,#f4b4a0 28%,rgba(244,180,160,0.55) 62%,rgba(255,255,255,0.06) 92%) border-box"
                : "linear-gradient(#19191b,#19191b) padding-box, linear-gradient(180deg,rgba(255,255,255,0.2),rgba(255,255,255,0.07)) border-box",
              boxShadow: front ? `-26px 6px 46px -6px ${glow[0]}, 0 -16px 34px -10px ${glow[1]}` : "none",
              WebkitMaskImage: fadeMask,
              maskImage: fadeMask,
              WebkitMaskComposite: "source-in",
              maskComposite: "intersect",
            }}
            animate={front && !reduced ? { opacity: [1, 0.92, 1] } : undefined}
            transition={{ duration: 4, repeat: Infinity, ease: "easeInOut" }}
          >
            <div className="absolute left-[1.0625rem] top-[1.0625rem] flex gap-[0.40625rem]">
              {(front ? dots : ["#4d4d51", "#4d4d51", "#4d4d51"]).map((c, i) => (
                <i key={i} className="block size-[0.5625rem] rounded-full" style={{ background: c }} />
              ))}
            </div>
            <Skeleton />
          </motion.div>
        );
      })}
    </div>
  );
}
