import type { CSSProperties, HTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

/** Pixels per measured still-pixel: the stills are 800px wide for an 894px stage. */
export const K = 894 / 800;

export interface LogoTileProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Edge length in CSS px. */
  size?: number;
  /** Corner radius in CSS px. Use `size` for a circle. */
  radius?: number;
  /** Glyph shown inside the tile. */
  children?: ReactNode;
  /** Optional glow colour shown below the tile. */
  glow?: string;
  style?: CSSProperties;
}

/** Raised dark rounded tile that carries a logo. Shared by the integration / lead illustrations. */
export function LogoTile({ size = 56, radius = 16, glow, className, style, children, ...props }: LogoTileProps) {
  return (
    <div
      className={cn(
        "relative flex shrink-0 items-center justify-center bg-[linear-gradient(180deg,#252429,#212025)] text-fg " +
          "shadow-[0_0_0_1px_rgba(255,255,255,0.045),0_10px_18px_-4px_rgba(0,0,0,0.7),inset_0_1px_0_rgba(255,255,255,0.08)]",
        className,
      )}
      style={{ width: size, height: size, borderRadius: radius, fontSize: size * 0.46, ...style }}
      {...props}
    >
      {glow && (
        <span
          aria-hidden
          className="pointer-events-none absolute left-1/2 top-full h-4 w-3/4 -translate-x-1/2 -translate-y-1 rounded-full opacity-60 blur-[0.625rem]"
          style={{ background: glow }}
        />
      )}
      {children}
    </div>
  );
}
