import type { CSSProperties, ReactNode } from "react";
import { HandCursor } from "./pointer-cursor";

export interface InspectBoxProps {
  /** Left/top/width/height in px, relative to the positioned parent. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Name chip above the box (e.g. "Header"). */
  label?: string;
  /** Size tag under the box (e.g. "W Fill 236px"). */
  size?: string;
  /** Left offset of the size tag inside the box (px). Defaults to the right edge. */
  sizeX?: number;
  /** Which end of the box the name chip sits on. */
  labelAlign?: "left" | "right";
  /** Padding badges (e.g. "10"). */
  padding?: string;
  style?: CSSProperties;
  children?: ReactNode;
}

const blue = "#2f6fe0";

/** Design-inspector selection: hatched padding band, name chip, spacing badges and a size tag. */
export function InspectBox({ x, y, w, h, label, labelAlign = "left", size, sizeX, padding = "10", style, children }: InspectBoxProps) {
  const hatch = `repeating-linear-gradient(135deg, ${blue}55 0 1px, transparent 1px 4px)`;
  return (
    <div aria-hidden className="pointer-events-none absolute" style={{ left: x, top: y, width: w, height: h, ...style }}>
      <div className="absolute inset-0 border border-[#2f6fe0]" />
      <div className="absolute inset-x-0 top-0 h-[0.625rem]" style={{ background: hatch }} />
      <div className="absolute inset-x-0 bottom-0 h-[0.625rem]" style={{ background: hatch }} />
      {label ? (
        <span className={`absolute -top-[1.1875rem] ${labelAlign === "right" ? "right-2" : "left-0"} flex h-4 items-center gap-1 rounded-[0.1875rem] bg-[#2f6fe0] px-1.5 text-[0.625rem] font-medium text-white`}>
          <span className="size-2 rounded-[0.125rem] border border-white/80" />
          {label}
        </span>
      ) : null}
      <span className="absolute -top-[0.4375rem] left-1/2 grid h-[0.8125rem] min-w-[1rem] place-items-center rounded-[0.1875rem] bg-[#2f6fe0] px-1 text-[0.5625rem] font-semibold text-white">{padding}</span>
      <span className="absolute top-1/2 -left-[0.5rem] grid h-[0.8125rem] min-w-[1rem] -translate-y-1/2 place-items-center rounded-[0.1875rem] bg-[#2f6fe0] px-1 text-[0.5625rem] font-semibold text-white">{padding}</span>
      {size ? <span style={sizeX === undefined ? { right: 32 } : { left: sizeX }} className="absolute top-full mt-0.5 rounded-[0.1875rem] bg-[#2f6fe0]/70 px-1.5 py-px text-[0.625rem] font-medium whitespace-nowrap text-white/80">{size}</span> : null}
      {children}
    </div>
  );
}

/** Dashed red alignment guide with a "0" badge. */
export function InspectGuide({ x, y, h }: { x: number; y: number; h: number }) {
  return (
    <div aria-hidden className="pointer-events-none absolute" style={{ left: x, top: y, height: h }}>
      <div className="h-full border-l border-dashed border-[#e0453a]" />
      <span className="absolute top-0 -left-[0.4375rem] grid h-[0.8125rem] min-w-[1rem] place-items-center rounded-[0.1875rem] bg-[#c8372d] text-[0.5625rem] font-semibold text-white">0</span>
    </div>
  );
}

/** Hand cursor positioned in the same coordinate space as `InspectBox`. */
export function InspectCursor({ x, y }: { x: number; y: number }) {
  return <HandCursor aria-hidden className="pointer-events-none absolute" style={{ left: x, top: y }} />;
}
