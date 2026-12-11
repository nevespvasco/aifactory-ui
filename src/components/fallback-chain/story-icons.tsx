/**
 * Simplified third-party glyphs used only by stories (brand marks are always passed to the component as
 * `icon` ReactNode props). Not exported from the package.
 */
import type { ReactNode, SVGProps } from "react";

type P = { size?: number } & Omit<SVGProps<SVGSVGElement>, "ref">;
const Svg = ({ size = 14, children, ...p }: P & { children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden {...p}>
    {children}
  </svg>
);

export const ClaudeMark = (p: P) => (
  <Svg {...p}>
    <g stroke="#d97757" strokeWidth="1.3" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <line key={a} x1="8" y1="1.4" x2="8" y2="14.6" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </Svg>
);

export const OpenAIMark = (p: P) => (
  <Svg {...p}>
    <g stroke="#ececee" strokeWidth="1" fill="none" strokeLinejoin="round">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} d="M5.3 3.4a3.1 3.1 0 0 1 5.7 1.3v3.6L8 10" transform={`rotate(${a} 8 8)`} strokeLinecap="round" />
      ))}
    </g>
  </Svg>
);

export const GeminiMark = (p: P) => (
  <Svg {...p}>
    <path d="M8 1c.5 3.9 3.1 6.5 7 7-3.9.5-6.5 3.1-7 7-.5-3.9-3.1-6.5-7-7 3.9-.5 6.5-3.1 7-7Z" fill="#2f6bff" />
  </Svg>
);

export const GrokMark = (p: P) => (
  <Svg {...p}>
    <g stroke="#ececee" strokeWidth="1.2" strokeLinecap="round" fill="none">
      <path d="M11.6 4.6A4.6 4.6 0 0 0 4.2 10.4" />
      <path d="M4.4 11.4a4.6 4.6 0 0 0 7.4-5.8" />
      <path d="M13.5 2.5 2.5 13.5" />
    </g>
  </Svg>
);
