import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface GridBackgroundProps extends HTMLAttributes<HTMLDivElement> {
  /** Cell size in px. */
  cellSize?: number;
  /** Line colour. */
  lineColor?: string;
  /** Line thickness in px. */
  lineWidth?: number;
  /** Size of the visible area as a percentage of the box (ellipse radius); lines fade to nothing outside it. */
  fade?: number;
  /** Drift speed in px per second. `0` keeps the grid still. */
  speed?: number;
  /** Drift direction in degrees (0 = right, 90 = down). */
  angle?: number;
  /** Freeze the drift where it is. */
  paused?: boolean;
  /** Content layered above the grid. */
  children?: ReactNode;
}

/** A faint line grid that drifts slowly and fades out towards the edges. Fills its parent. */
export function GridBackground({
  cellSize = 48,
  lineColor = "rgb(255 255 255 / 0.05)",
  lineWidth = 1,
  fade = 70,
  speed = 12,
  angle = 45,
  paused = false,
  className,
  style,
  children,
  ...props
}: GridBackgroundProps) {
  const reduced = useReducedMotion();
  const still = reduced || speed === 0;
  const dx = Math.cos((angle * Math.PI) / 180) * cellSize;
  const dy = Math.sin((angle * Math.PI) / 180) * cellSize;
  const mask = `radial-gradient(ellipse ${fade}% ${fade}% at 50% 50%, #000 0%, transparent 100%)`;
  const grid: CSSProperties = {
    backgroundImage: `linear-gradient(to right, ${lineColor} ${lineWidth}px, transparent ${lineWidth}px), linear-gradient(to bottom, ${lineColor} ${lineWidth}px, transparent ${lineWidth}px)`,
    backgroundSize: `${cellSize}px ${cellSize}px`,
    maskImage: mask,
    WebkitMaskImage: mask,
    ["--gb-dx" as string]: `${dx}px`,
    ["--gb-dy" as string]: `${dy}px`,
    animation: still ? undefined : `gb-drift ${(cellSize / Math.max(speed, 0.01)).toFixed(2)}s linear infinite`,
    animationPlayState: paused ? "paused" : undefined,
  };
  return (
    <div className={cn("relative isolate overflow-hidden", className)} style={style} {...props}>
      <style>{`@keyframes gb-drift{to{background-position:var(--gb-dx) var(--gb-dy)}}`}</style>
      <div aria-hidden className="pointer-events-none absolute inset-0" style={grid} />
      {children && <div className="relative z-10 flex size-full flex-col items-center justify-center">{children}</div>}
    </div>
  );
}
