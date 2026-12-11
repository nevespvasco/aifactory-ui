import { motion, useReducedMotion } from "motion/react";

export interface BeamPathProps {
  /** SVG path data. */
  d: string;
  /** Unique id (gradient ids). */
  id: string;
  /** Base line colour. */
  stroke?: string;
  /** Highlight colours, tail to head. */
  colors?: [string, string];
  /** Seconds per sweep. */
  duration?: number;
  /** Delay before the sweep starts / repeats, in seconds. */
  delay?: number;
  /** Fraction (0-1) of the path covered by the streak. */
  length?: number;
  /** Disable the travelling streak. */
  still?: boolean;
  /** Run the streak from the path end to its start. */
  reverse?: boolean;
  /** Seconds the streak rests between sweeps. */
  rest?: number;
}

/** Faint path with a light streak that travels along it (SVG child). */
export function BeamPath({
  d, id, stroke = "rgba(255,255,255,0.1)", colors = ["#5b6cff", "#ffffff"], duration = 1.4, delay = 0,
  length = 0.14, still, reverse, rest = 1.6,
}: BeamPathProps) {
  const reduce = useReducedMotion();
  return (
    <g>
      <path d={d} fill="none" stroke={stroke} strokeWidth={1} />
      {!still && !reduce && (
        <motion.path
          d={d}
          pathLength={1}
          fill="none"
          stroke={colors[1]}
          strokeWidth={1.6}
          strokeLinecap="round"
          style={{ filter: `drop-shadow(0 0 3px ${colors[0]})`, strokeDasharray: `${length} 2` }}
          initial={{ strokeDashoffset: reverse ? -1 : length }}
          animate={{ strokeDashoffset: reverse ? length : -1 }}
          transition={{ duration, delay, ease: "easeInOut", repeat: Infinity, repeatDelay: rest }}
          data-beam={id}
        />
      )}
    </g>
  );
}
