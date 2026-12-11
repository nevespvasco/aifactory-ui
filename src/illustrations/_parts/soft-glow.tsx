import type { CSSProperties } from "react";
import { cn } from "@/lib/cn";

export interface SoftGlowProps {
  /** Colours of the blurred ellipse, left to right. */
  colors?: string[];
  /** Blur radius in px. */
  blur?: number;
  /** Opacity of the glow (0-1). */
  opacity?: number;
  className?: string;
  style?: CSSProperties;
}

/** Blurred two-tone ellipse that sits behind a card as an under-glow. Position it with `className`/`style`. */
export function SoftGlow({ colors = ["#3a78d8", "#8a4fd0"], blur = 22, opacity = 0.35, className, style }: SoftGlowProps) {
  return (
    <span
      aria-hidden
      className={cn("pointer-events-none absolute rounded-full", className)}
      style={{ background: `linear-gradient(90deg, ${colors.join(", ")})`, filter: `blur(${blur}px)`, opacity, ...style }}
    />
  );
}
