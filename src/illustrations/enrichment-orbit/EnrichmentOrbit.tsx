// Reuses: _parts (LogoTile, SlashMark, CrossDots). Hand-written SVG; no extra dependencies.
import { useId, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { LogoTile, SlashMark, K } from "../_parts";

export interface EnrichmentOrbitProps {
  /** Mark shown on the centre tile. */
  logo?: ReactNode;
  /** Glyphs on the orbiting nodes, one per node. Defaults to three placeholder glyphs. */
  nodes?: ReactNode[];
  /** Seconds for one full revolution. `0` freezes the orbit. */
  period?: number;
  /** Gradient colours of the sweeping arcs, start to end. */
  arcColors?: [string, string, string];
  className?: string;
}

const OUTER = 111 * K;
const INNER = 78 * K;
const NODE = 48 * K;
const BOX = (111 + 30) * 2 * K;

/** Plus-shaped glyph on the default orbit nodes (rounded arms around a hollow centre). */
function NodeGlyph() {
  return (
    <svg viewBox="0 0 16 16" fill="none" aria-hidden>
      <path d="M8 4v8M4 8h8" stroke="currentColor" strokeWidth="4.6" strokeLinecap="round" />
      <circle cx="8" cy="8" r="1.5" fill="#27262a" />
    </svg>
  );
}

const arc = (r: number, a0: number, a1: number, c: number) => {
  const p = (a: number) => [c + r * Math.cos((a * Math.PI) / 180), c + r * Math.sin((a * Math.PI) / 180)];
  const [x0, y0] = p(a0);
  const [x1, y1] = p(a1);
  return `M${x0} ${y0}A${r} ${r} 0 0 1 ${x1} ${y1}`;
};

/** A centre tile surrounded by two rings; nodes orbit the outer ring while light arcs sweep both rings. */
export function EnrichmentOrbit({
  logo = <SlashMark />,
  nodes = [<NodeGlyph key="a" />, <NodeGlyph key="b" />, <NodeGlyph key="c" />],
  period = 20,
  arcColors = ["#f2a27c", "#a58bff", "#7c9bff"],
  className,
}: EnrichmentOrbitProps) {
  const reduce = useReducedMotion();
  // Spinning arms sweep a square of the diagonal, so that is the width the artwork needs.
  const fit = useFitScale<HTMLDivElement>(Math.ceil(BOX * Math.SQRT2));
  const id = useId();
  const spin = period > 0 && !reduce;
  const c = BOX / 2;
  const turn = (from: number, dir = 1) => ({
    initial: { rotate: from },
    animate: { rotate: spin ? from + 360 * dir : from },
    transition: { duration: period || 1, ease: "linear" as const, repeat: Infinity },
  });
  return (
    <div ref={fit.ref} className={cn("relative shrink-0", className)} style={{ width: BOX, height: BOX, ...fit.style }}>
      <svg width={BOX} height={BOX} viewBox={`0 0 ${BOX} ${BOX}`} className="absolute inset-0" aria-hidden>
        <defs>
          <linearGradient id={`${id}-g`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor={arcColors[0]} stopOpacity=".5" />
            <stop offset=".4" stopColor={arcColors[1]} />
            <stop offset="1" stopColor={arcColors[2]} stopOpacity=".25" />
          </linearGradient>
        </defs>
        <circle cx={c} cy={c} r={OUTER} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={1.5} />
        <circle cx={c} cy={c} r={INNER} fill="none" stroke="rgba(255,255,255,0.15)" strokeWidth={1.5} />
      </svg>
      <motion.svg width={BOX} height={BOX} viewBox={`0 0 ${BOX} ${BOX}`} className="absolute inset-0" aria-hidden {...turn(0)}>
        <path d={arc(OUTER, -80, -5, c)} fill="none" stroke={`url(#${id}-g)`} strokeWidth={1.6} strokeLinecap="round" />
      </motion.svg>
      <motion.svg width={BOX} height={BOX} viewBox={`0 0 ${BOX} ${BOX}`} className="absolute inset-0" aria-hidden {...turn(0, -1)}>
        <path d={arc(INNER, -140, -50, c)} fill="none" stroke={`url(#${id}-g)`} strokeWidth={1.6} strokeLinecap="round" />
      </motion.svg>
      <LogoTile
        size={80}
        radius={20}
        className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-fg [&_svg]:size-[2.6875rem]"
      >
        {logo}
      </LogoTile>
      {nodes.map((node, i) => (
        <motion.div
          key={i}
          className="absolute inset-0"
          {...turn((360 / nodes.length) * i)}
        >
          <motion.div
            className="absolute left-1/2 flex items-center justify-center rounded-full bg-[#27262a] text-[#8a8a8f] shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_4px_0_0_#161518,0_8px_14px_-2px_rgba(0,0,0,0.6)] [&_svg]:size-[1.375rem]"
            {...turn((360 / nodes.length) * -i, -1)}
            style={{ width: NODE, height: NODE, top: c - OUTER - NODE / 2, marginLeft: -NODE / 2 }}
          >
            {node}
          </motion.div>
        </motion.div>
      ))}
    </div>
  );
}
