import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement> & { size?: number };
const Svg = ({ size = 14, children, ...p }: P) => (
  <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden {...p}>
    {children}
  </svg>
);

/** Claude-style burst mark. */
export const ClaudeGlyph = (p: P) => (
  <Svg {...p}>
    <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      {Array.from({ length: 12 }, (_, i) => {
        const r = i % 2 ? 6.2 : 7;
        return <line key={i} x1="8" y1={8 - r} x2="8" y2="8" transform={`rotate(${i * 30 + 8} 8 8)`} />;
      })}
    </g>
  </Svg>
);

/** OpenAI-style knot mark. */
export const OpenAIGlyph = (p: P) => (
  <Svg {...p}>
    <g stroke="currentColor" strokeWidth="1.1" fill="none" strokeLinecap="round" strokeLinejoin="round">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} d="M5.2 9.6V4.9a2.8 2.8 0 0 1 5.3-1.3M5.2 6.2l3.9-2.2" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </Svg>
);

/** Gemini-style four point star. */
export const GeminiGlyph = (p: P) => (
  <Svg {...p}>
    <path d="M8 1.5c.5 3.5 3 6 6.5 6.5-3.5.5-6 3-6.5 6.5-.5-3.5-3-6-6.5-6.5 3.5-.5 6-3 6.5-6.5Z" fill="currentColor" />
  </Svg>
);
