/**
 * Simplified third-party glyphs used only by stories (brand marks are always passed to components as
 * `icon` ReactNode props). Not exported from the package.
 */
import type { ReactNode, SVGProps } from "react";

type P = { size?: number } & Omit<SVGProps<SVGSVGElement>, "ref">;
const Svg = ({ size = 14, children, ...p }: P & { children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden {...p}>
    {children}
  </svg>
);

const CLAUDE_RAYS = [0, 30, 60, 90, 120, 150]
  .map((a) => {
    const r = (a * Math.PI) / 180, dx = 6.4 * Math.sin(r), dy = 6.4 * Math.cos(r);
    return `M${(8 + dx).toFixed(2)} ${(8 - dy).toFixed(2)}L${(8 - dx).toFixed(2)} ${(8 + dy).toFixed(2)}`;
  })
  .join("");

export const ClaudeGlyph = (p: P) => (
  <Svg {...p}>
    <path d={CLAUDE_RAYS} stroke="#d97757" strokeWidth="1.5" strokeLinecap="round" />
  </Svg>
);

export const OpenAIGlyph = (p: P) => (
  <Svg {...p}>
    <g stroke="#ececee" strokeWidth="1.1" fill="none">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} d="M8 2.2c1.9 0 3.3 1.3 3.3 3v3.4L8 10.5" transform={`rotate(${a} 8 8)`} strokeLinecap="round" />
      ))}
    </g>
  </Svg>
);

export const GeminiGlyph = (p: P) => (
  <Svg {...p}>
    <path d="M8 1c.5 3.9 3.1 6.5 7 7-3.9.5-6.5 3.1-7 7-.5-3.9-3.1-6.5-7-7 3.9-.5 6.5-3.1 7-7Z" fill="#3b82f6" />
  </Svg>
);

export const NotionGlyph = (p: P) => (
  <Svg {...p}>
    <rect x="2" y="2" width="12" height="12" rx="2" fill="#ececee" />
    <rect x="3.2" y="3.2" width="9.6" height="9.6" rx="1" fill="#1b1b1d" />
    <path d="M5.8 11V5.400L10.2 11V5.400" stroke="#ececee" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" />
  </Svg>
);

export const FigmaGlyph = (p: P) => (
  <Svg {...p}>
    <path d="M5.500 1.500H8v4.300H5.500a2.150 2.150 0 0 1 0-4.300Z" fill="#F24E1E" />
    <path d="M8 1.500h2.500a2.150 2.150 0 0 1 0 4.300H8V1.500Z" fill="#FF7262" />
    <path d="M5.500 5.800H8v4.300H5.500a2.150 2.150 0 0 1 0-4.300Z" fill="#A259FF" />
    <circle cx="10.4" cy="7.950" r="2.150" fill="#1ABCFE" />
    <path d="M5.500 10.100H8v2.200a2.200 2.200 0 1 1-2.500-2.200Z" fill="#0ACF83" />
  </Svg>
);

export const GitHubGlyph = ({ color = "#ececee", ...p }: P & { color?: string }) => (
  <Svg {...p}>
    <path
      fill={color}
      d="M8 1.200a6.900 6.900 0 0 0-2.200 13.400c.350.060.480-.150.480-.330v-1.300c-1.900.420-2.300-.800-2.300-.800-.300-.800-.760-1-.760-1-.630-.430.050-.420.050-.420.700.050 1.060.700 1.060.700.600 1.060 1.620.760 2 .580.070-.450.250-.760.450-.930-1.530-.170-3.140-.760-3.140-3.400 0-.760.270-1.370.700-1.850-.060-.180-.300-.880.080-1.830 0 0 .580-.180 1.900.700a6.500 6.500 0 0 1 3.440 0c1.300-.880 1.900-.700 1.900-.700.370.950.130 1.650.060 1.830.440.480.700 1.100.700 1.850 0 2.650-1.600 3.230-3.150 3.400.250.220.480.640.480 1.300v1.900c0 .180.120.400.480.330A6.900 6.900 0 0 0 8 1.200Z"
    />
  </Svg>
);

/** Notion mark drawn in the tile's text colour (one path). */
export const NotionMark = (p: P) => (
  <Svg {...p}>
    <path
      d="M3.5 2.5h9a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-9a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM5.8 11V5.4l4.4 5.6V5.4"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinejoin="round"
      strokeLinecap="round"
    />
  </Svg>
);

/** Globe in the tile's text colour (two nodes). */
export const GlobeMark = (p: P) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.3" />
    <path d="M1.8 8h12.4M8 1.8c1.7 1.8 2.5 3.9 2.5 6.2S9.7 12.4 8 14.2C6.3 12.4 5.5 10.3 5.5 8S6.3 3.6 8 1.8Z" stroke="currentColor" strokeWidth="1.3" />
  </Svg>
);
