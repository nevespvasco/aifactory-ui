import type { CSSProperties, ReactNode, Ref } from "react";
import { cn } from "@/lib/cn";

export interface TiltedFadeProps {
  /** Width / height of the plane in px. */
  width: number;
  height: number;
  /** Perspective tilt in degrees. */
  rotateX?: number;
  rotateY?: number;
  rotateZ?: number;
  /** CSS mask applied to the plane (default: soft fade to all edges). */
  mask?: string;
  className?: string;
  style?: CSSProperties;
  /** Ref of the root (lets the illustrations shrink themselves with `useFitScale`). */
  ref?: Ref<HTMLDivElement>;
  children?: ReactNode;
}

const defaultMask = "radial-gradient(ellipse 62% 58% at 50% 50%, #000 40%, transparent 100%)";

/** A flat layout drawn on a tilted, edge-faded plane (the "inspected UI" backdrop of the inspect illustrations). */
export function TiltedFade({ width, height, rotateX = 6, rotateY = -10, rotateZ = 0, mask = defaultMask, className, style, ref, children }: TiltedFadeProps) {
  return (
    <div ref={ref} className={cn("relative", className)} style={{ width, height, perspective: 900, ...style }}>
      <div
        className="absolute inset-0"
        style={{
          transform: `rotateX(${rotateX}deg) rotateY(${rotateY}deg) rotateZ(${rotateZ}deg)`,
          transformOrigin: "50% 50%",
          maskImage: mask,
          WebkitMaskImage: mask,
        }}
      >
        {children}
      </div>
    </div>
  );
}
