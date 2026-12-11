/**
 * Simplified provider glyphs used only by stories (marks are passed to the component as `icon` nodes).
 * Not exported from the package.
 */
import type { ReactNode, SVGProps } from "react";

type P = { size?: number } & Omit<SVGProps<SVGSVGElement>, "ref">;
const Svg = ({ size = 12, children, ...p }: P & { children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden {...p}>
    {children}
  </svg>
);

export const ClaudeGlyph = (p: P) => (
  <Svg {...p}>
    <g stroke="#d97757" strokeWidth="1.6" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <line key={a} x1="8" y1="1.4" x2="8" y2="14.6" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </Svg>
);

export const OpenAIGlyph = (p: P) => (
  <Svg {...p}>
    <g stroke="#ececee" strokeWidth="1" fill="none">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} d="M8 1.8c2 0 3.5 1.4 3.5 3.2v3.6L8 10.7" transform={`rotate(${a} 8 8)`} strokeLinecap="round" />
      ))}
    </g>
  </Svg>
);

export const GeminiGlyph = (p: P) => (
  <Svg {...p}>
    <path d="M8 1c.5 3.9 3.1 6.5 7 7-3.9.5-6.5 3.1-7 7-.5-3.9-3.1-6.5-7-7 3.9-.5 6.5-3.1 7-7Z" fill="#3b82f6" />
  </Svg>
);

export const GrokGlyph = (p: P) => (
  <Svg {...p}>
    <g stroke="#ececee" strokeWidth="1.4" strokeLinecap="round">
      <path d="M12.2 5.6A4.8 4.8 0 1 1 9.8 3.4" />
      <path d="M3.2 13.6 13.4 2.6" />
    </g>
  </Svg>
);
