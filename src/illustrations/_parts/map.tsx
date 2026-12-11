import { useId, type ReactNode } from "react";
import { motion, useReducedMotion } from "motion/react";
import { Select } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/cn";

type LL = [number, number];

/** Projection of the world illustration: longitude/latitude to CSS px inside the 894x520 stage. */
export const project = ([lon, lat]: LL): [number, number] => [
  446 + 1.465 * lon,
  lat < 36 ? 198 + (36 - lat) * 2.05 : 198 - (lat - 36) * 1.5,
];
const poly = (pts: LL[]) =>
  "M" + pts.map((p) => project(p).map((v) => v.toFixed(1)).join(" ")).join("L") + "Z";

const LAND: LL[][] = [
  // North America
  [[-168, 66], [-156, 71], [-141, 70], [-125, 70], [-110, 73], [-95, 72], [-80, 70], [-68, 62], [-62, 58], [-55, 52], [-60, 47], [-67, 44], [-76, 35], [-81, 25], [-84, 30], [-90, 29], [-97, 26], [-97, 19], [-90, 21], [-88, 16], [-83, 9], [-78, 8], [-82, 8], [-86, 12], [-95, 16], [-105, 20], [-110, 24], [-112, 29], [-117, 32], [-124, 40], [-124, 48], [-135, 58], [-150, 60], [-165, 60]],
  // Greenland
  [[-55, 60], [-44, 60], [-22, 70], [-20, 80], [-40, 83], [-60, 80], [-70, 77], [-56, 66]],
  // Baffin / arctic islands
  [[-80, 63], [-65, 62], [-62, 67], [-75, 72], [-90, 70]],
  // South America
  [[-78, 8], [-70, 12], [-60, 10], [-50, 0], [-35, -5], [-39, -15], [-48, -26], [-58, -38], [-65, -42], [-68, -52], [-72, -53], [-74, -45], [-71, -30], [-70, -18], [-81, -5], [-80, 2]],
  // Africa
  [[-17, 21], [-10, 30], [-6, 36], [10, 37], [11, 33], [20, 31], [32, 31], [35, 28], [43, 12], [51, 12], [40, -2], [41, -15], [35, -25], [32, -30], [20, -35], [17, -30], [12, -17], [9, -1], [9, 4], [-8, 4], [-17, 14]],
  // Madagascar
  [[44, -17], [50, -14], [49, -25], [45, -25]],
  // Eurasia
  [[-10, 36], [-9, 43], [-1, 46], [-5, 48], [2, 51], [8, 54], [8, 57], [12, 56], [10, 59], [5, 62], [14, 67], [25, 71], [40, 68], [60, 69], [70, 73], [100, 77], [115, 74], [140, 72], [170, 70], [180, 66], [160, 60], [155, 52], [140, 55], [135, 43], [129, 36], [122, 40], [121, 31], [118, 22], [108, 21], [106, 10], [100, 13], [104, 1], [98, 8], [98, 16], [92, 22], [87, 21], [80, 15], [77, 8], [73, 17], [67, 25], [57, 25], [52, 29], [48, 30], [50, 26], [56, 24], [58, 20], [52, 16], [43, 13], [35, 28], [33, 32], [36, 36], [28, 37], [26, 40], [29, 41], [23, 38], [19, 42], [14, 45], [18, 40], [12, 42], [8, 44], [3, 43], [-5, 36]],
  // British Isles
  [[-5, 50], [1, 51], [-2, 56], [-3, 59], [-6, 57], [-5, 53]],
  // Iceland
  [[-24, 64], [-14, 64], [-15, 66], [-22, 66]],
  // Japan
  [[130, 31], [135, 34], [141, 40], [142, 45], [140, 36]],
  // Indonesia / Philippines
  [[95, 5], [106, -6], [103, -5], [96, 3]],
  [[109, 1], [118, 5], [117, -3], [110, -3]],
  [[119, -1], [125, 1], [121, -5]],
  [[131, -1], [141, -3], [150, -10], [138, -8]],
  [[120, 18], [126, 9], [122, 8]],
  // Australia
  [[113, -22], [122, -18], [130, -12], [137, -12], [142, -11], [146, -19], [153, -26], [150, -37], [141, -38], [131, -31], [115, -34]],
  // New Zealand
  [[172, -34], [178, -38], [174, -42], [168, -46], [171, -41]],
];

/** Land masses of the world illustration, one path per landmass. */
export const WORLD_LAND = LAND.map(poly);

/** Outline of the Europe highlight. */
export const EUROPE_OUTLINE: LL[] = [[-10, 36], [-9, 43], [-1, 46], [-5, 48], [2, 51], [8, 54], [8, 57], [12, 56], [10, 59], [5, 62], [14, 67], [25, 71], [38, 69], [53, 52], [47, 45], [40, 43], [30, 41], [28, 32], [24, 31], [19, 40], [14, 45], [18, 40], [12, 40], [8, 43], [3, 42], [-5, 33]];
export const EUROPE_PATH = poly(EUROPE_OUTLINE);

/** Path of a glowing outline that traces a closed shape, reusable by map illustrations (SVG child). */
export function TracedOutline({ d, colors = ["#ff9fb7", "#c5b3ff"], period = 5, width = 1.8, id }: { d: string; colors?: [string, string]; period?: number; width?: number; id?: string }) {
  const reduce = useReducedMotion();
  const gid = useId();
  return (
    <g data-outline={id}>
      <defs>
        <linearGradient id={`${gid}-g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </linearGradient>
      </defs>
      <path d={d} fill="none" stroke={`url(#${gid}-g)`} strokeOpacity={0.35} strokeWidth={1} strokeLinejoin="round" />
      <motion.path
        d={d}
        pathLength={1}
        fill="none"
        stroke={`url(#${gid}-g)`}
        strokeWidth={width}
        strokeLinecap="round"
        strokeLinejoin="round"
        style={{ strokeDasharray: "0.28 0.72", filter: `drop-shadow(0 0 4px ${colors[0]})` }}
        initial={{ strokeDashoffset: 0 }}
        animate={reduce ? { strokeDashoffset: 0 } : { strokeDashoffset: -1 }}
        transition={{ duration: period, ease: "linear", repeat: Infinity }}
      />
    </g>
  );
}

export interface RegionOption {
  /** Value reported on selection. */
  value: string;
  /** Label shown in the pill and list. */
  label: string;
}

export interface RegionSelectProps {
  /** Selectable regions. */
  options: RegionOption[];
  /** Selected value. */
  value: string;
  /** Called with the new value. */
  onValueChange?: (value: string) => void;
  /** Accessible name of the control. */
  "aria-label"?: string;
  className?: string;
  /** Extra content inside the trigger. */
  children?: ReactNode;
}

/** Small pill dropdown used to switch the highlighted region (Radix Select). */
export function RegionSelect({ options, value, onValueChange, className, "aria-label": label = "Region" }: RegionSelectProps) {
  const current = options.find((o) => o.value === value);
  return (
    <Select.Root value={value} onValueChange={onValueChange}>
      <Select.Trigger
        aria-label={label}
        className={cn(
          "inline-flex h-[1.6875rem] select-none items-center gap-1.5 rounded-full bg-[#1f1f22] pl-3.5 pr-2.5 text-[0.9375rem] text-fg shadow-[0_0_0_1px_rgba(255,255,255,0.07),0_4px_10px_-2px_rgba(0,0,0,0.5)] " +
            "outline-none transition-colors hover:bg-[#28282b] focus-visible:ring-2 focus-visible:ring-accent/60 data-[disabled]:opacity-45",
          className,
        )}
      >
        <Select.Value>{current?.label}</Select.Value>
        <Select.Icon className="text-muted">
          <ChevronDown className="size-3.5" strokeWidth={1.5} />
        </Select.Icon>
      </Select.Trigger>
      <Select.Portal>
        <Select.Content position="popper" sideOffset={6} className="z-50 min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-xl bg-[#222225] p-1 shadow-overlay ring-1 ring-white/10">
          <Select.Viewport>
            {options.map((o) => (
              <Select.Item
                key={o.value}
                value={o.value}
                className="relative flex h-8 cursor-default select-none items-center rounded-md px-3 text-[0.875rem] text-fg outline-none data-[highlighted]:bg-[#2c2c30] data-[state=checked]:text-white"
              >
                <Select.ItemText>{o.label}</Select.ItemText>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}
