import { useId, type ReactNode, type SVGProps } from "react";

export interface RimGlowShapeProps extends Omit<SVGProps<SVGGElement>, "fill" | "id"> {
  /** SVG path data of the outline. */
  d: string;
  /** Fill of the outer rim (a colour or `url(#gradient)`). */
  rim: string;
  /** Fill of the soft core that fades into the rim. */
  core: string;
  /** How far the core is pulled in from the outline, in user units. */
  inset?: number;
  /** Blur radius of the core edge, in user units. */
  blur?: number;
  /** Extra SVG drawn on top, clipped to the outline (highlights, gloss). */
  children?: ReactNode;
}

/**
 * A shape with a bright rim and a blurred inner core, drawn in SVG. Shared by the frosted
 * folders and the cloud mascots: the rim stays crisp while the core melts into it.
 */
export function RimGlowShape({ d, rim, core, inset = 8, blur = 6, children, ...props }: RimGlowShapeProps) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <g {...props}>
      <defs>
        <clipPath id={`${uid}-clip`}>
          <path d={d} />
        </clipPath>
        <filter id={`${uid}-core`} x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
          <feMorphology operator="erode" radius={inset} />
          <feGaussianBlur stdDeviation={blur} />
        </filter>
      </defs>
      <path d={d} fill={rim} />
      <g clipPath={`url(#${uid}-clip)`}>
        <path d={d} fill={core} filter={`url(#${uid}-core)`} />
        {children}
      </g>
    </g>
  );
}
