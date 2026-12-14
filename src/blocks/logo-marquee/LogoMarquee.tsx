/**
 * Reuses: nothing from components (new marketing piece); marquee drift is CSS, reduced-motion aware.
 * Logos are passed in by the caller (story uses `@/components/autonomy-dial/brandIcons` and `@/illustrations/_parts/logos`).
 */
import type { ReactNode } from "react";
import { useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";

export interface MarqueeLogo {
  /** Brand name shown next to the mark. */
  name: string;
  /** Brand mark (rendered desaturated). */
  icon: ReactNode;
}

export interface MarqueeRow {
  /** Logos of this row; the set is repeated to loop seamlessly. */
  logos: MarqueeLogo[];
  /** Drift direction. */
  direction?: "left" | "right";
  /** Seconds for one full loop. */
  duration?: number;
  /** Initial horizontal offset in px (staggers the rows). */
  offset?: number;
}

export interface LogoMarqueeProps {
  /** Small uppercase caption above the rows. */
  eyebrow?: ReactNode;
  /** Rows of logos. */
  rows: MarqueeRow[];
  /** Pause the drift on hover. */
  pauseOnHover?: boolean;
  /** Width of the visible strip in px. */
  width?: number;
  className?: string;
}

const KEYFRAMES = "@keyframes ui-marquee{from{transform:translateX(var(--from))}to{transform:translateX(var(--to))}}";

function Strip({ row, pause, reduced }: { row: MarqueeRow; pause: boolean; reduced: boolean | null }) {
  const { logos, direction = "left", duration = 40, offset = 0 } = row;
  const from = direction === "left" ? 0 : -50;
  const to = direction === "left" ? -50 : 0;
  const items = [...logos, ...logos, ...logos, ...logos];
  return (
    <div className="flex h-6 overflow-hidden">
      <ul
        className={cn("flex w-max shrink-0 items-center gap-14 pr-14", pause && "group-hover/marquee:[animation-play-state:paused]")}
        style={
          {
            marginLeft: offset,
            "--from": `${from}%`,
            "--to": `${to}%`,
            transform: `translateX(${from}%)`,
            animation: reduced ? undefined : `ui-marquee ${duration}s linear infinite`,
          } as React.CSSProperties
        }
      >
        {items.map((l, i) => (
          <li
            key={i}
            aria-hidden={i >= logos.length || undefined}
            className="flex shrink-0 items-center gap-2 text-[0.9375rem] font-medium leading-6 text-[#909096] [&_svg]:size-6 [&_svg]:grayscale [&_svg]:opacity-70"
          >
            {l.icon}
            {l.name}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Rows of brand logos that drift in opposite directions behind soft edge fades. */
export function LogoMarquee({ eyebrow, rows, pauseOnHover = false, width = 812, className }: LogoMarqueeProps) {
  const reduced = useReducedMotion();
  return (
    <section className={cn("flex max-w-full flex-col items-center", className)}>
      <style>{KEYFRAMES}</style>
      {eyebrow && <p className="mb-8 text-[0.6875rem] font-medium uppercase leading-4 tracking-normal text-[#909096] light:text-[#68686e]">{eyebrow}</p>}
      <div
        className="group/marquee flex flex-col gap-10"
        style={{
          width,
          maxWidth: "100%",
          maskImage: "linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent)",
          WebkitMaskImage: "linear-gradient(90deg, transparent, #000 14%, #000 86%, transparent)",
        }}
      >
        {rows.map((r, i) => (
          <Strip key={i} row={r} pause={pauseOnHover} reduced={reduced} />
        ))}
      </div>
    </section>
  );
}
