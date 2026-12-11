// Reuses: _parts (K, BlocksMark in the story). Satellites drift around a hub on circular paths.
import { useEffect, type ReactNode } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform, type MotionValue } from "motion/react";
import { cn } from "@/lib/cn";
import { K } from "../_parts";

export interface LogoClusterSatellite {
  /** Accessible name. */
  label: string;
  /** Mark rendered inside the bubble. */
  icon: ReactNode;
  /** Bubble diameter in CSS px. */
  size: number;
  /** Distance from the hub centre in CSS px. */
  orbit: number;
  /** Starting angle in degrees (0 = right, 90 = down). */
  angle: number;
}

export interface LogoClusterProps {
  /** Mark on the central hub. */
  hub: ReactNode;
  /** Bubbles floating around the hub (later items paint on top). */
  satellites: LogoClusterSatellite[];
  /** Hub diameter in CSS px. */
  hubSize?: number;
  /** Seconds for one full turn. `0` freezes the cluster. */
  period?: number;
  className?: string;
}

function Satellite({ s, turn, still }: { s: LogoClusterSatellite; turn: MotionValue<number>; still: boolean }) {
  const x = useTransform(turn, (t) => Math.cos(((s.angle + (still ? 0 : t)) * Math.PI) / 180) * s.orbit);
  const y = useTransform(turn, (t) => Math.sin(((s.angle + (still ? 0 : t)) * Math.PI) / 180) * s.orbit);
  return (
    <motion.div
      role="img"
      aria-label={s.label}
      className="absolute left-1/2 top-1/2 flex items-center justify-center rounded-full bg-[#252528] shadow-[0_0_0_1px_rgba(255,255,255,0.04),0_10px_24px_-6px_rgba(0,0,0,0.6)]"
      style={{ width: s.size, height: s.size, marginLeft: -s.size / 2, marginTop: -s.size / 2, x, y, fontSize: s.size * 0.52 }}
    >
      {s.icon}
    </motion.div>
  );
}

/** A large hub with brand bubbles of different sizes slowly orbiting it. */
export function LogoCluster({ hub, satellites, hubSize = 142 * K, period = 55, className }: LogoClusterProps) {
  const reduce = useReducedMotion();
  const turn = useMotionValue(0);
  const still = !!reduce || period <= 0;
  useEffect(() => {
    if (still) return;
    const c = animate(turn, 360, { duration: period, ease: "linear", repeat: Infinity });
    return () => c.stop();
  }, [still, period, turn]);
  const box = 290 * K;
  return (
    <div className={cn("relative shrink-0", className)} style={{ width: box, height: box }}>
      {satellites.map((s) => (
        <Satellite key={s.label} s={s} turn={turn} still={still} />
      ))}
      <div
        className="absolute left-1/2 top-1/2 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#2a2a2d] text-white shadow-[0_0_0_1px_rgba(255,255,255,0.05),0_16px_40px_-10px_rgba(0,0,0,0.7)]"
        style={{ width: hubSize, height: hubSize, fontSize: hubSize * 0.36 }}
      >
        {hub}
      </div>
    </div>
  );
}
