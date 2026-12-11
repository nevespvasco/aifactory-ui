// Reuses: _parts/tile (LogoTile), _parts/beam (BeamPath), _parts/soft-glow (SoftGlow).
import { useId, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { BeamPath } from "../_parts/beam";
import { SoftGlow } from "../_parts/soft-glow";
import { LogoTile } from "../_parts/tile";

export interface OutreachBranch {
  /** Accessible name of the channel. */
  label: string;
  /** Mark shown on the tile. */
  icon: ReactNode;
}

export interface OutreachBranchesProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Exactly three channels: left, centre (raised and glowing), right. */
  branches: [OutreachBranch, OutreachBranch, OutreachBranch];
  /** Colours of the glow under the centre tile. */
  glow?: [string, string];
  /** Colours of the streak travelling down each branch (tail, head). */
  beam?: [string, string];
  /** Run the travelling streaks. Off under `prefers-reduced-motion`. */
  autoPlay?: boolean;
  /** Accessible name of the whole illustration. Omit to keep it decorative (`aria-hidden`); set it to expose it as `role="img"`. */
  label?: string;
}

const W = 362;
const CX = 181;
const left = "M181 16V28C181 62 44 66 44 140";
const mid = "M181 16V125";
const right = "M181 16V28C181 62 318 66 318 140";

/** One source fanning out to three channels, with a light streak running down each branch in turn. */
export function OutreachBranches({ branches, glow = ["#e9895b", "#7a6ae6"], beam = ["#ff9a6a", "#ffe0cc"], autoPlay = true, label, className, style, ...rest }: OutreachBranchesProps) {
  const [l, c, r] = branches;
  const uid = useId();
  return (
    <div {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })} {...rest} className={cn("relative h-[15.9375rem]", className)} style={{ width: W, ...style }}>
      <svg className="absolute inset-0" width={W} height="255" fill="none" aria-hidden>
        <BeamPath id={`${uid}-l`} d={left} stroke="#4a4a50" colors={beam} still={!autoPlay} delay={0.4} duration={1.1} rest={1.8} />
        <BeamPath id={`${uid}-m`} d={mid} stroke="#4a4a50" colors={beam} still={!autoPlay} delay={1.4} duration={0.9} rest={2} />
        <BeamPath id={`${uid}-r`} d={right} stroke="#4a4a50" colors={beam} still={!autoPlay} delay={2.4} duration={1.1} rest={1.8} />
      </svg>
      <LogoTile role="img" aria-label={l.label} size={88} radius={20} className="absolute top-[8.75rem] left-0 bg-[#1f1e23] text-[2.75rem]" style={{ fontSize: 54 }}>
        {l.icon}
      </LogoTile>
      <div className="absolute top-[7.8125rem]" style={{ left: CX - 49 }}>
        <SoftGlow className="top-[6.25rem] left-[0.125rem] h-[2.5rem] w-[5.875rem]" colors={glow} blur={9} opacity={0.75} />
        <LogoTile role="img" aria-label={c.label} size={98} radius={22} className="bg-[#1f1e23]" style={{ fontSize: 54 }}>
          {c.icon}
        </LogoTile>
      </div>
      <LogoTile role="img" aria-label={r.label} size={88} radius={20} className="absolute top-[8.75rem] right-0 bg-[#1f1e23]" style={{ fontSize: 54 }}>
        {r.icon}
      </LogoTile>
    </div>
  );
}
