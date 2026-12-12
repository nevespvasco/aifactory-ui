/** Small bits shared by the product screens: tinted tag, brand tile, round icon chip. */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

export type TagTone = "neutral" | "blue" | "pink" | "purple" | "yellow" | "green" | "red" | "orange";

const tones: Record<TagTone, string> = {
  neutral: "bg-[#323235] text-[#c4c4c8]",
  blue: "bg-[#22385c] text-[#6eaaf5]",
  pink: "bg-[#5b2745] text-[#f27fb9]",
  purple: "bg-[#3b2d57] text-[#b690ee]",
  yellow: "bg-[#54421a] text-[#f2c14a]",
  orange: "bg-[#573418] text-[#f2a24a]",
  green: "bg-[#1d4630] text-[#52c98b]",
  red: "bg-[#552624] text-[#f07d73]",
};

/** Small tinted label ("Planning", "Won"). */
export function ToneTag({ tone = "neutral", children, className }: { tone?: TagTone; children: ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-[1.375rem] items-center rounded-[0.3125rem] px-[0.4375rem] text-[0.8125rem] leading-none", tones[tone], className)}>
      {children}
    </span>
  );
}

/** Rounded square carrying a brand glyph; `bg` is the tile colour. */
export function BrandTile({ bg, size = 20, radius = 6, children, className }: { bg?: string; size?: number; radius?: number; children?: ReactNode; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn("inline-flex shrink-0 items-center justify-center text-white", className)}
      style={{ width: size, height: size, borderRadius: radius, background: bg, fontSize: size * 0.7 }}
    >
      {children}
    </span>
  );
}
