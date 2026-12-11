import type { CSSProperties, HTMLAttributes } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface ShimmerLoaderProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  /** Label that shimmers, e.g. "Generating summary...". */
  text: string;
  /** Fixed width (px or CSS length). Omit to size to the text. */
  width?: number | string;
  /** Resting text colour. */
  baseColor?: string;
  /** Colour of the moving highlight. */
  highlightColor?: string;
  /** Seconds per sweep. */
  duration?: number;
  /** Freeze the sweep where it is. */
  paused?: boolean;
}

/** Text with a light band sweeping across it, for "working on it" labels. */
export function ShimmerLoader({
  text,
  width,
  baseColor = "var(--color-subtle)",
  highlightColor = "var(--color-fg)",
  duration = 2,
  paused = false,
  className,
  style,
  ...props
}: ShimmerLoaderProps) {
  const reduced = useReducedMotion();
  const css: CSSProperties = {
    width,
    color: baseColor,
    ...(reduced
      ? {}
      : {
          backgroundImage: `linear-gradient(100deg, transparent 38%, ${highlightColor} 50%, transparent 62%)`,
          backgroundSize: "300% 100%",
          backgroundRepeat: "no-repeat",
          WebkitBackgroundClip: "text",
          backgroundClip: "text",
          animation: `shimmer-text ${duration}s cubic-bezier(0.4,0,0.6,1) infinite`,
          animationPlayState: paused ? "paused" : undefined,
        }),
    ...style,
  };
  return (
    <span role="status" aria-label={text} className={cn("relative inline-block whitespace-nowrap", className)} {...props}>
      <style>{`@keyframes shimmer-text{from{background-position:100% 0}to{background-position:0% 0}}`}</style>
      <span aria-hidden className="inline-block" style={css}>
        {text}
      </span>
    </span>
  );
}

export interface ShimmerBlockProps extends HTMLAttributes<HTMLDivElement> {
  /** Seconds per sweep. */
  duration?: number;
  /** Freeze the sweep where it is. */
  paused?: boolean;
}

/** Placeholder shape (bar, circle, tile) with a soft highlight sweeping across. Size it with classes. */
export function ShimmerBlock({ duration = 1.6, paused = false, className, style, ...props }: ShimmerBlockProps) {
  const reduced = useReducedMotion();
  return (
    <div
      aria-hidden
      className={cn("bg-[#3c3b40]", className)}
      style={{
        ...(reduced
          ? {}
          : {
              backgroundImage: "linear-gradient(100deg, transparent 35%, rgb(255 255 255 / 0.05) 50%, transparent 65%)",
              backgroundSize: "300% 100%",
              backgroundRepeat: "no-repeat",
              animation: `shimmer-text ${duration}s linear infinite`,
              animationPlayState: paused ? "paused" : undefined,
            }),
        ...style,
      }}
      {...props}
    />
  );
}
