// Reuses: _parts (BeamPath, brand/model marks, K). Hand-written SVG.
import { cloneElement, useId, type ReactElement, type ReactNode, type RefObject } from "react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { BeamPath, K } from "../_parts";

export interface ModelOrbitItem {
  /** Accessible name of the model. */
  label: string;
  /** Mark (an `<svg>` element; it is sized by the component). */
  icon: ReactElement<{
    x?: number;
    y?: number;
    width?: number;
    height?: number;
  }>;
}

export interface ModelOrbitProps {
  /** Models placed clockwise from the bottom slot (slot 01) around the ring. Up to 8. */
  models: ModelOrbitItem[];
  /** Mark of the central hub. */
  hub?: ReactNode;
  /** Accent colour of the beams and glow. */
  accent?: string;
  /** Disable the travelling light streaks. */
  still?: boolean;
  className?: string;
}

/** Ring slots (still-pixel coordinates, bottom first, clockwise) with a depth that dims the far side. */
const SLOTS = [
  { x: 400, y: 356, lx: 37, ly: -20, o: 1, w: 48, h: 30 },
  { x: 183, y: 316, lx: 35, ly: -19, o: 0.9, w: 42, h: 28 },
  { x: 93, y: 212, lx: 30, ly: -16, o: 0.75, w: 36, h: 28 },
  { x: 183, y: 107, lx: 24, ly: -13, o: 0.4, w: 30, h: 24 },
  { x: 400, y: 70, lx: 21, ly: -13, o: 0.28, w: 30, h: 22 },
  { x: 616, y: 107, lx: 24, ly: -13, o: 0.4, w: 30, h: 24 },
  { x: 706, y: 212, lx: 29, ly: -16, o: 0.75, w: 36, h: 28 },
  { x: 616, y: 316, lx: 35, ly: -19, o: 0.9, w: 42, h: 28 },
];
const HUB = { x: 400, y: 213 };

/** Wire from each slot to the hub; the right-hand slots mirror the left-hand ones. */
const CURVES = [
  "M400 346V226",
  "M195 304C215 245 300 208 386 212",
  "M111 207C200 182 320 180 384 207",
  "M203 100C290 92 365 125 388 200",
  "M400 78V200",
];
const wire = (i: number) =>
  i <= 4 ? { d: CURVES[i], mirror: false } : { d: CURVES[8 - i], mirror: true };

/** A perspective ring of model marks, each linked to a glowing hub by a curved beam. */
export function ModelOrbit({
  models,
  hub,
  accent = "#4a78ff",
  still,
  className,
}: ModelOrbitProps) {
  const id = useId();
  // The hook only constrains its element type for the parent lookup; the ref is attached to the root <svg>.
  const fit = useFitScale<HTMLElement>(690 * K);
  return (
    <svg
      ref={fit.ref as unknown as RefObject<SVGSVGElement>}
      style={fit.style}
      role="img"
      aria-label={`Models: ${models.map((m) => m.label).join(", ")}`}
      viewBox="60 40 690 350"
      width={690 * K}
      height={350 * K}
      className={cn("shrink-0 overflow-visible font-sans", className)}
    >
      <defs>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor={accent} stopOpacity=".28" />
          <stop offset="1" stopColor={accent} stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse
        cx={400}
        cy={212}
        rx={322}
        ry={147}
        fill="none"
        stroke="#252528"
        strokeWidth={24}
      />
      <ellipse
        cx={HUB.x}
        cy={HUB.y}
        rx={115}
        ry={58}
        fill={`url(#${id}-glow)`}
      />
      {[110, 62, 36].map((rx) => (
        <ellipse
          key={rx}
          cx={HUB.x}
          cy={HUB.y}
          rx={rx}
          ry={rx / 2}
          fill="none"
          stroke={accent}
          strokeOpacity={0.16}
        />
      ))}
      {models.slice(0, 8).map((m, i) => (
        <g
          key={m.label}
          transform={
            wire(i).mirror ? "translate(800 0) scale(-1 1)" : undefined
          }
        >
          <BeamPath
            id={`${id}-${i}`}
            d={wire(i).d}
            stroke={accent}
            colors={[accent, "#cfe0ff"]}
            duration={1.6}
            delay={i * 0.45}
            rest={2.4}
            still={still}
            length={0.18}
          />
        </g>
      ))}
      <ellipse
        cx={HUB.x}
        cy={HUB.y}
        rx={22}
        ry={16}
        fill="#141416"
        stroke={accent}
        strokeOpacity={0.25}
      />
      <g transform={`translate(${HUB.x - 7} ${HUB.y - 7})`} fill={accent}>
        {hub ?? (
          <>
            {[0, 1, 2].map((r) =>
              [0, 1].map((c) => (
                <rect
                  key={`${r}${c}`}
                  x={1 + c * 7}
                  y={r * 5 + 0.5}
                  width={4}
                  height={3.2}
                  rx={0.8}
                />
              )),
            )}
          </>
        )}
      </g>
      {models.slice(0, 8).map((m, i) => {
        const s = SLOTS[i];
        const isz = i === 0 ? 20 : 15;
        return (
          <g key={m.label} opacity={s.o}>
            <rect
              x={s.x - s.w / 2}
              y={s.y - s.h / 2}
              width={s.w}
              height={s.h}
              rx={8}
              fill={i === 0 ? "#222225" : "#1c1c1f"}
              stroke="#2e2e32"
            />
            {cloneElement(m.icon, {
              x: s.x - isz / 2,
              y: s.y - isz / 2,
              width: isz,
              height: isz,
            })}
            <text
              x={s.x + s.lx}
              y={s.y + s.ly}
              fontSize={i === 0 ? 11 : 9}
              fill="#7b7b82"
              textAnchor="middle"
            >
              {String(i + 1).padStart(2, "0")}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
