/** Minimal hand-drawn SVG flags (20x14) for the region lists. Keys are lower-case country names. */
import type { ReactNode } from "react";
import { cn } from "@/lib/cn";

const r = (x: number, y: number, w: number, h: number, fill: string) => <rect key={`${x}${y}${fill}`} x={x} y={y} width={w} height={h} fill={fill} />;
const hs = (cols: string[]) => cols.map((c, i) => r(0, (i * 14) / cols.length, 20, 14 / cols.length + 0.05, c));
const vs = (cols: string[]) => cols.map((c, i) => r((i * 20) / cols.length, 0, 20 / cols.length + 0.05, 14, c));

const FLAGS: Record<string, ReactNode> = {
  mexico: [...vs(["#1f8a52", "#f4f4f4", "#d52b3a"]), <circle key="c" cx="10" cy="7" r="1.6" fill="#8a6a3a" />],
  "united states": [...hs(["#c8323f", "#f4f4f4", "#c8323f", "#f4f4f4", "#c8323f", "#f4f4f4", "#c8323f"]), r(0, 0, 9, 7.6, "#3b4a8f")],
  argentina: [...hs(["#6fb4e8", "#f4f4f4", "#6fb4e8"]), <circle key="s" cx="10" cy="7" r="1.3" fill="#e9b73a" />],
  china: [r(0, 0, 20, 14, "#d3322b"), <circle key="s" cx="4" cy="4" r="2" fill="#f3d03e" />],
  india: [...hs(["#ee8a35", "#f4f4f4", "#2c9a50"]), <circle key="c" cx="10" cy="7" r="1.5" fill="none" stroke="#2f3f8f" strokeWidth=".6" />],
  spain: [...hs(["#c8323f", "#f1c545", "#f1c545", "#c8323f"]).slice(0, 0), r(0, 0, 20, 14, "#c8323f"), r(0, 3.5, 20, 7, "#f1c545")],
  germany: hs(["#2a2a2a", "#d52b2b", "#f1c545"]),
  "sri lanka": [r(0, 0, 20, 14, "#e9b73a"), r(1.5, 1.5, 4, 11, "#2b8a5a"), r(5.5, 1.5, 3.5, 11, "#e07a2a"), r(10, 1.5, 8.5, 11, "#8a2434")],
  thailand: [r(0, 0, 20, 14, "#c8323f"), r(0, 2.3, 20, 9.4, "#f4f4f4"), r(0, 4.7, 20, 4.7, "#2b3a7a")],
  brazil: [r(0, 0, 20, 14, "#2a9a55"), <path key="d" d="M10 2 18 7 10 12 2 7Z" fill="#f1d03e" />, <circle key="c" cx="10" cy="7" r="2.6" fill="#2b4a9a" />],
  switzerland: [r(0, 0, 20, 14, "#d52b3a"), r(8.8, 3, 2.4, 8, "#f4f4f4"), r(6, 5.8, 8, 2.4, "#f4f4f4")],
  "united kingdom": [r(0, 0, 20, 14, "#2b3a7a"), <path key="a" d="M0 0 20 14M20 0 0 14" stroke="#f4f4f4" strokeWidth="2.6" />, <path key="b" d="M0 0 20 14M20 0 0 14" stroke="#c8323f" strokeWidth=".9" />, r(8.3, 0, 3.4, 14, "#f4f4f4"), r(0, 5.3, 20, 3.4, "#f4f4f4"), r(9, 0, 2, 14, "#c8323f"), r(0, 6, 20, 2, "#c8323f")],
  france: vs(["#2b3a8f", "#f4f4f4", "#d52b3a"]),
  japan: [r(0, 0, 20, 14, "#f4f4f4"), <circle key="c" cx="10" cy="7" r="3.6" fill="#d5303a" />],
  canada: [...vs(["#d5303a", "#f4f4f4", "#d5303a"]).slice(0, 0), r(0, 0, 20, 14, "#f4f4f4"), r(0, 0, 5, 14, "#d5303a"), r(15, 0, 5, 14, "#d5303a"), <circle key="c" cx="10" cy="7" r="2.4" fill="#d5303a" />],
};

/** Small flag. Unknown countries render a neutral tile. */
export function Flag({ country, className }: { country: string; className?: string }) {
  return (
    <svg viewBox="0 0 20 14" className={cn("h-[0.75rem] w-[1.0625rem] shrink-0 rounded-[0.125rem]", className)} aria-hidden>
      {FLAGS[country.toLowerCase()] ?? r(0, 0, 20, 14, "#3a3a3d")}
    </svg>
  );
}
