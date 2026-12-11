// Reuses: _parts/map (RegionSelect, TracedOutline), _parts K. Coarse hand-drawn Germany / Austria / Switzerland.
import { useId, type HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { useFitScale } from "@/lib/use-fit-scale";
import { useControllableState } from "@/lib/use-controllable-state";
import { K, RegionSelect, TracedOutline, type RegionOption } from "../_parts";

/** Translatable text of the illustration. */
export interface RegionDachLabels {
  /** Accessible name of the region dropdown. */
  region: string;
}

export const defaultRegionDachLabels: RegionDachLabels = { region: "Region" };

export interface RegionDachProps extends Omit<HTMLAttributes<HTMLDivElement>, "children" | "defaultValue"> {
  /** Entries of the region dropdown. */
  regions: RegionOption[];
  /** Selected region (controlled). */
  value?: string;
  /** Initially selected region when uncontrolled. */
  defaultValue?: string;
  /** Called when the user picks a region. */
  onValueChange?: (value: string) => void;
  /** Seconds the light takes to travel round the outline. */
  period?: number;
  /** Show the travelling outline. */
  traced?: boolean;
  /** Accessible name of the map. Omit to keep the map decorative (`aria-hidden`); set it to expose it as `role="img"`. */
  label?: string;
  /** Translatable text (the dropdown's accessible name). */
  labels?: Partial<RegionDachLabels>;
}

type Pt = [number, number];
/** Stretches the southern part (the traced outlines are a little short there). */
const south = ([x, y]: Pt): Pt => [x, y > 350 ? Math.round(y + (y - 350) * 0.13) : y];
const d = (pts: Pt[]) => "M" + pts.map((p) => south(p).join(" ")).join("L") + "Z";

// Coordinates are in still px (800x465) so they can be compared with the recording directly.
const GERMANY: Pt[] = [[322, 52], [358, 52], [358, 70], [386, 92], [430, 73], [467, 88], [477, 130], [472, 140], [487, 170], [484, 205], [497, 216], [472, 214], [457, 229], [432, 244], [421, 250], [436, 285], [440, 310], [438, 361], [402, 364], [372, 374], [347, 368], [318, 350], [293, 358], [300, 320], [307, 293], [272, 285], [262, 250], [256, 184], [268, 182], [279, 103], [308, 108], [322, 86]];
const AUSTRIA: Pt[] = [[436, 285], [455, 308], [475, 318], [497, 300], [525, 311], [545, 315], [548, 355], [536, 366], [527, 396], [497, 409], [473, 404], [420, 390], [390, 384], [372, 374], [402, 364], [438, 361], [440, 310]];
const SWITZERLAND: Pt[] = [[273, 362], [293, 358], [318, 350], [347, 368], [372, 374], [390, 384], [373, 404], [353, 410], [336, 426], [318, 428], [300, 421], [283, 423], [254, 412], [268, 383]];
/** Outer perimeter of the three countries, used for the travelling light. */
const PERIMETER: Pt[] = [[322, 52], [358, 52], [358, 70], [386, 92], [430, 73], [467, 88], [477, 130], [472, 140], [487, 170], [484, 205], [497, 216], [472, 214], [457, 229], [432, 244], [421, 250], [436, 285], [455, 308], [475, 318], [497, 300], [525, 311], [545, 315], [548, 355], [536, 366], [527, 396], [497, 409], [473, 404], [420, 390], [390, 384], [373, 404], [353, 410], [336, 426], [318, 428], [300, 421], [283, 423], [254, 412], [268, 383], [273, 362], [293, 358], [300, 320], [307, 293], [272, 285], [262, 250], [256, 184], [268, 182], [279, 103], [308, 108], [322, 86]];
/** Faint stubs of the neighbouring borders. */
const NEIGHBOURS = [
  "M268 182L238 205L205 200", "M262 250L245 262L205 258", "M279 103L240 118L205 125", "M477 130L500 98L470 90",
  "M497 216L525 230L545 240L580 258", "M525 230L540 248L568 245", "M472 214L500 220", "M548 355L575 320L600 300", "M254 412L230 405",
];

/** Germany, Austria and Switzerland as lifted shapes; a light travels round their outer border. */
export function RegionDach({ regions, value, defaultValue, onValueChange, period = 6, traced = true, label, labels, className, style, ...rest }: RegionDachProps) {
  const t = { ...defaultRegionDachLabels, ...labels };
  const [cur, setCur] = useControllableState<string>({ value, defaultValue: defaultValue ?? regions[0]?.value ?? "", onChange: onValueChange });
  const id = useId();
  const fit = useFitScale<HTMLDivElement>(392 * K);
  return (
    <div {...rest} ref={fit.ref} className={cn("relative shrink-0", className)} style={{ width: 392 * K, height: 392 * K + 6, ...style, ...fit.style }}>
      <svg viewBox="160 50 392 392" className="absolute inset-x-0 bottom-0 top-[0.375rem] h-[calc(100%-6px)] w-full overflow-visible" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
        <defs>
          <filter id={`${id}-sh`} x="-10%" y="-10%" width="120%" height="135%">
            <feDropShadow dx="0" dy="6" stdDeviation="6" floodColor="#000" floodOpacity=".75" />
          </filter>
        </defs>
        <g fill="none" stroke="#2c2c31" strokeWidth={1}>
          {NEIGHBOURS.map((p) => (
            <path key={p} d={p} />
          ))}
        </g>
        <g fill="#2a2a32" stroke="#3b3b45" strokeWidth={1} strokeLinejoin="round" filter={`url(#${id}-sh)`}>
          <path d={d(GERMANY)} />
          <path d={d(AUSTRIA)} />
          <path d={d(SWITZERLAND)} />
        </g>
        {traced && <TracedOutline d={d(PERIMETER)} period={period} width={1.6} id={cur} />}
      </svg>
      <RegionSelect
        aria-label={t.region}
        className="absolute left-0 top-[0.5rem] !text-[0.875rem]"
        options={regions}
        value={cur}
        onValueChange={setCur}
      />
    </div>
  );
}
