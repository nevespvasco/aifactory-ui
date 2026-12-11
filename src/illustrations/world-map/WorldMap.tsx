// Reuses: _parts/map (TracedOutline, RegionSelect). World map with silhouettes simplified from the recording (geometry.ts).
import { useId, type HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { useControllableState } from "@/lib/use-controllable-state";
import { useFitScale } from "@/lib/use-fit-scale";
import { RegionSelect, TracedOutline, type RegionOption } from "../_parts";
import { EUROPE_LIFTED_PATH, LAND_PATH } from "./geometry";

/** Translatable text of the illustration. */
export interface WorldMapLabels {
  /** Accessible name of the region dropdown. */
  region: string;
}

export const defaultWorldMapLabels: WorldMapLabels = { region: "Region" };

export interface WorldMapProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "defaultValue"> {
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
  /** Accessible name of the map. Omit to keep the map decorative (`aria-hidden`); set it to expose it as `role="img"`. */
  label?: string;
  /** Translatable text (the dropdown's accessible name). */
  labels?: Partial<WorldMapLabels>;
}

const OX = 179;
const OY = 139;

/** World map with a dropdown; the chosen region is lifted and its outline is traced by a travelling light. */
export function WorldMap({ regions, value, defaultValue, onValueChange, highlights = { europe: EUROPE_LIFTED_PATH }, period = 5, label, labels, className, style, ...rest }: WorldMapProps) {
  const t = { ...defaultWorldMapLabels, ...labels };
  const [cur, setCur] = useControllableState<string>({ value, defaultValue: defaultValue ?? regions[0]?.value ?? "", onChange: onValueChange });
  const id = useId();
  const hl = highlights[cur];
  const fit = useFitScale<HTMLDivElement>(545);
  return (
    <div {...rest} ref={fit.ref} className={cn("relative shrink-0", className)} style={{ width: 545, height: 244, ...style, ...fit.style }}>
      <svg viewBox={`${OX} ${OY} 545 244`} className="absolute inset-0 size-full overflow-visible" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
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
        aria-label={t.region}
        className="absolute left-[0.1875rem] top-[0.5rem] origin-top-left scale-[0.86]"
        options={regions}
        value={cur}
        onValueChange={setCur}
      />
    </div>
  );
}
