import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface TabOverloadProps {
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
  className?: string;
}

const WIN_W = 340;
const WIN_H = 340;

const fadeMask =
  "linear-gradient(to right, #000 40%, transparent 68%), linear-gradient(to bottom, #000 62%, transparent 100%)";

function Skeleton() {
  return (
    <div className="absolute inset-x-1.5 bottom-0 top-[37px] overflow-hidden rounded-t-[10px] border border-b-0 border-white/[0.06] bg-[#202022]">
      <div className="absolute left-[13px] top-[19px] size-[47px] rounded-[10px] bg-[#2e2e31]" />
      <div className="absolute left-[75px] top-[22px] flex flex-col gap-[3.5px]">
        <i className="block h-[9px] w-[230px] rounded-[3px] bg-[#2c2c2f]" />
        <i className="block h-[9px] w-[230px] rounded-[3px] bg-[#2c2c2f]" />
        <i className="block h-[9px] w-[54px] rounded-[3px] bg-[#2c2c2f]" />
      </div>
      <div className="absolute left-[13px] top-[75px] flex flex-col gap-[3.5px]">
        <i className="block h-[9px] w-[300px] rounded-[3px] bg-[#2c2c2f]" />
        <i className="block h-[9px] w-[300px] rounded-[3px] bg-[#2c2c2f]" />
        <i className="block h-[9px] w-[85px] rounded-[3px] bg-[#2c2c2f]" />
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
  className,
}: TabOverloadProps) {
  const reduced = useReducedMotion();
  const total = stepX * (count - 1) + WIN_W;
  const height = WIN_H + stepY * (count - 1);
  return (
    <div role="img" aria-label="A pile of browser windows" className={cn("relative", className)} style={{ width: total, height }}>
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
            <div className="absolute left-[17px] top-[17px] flex gap-[6.5px]">
              {(front ? dots : ["#4d4d51", "#4d4d51", "#4d4d51"]).map((c, i) => (
                <i key={i} className="block size-[9px] rounded-full" style={{ background: c }} />
              ))}
            </div>
            <Skeleton />
          </motion.div>
        );
      })}
    </div>
  );
}
