import { motion, useReducedMotion } from "motion/react";
import { RimGlowShape } from "../_parts/rim-glow";
import { cn } from "@/lib/cn";

export interface SideFolderProps {
  /** Colour of the folder back (top, bottom). */
  body?: [string, string];
  /** Rim colour of the frosted front flap. */
  rim?: string;
  /** Colour of the blurred core of the front flap. */
  core?: string;
  /** Soft glow around the folder. */
  glow?: string;
  /** Whether the folder fades in and breathes. */
  animated?: boolean;
  className?: string;
}

const front =
  "M10 1H144Q154 1 154 11V150Q154 160 164 166Q179 172 179 186V235Q179 245 169 245H10Q1 245 1 235V11Q1 1 10 1Z";

/** An upright folder seen from the side: glassy blue flap in front of a stack of white sheets. */
export function SideFolder({
  body = ["#63bfee", "#4ca6e0"],
  rim = "#52b2ea",
  core = "#b4dbf0",
  glow = "rgba(90,185,255,0.28)",
  animated = true,
  className,
}: SideFolderProps) {
  const reduced = useReducedMotion();
  const live = animated && !reduced;
  return (
    <motion.div
      role="img"
      aria-label="Folder"
      className={cn("relative h-[15.375rem] w-[13rem]", className)}
      initial={live ? { opacity: 0, scale: 0.97 } : false}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
      style={{ filter: `drop-shadow(0 0 13px ${glow})` }}
    >
      <svg viewBox="0 0 208 246" className="absolute inset-0 size-full overflow-visible" aria-hidden>
        <defs>
          <linearGradient id="sf-body" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={body[0]} />
            <stop offset="1" stopColor={body[1]} />
          </linearGradient>
          <linearGradient id="sf-sheet" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="1" stopColor="#e9eff8" />
          </linearGradient>
          <linearGradient id="sf-floor" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#3b8fc9" stopOpacity="0" />
            <stop offset="1" stopColor="#3a8ac4" stopOpacity="0.8" />
          </linearGradient>
        </defs>
        <rect x="60" y="9" width="147" height="228" rx="11" fill="url(#sf-body)" />
        <rect x="150" y="28" width="52" height="186" rx="8" fill="#dde6f3" />
        <rect x="153" y="24" width="47" height="192" rx="8" fill="#eef3fa" />
        <rect x="155" y="26" width="45" height="186" rx="8" fill="url(#sf-sheet)" />
        <RimGlowShape d={front} rim={rim} core={core} inset={19} blur={13}>
          <motion.rect
            x="0"
            y="195"
            width="190"
            height="52"
            fill="url(#sf-floor)"
            animate={live ? { opacity: [1, 0.55, 1] } : undefined}
            transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}
          />
        </RimGlowShape>
        <path d={front} fill="none" stroke="rgba(255,255,255,0.35)" />
      </svg>
    </motion.div>
  );
}
