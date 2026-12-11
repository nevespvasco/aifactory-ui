// Reuses: _parts/map (TracedOutline, RegionSelect). World map with silhouettes simplified from the recording (geometry.ts).
import { useId, useState } from "react";
import { cn } from "@/lib/cn";
import { RegionSelect, TracedOutline, type RegionOption } from "../_parts";
import { EUROPE_LIFTED_PATH, LAND_PATH } from "./geometry";

export interface WorldMapProps {
  /** Entries of the region dropdown. */
  regions: RegionOption[];
  /** Selected region (controlled). */
  value?: string;
  /** Initially selected region when uncontrolled. */
  defaultValue?: string;
  /** Called when the user picks a region. */
  onValueChange?: (value: string) => void;
  /** SVG path data (stage px) of each region's highlight, keyed by region value. Regions without a path highlight nothing. */
  highlights?: Record<string, string>;
  /** Seconds the light takes to travel round the outline. */
  period?: number;
  className?: string;
}

const OX = 179;
const OY = 139;

/** World map with a dropdown; the chosen region is lifted and its outline is traced by a travelling light. */
export function WorldMap({ regions, value, defaultValue, onValueChange, highlights = { europe: EUROPE_LIFTED_PATH }, period = 5, className }: WorldMapProps) {
  const [own, setOwn] = useState(defaultValue ?? regions[0]?.value ?? "");
  const cur = value ?? own;
  const id = useId();
  const hl = highlights[cur];
  return (
    <div className={cn("relative shrink-0", className)} style={{ width: 545, height: 244 }}>
      <svg viewBox={`${OX} ${OY} 545 244`} className="absolute inset-0 size-full overflow-visible" role="img" aria-label={`World map, ${regions.find((r) => r.value === cur)?.label ?? ""} highlighted`}>
        <defs>
          <linearGradient id={`${id}-fade`} x1="0" x2="1">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".18" stopColor="#fff" stopOpacity="1" />
            <stop offset=".86" stopColor="#fff" stopOpacity="1" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <mask id={`${id}-m`} maskUnits="userSpaceOnUse" x={OX} y={OY} width={545} height={244}>
            <rect x={OX} y={OY} width={545} height={244} fill={`url(#${id}-fade)`} />
          </mask>
          <filter id={`${id}-sh`} x="-10%" y="-10%" width="120%" height="130%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#000" floodOpacity=".6" />
          </filter>
        </defs>
        <g mask={`url(#${id}-m)`} fill="#2a2a2d">
          <path d={LAND_PATH} fillRule="evenodd" strokeLinejoin="round" />
        </g>
        {hl && (
          <g key={cur}>
            <path d={hl} fill="#46464b" filter={`url(#${id}-sh)`} />
            <TracedOutline d={hl} period={period} id={cur} />
          </g>
        )}
      </svg>
      <RegionSelect
        aria-label="Region"
        className="absolute left-[0.1875rem] top-[0.5rem] origin-top-left scale-[0.86]"
        options={regions}
        value={cur}
        onValueChange={(v) => {
          setOwn(v);
          onValueChange?.(v);
        }}
      />
    </div>
  );
}
