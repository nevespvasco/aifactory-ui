// Reuses: _parts (LogoTile, BeamPath, K). Left apps feed a hub that fans out to the right apps.
import { useEffect, useId, useState, type ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { BeamPath, K, LogoTile } from "../_parts";

export interface IntegrationBeamApp {
  /** Accessible name. */
  label: string;
  /** Brand mark. */
  icon: ReactNode;
}

export interface IntegrationBeamProps {
  /** Apps on the left (top to bottom, up to 3). */
  left: IntegrationBeamApp[];
  /** Apps on the right (top to bottom, up to 3). */
  right: IntegrationBeamApp[];
  /** Mark on the hub tile. */
  hub: ReactNode;
  /** Text of the status pill while beams run. */
  syncingLabel?: string;
  /** Text of the status pill when idle. */
  connectedLabel?: string;
  /** Controlled state. Omit to alternate on its own when `autoPlay` is set. */
  status?: "syncing" | "connected";
  /** Alternate between syncing and connected on its own. */
  autoPlay?: boolean;
  /** Accent colour of the beams and the status dot. */
  accent?: string;
  className?: string;
}

const OX = 115;
const OY = 118;
const W = 570;
const H = 224;
const ROWS = [155, 232, 310];
const LX = 150;
const RX = 650;
const px = (n: number, o: number) => (n - o) * K;

const leftPath = (y: number) => `M${LX + 28} ${y}C${LX + 120} ${y} ${300} ${232} ${364} ${232}`;
const rightPath = (y: number) => `M${436} ${232}C${500} ${232} ${RX - 120} ${y} ${RX - 28} ${y}`;

/** Three apps on each side of a glowing hub; beams of light run along the wires while it syncs. */
export function IntegrationBeam({
  left, right, hub, syncingLabel = "Syncing...", connectedLabel = "6 connected", status, autoPlay = true, accent = "#5b7cff", className,
}: IntegrationBeamProps) {
  const reduce = useReducedMotion();
  const fit = useFitScale<HTMLDivElement>(W * K);
  const id = useId();
  const [own, setOwn] = useState<"syncing" | "connected">("syncing");
  useEffect(() => {
    if (!autoPlay || reduce || status) return;
    const t = window.setTimeout(() => setOwn((s) => (s === "syncing" ? "connected" : "syncing")), own === "syncing" ? 4800 : 3000);
    return () => window.clearTimeout(t);
  }, [autoPlay, reduce, status, own]);
  const cur = status ?? own;
  const syncing = cur === "syncing";
  const tile = (a: IntegrationBeamApp, x: number, y: number) => (
    <LogoTile
      key={`${x}-${y}`}
      role="img"
      aria-label={a.label}
      size={54 * K}
      radius={14}
      className="absolute"
      style={{ left: px(x - 27, OX), top: px(y - 27, OY) }}
    >
      {a.icon}
    </LogoTile>
  );
  return (
    <div ref={fit.ref} className={cn("relative shrink-0", className)} style={{ width: W * K, height: H * K, ...fit.style }}>
      <svg viewBox={`${OX} ${OY} ${W} ${H}`} className="absolute inset-0 size-full overflow-visible" aria-hidden>
        {left.slice(0, 3).map((_, i) => (
          <BeamPath key={`l${i}`} id={`${id}l${i}`} d={leftPath(ROWS[i])} colors={[accent, "#fff"]} still={!syncing} delay={i * 0.7} duration={1.1} rest={1.8} />
        ))}
        {right.slice(0, 3).map((_, i) => (
          <BeamPath key={`r${i}`} id={`${id}r${i}`} d={rightPath(ROWS[i])} colors={[accent, "#fff"]} still={!syncing} delay={0.35 + i * 0.7} duration={1.1} rest={1.8} />
        ))}
      </svg>
      {left.slice(0, 3).map((a, i) => tile(a, LX, ROWS[i]))}
      {right.slice(0, 3).map((a, i) => tile(a, RX, ROWS[i]))}
      <LogoTile
        size={72 * K}
        radius={20}
        className="absolute text-white transition-shadow duration-500 [&_svg]:size-[2.125rem]"
        style={{
          left: px(364, OX),
          top: px(196, OY),
          boxShadow: `0 0 0 1px ${accent}55, 0 0 ${syncing ? 22 : 8}px ${accent}66, inset 0 1px 0 rgba(255,255,255,0.06)`,
        }}
      >
        {hub}
      </LogoTile>
      <div
        role="status"
        className="absolute flex h-6 items-center gap-1.5 whitespace-nowrap rounded-full bg-[#1d1d20] px-3 text-[0.8125rem] text-fg-soft shadow-[0_0_0_1px_rgba(255,255,255,0.06)]"
        style={{ left: px(400, OX), top: px(279, OY), transform: "translateX(-50%)" }}
      >
        <span className="size-1.5 rounded-full" style={{ background: accent }} />
        {syncing ? syncingLabel : connectedLabel}
      </div>
    </div>
  );
}
