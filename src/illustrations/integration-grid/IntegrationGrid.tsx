// Reuses: _parts (LogoTile, K). Centred rows of app tiles with one featured hub tile.
import { motion, useReducedMotion } from "motion/react";
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { K, LogoTile } from "../_parts";

export interface IntegrationGridItem {
  /** Accessible name. */
  label: string;
  /** Brand mark. */
  icon: ReactNode;
  /** Render as the larger, lighter hub tile. */
  featured?: boolean;
}

export interface IntegrationGridProps {
  /** Rows of tiles; each row is centred on its own. */
  rows: IntegrationGridItem[][];
  /** Tile edge in CSS px. */
  tileSize?: number;
  /** Gap between tiles in CSS px. */
  gap?: number;
  /** Pulse the featured tile. */
  pulse?: boolean;
  className?: string;
}

/** Rows of dim app tiles around a featured tile, like an integrations directory. */
export function IntegrationGrid({ rows, tileSize = 64 * K, gap = 8 * K, pulse = true, className }: IntegrationGridProps) {
  const reduce = useReducedMotion();
  // Widest row (every tile slot is `tileSize` wide) is the width the artwork is drawn at.
  const designWidth = Math.max(1, ...rows.map((r) => r.length * tileSize + Math.max(0, r.length - 1) * gap));
  const fit = useFitScale<HTMLDivElement>(designWidth);
  return (
    <div ref={fit.ref} className={cn("flex shrink-0 flex-col items-center", className)} style={{ gap, ...fit.style }}>
      {rows.map((row, r) => (
        <div key={r} className="flex items-center" style={{ gap }}>
          {row.map((it) => {
            const size = it.featured ? 75 * K : tileSize;
            return (
              <motion.div
                key={it.label}
                className={cn("flex items-center justify-center", it.featured ? "z-10" : "")}
                style={{ width: tileSize, height: tileSize }}
                animate={it.featured && pulse && !reduce ? { scale: [1, 1.03, 1] } : undefined}
                transition={{ duration: 3, repeat: Infinity, ease: "easeInOut" }}
              >
                <LogoTile
                  role="img"
                  aria-label={it.label}
                  size={size}
                  radius={it.featured ? 18 : 14}
                  className={cn(
                    "shrink-0 transition-colors duration-200",
                    it.featured
                      ? "!bg-[#2a2a2d] !bg-none text-white [&_svg]:size-[2.375rem]"
                      : "!bg-none bg-[#1b1b1d] shadow-[0_0_0_1px_rgba(255,255,255,0.04)] hover:bg-[#232326] [&_svg]:size-[1.75rem]",
                  )}
                >
                  {it.icon}
                </LogoTile>
              </motion.div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
