/**
 * Simplified third-party glyphs used only by stories (brand marks reach the component as `icon`
 * ReactNode props). Not exported from the package.
 */
import type { ReactNode } from "react";

const Svg = ({ size = 12, children }: { size?: number; children: ReactNode }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden>
    {children}
  </svg>
);

export const ClaudeGlyph = () => (
  <Svg>
    <g stroke="#e0805e" strokeWidth="1.6" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <line key={a} x1="8" y1="1.8" x2="8" y2="14.2" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </Svg>
);

export const OpenAIGlyph = ({ size = 12 }: { size?: number }) => (
  <Svg size={size}>
    <g stroke="#ececee" strokeWidth="1.15" fill="none" strokeLinecap="round">
      {[0, 60, 120, 180, 240, 300].map((a) => (
        <path key={a} d="M8 2.2c1.9 0 3.3 1.3 3.3 3v3.4L8 10.5" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </Svg>
);

export const GeminiGlyph = () => (
  <Svg>
    <path d="M8 1c.5 3.9 3.1 6.5 7 7-3.9.5-6.5 3.1-7 7-.5-3.9-3.1-6.5-7-7 3.9-.5 6.5-3.1 7-7Z" fill="#3b7cf6" />
  </Svg>
);

export const GitHubGlyph = () => (
  <Svg>
    <path
      fill="#ececee"
      d="M8 .8a7.2 7.2 0 0 0-2.3 14c.4.1.5-.2.5-.4v-1.3c-2 .4-2.4-.9-2.4-.9-.3-.8-.8-1.1-.8-1.1-.7-.4 0-.4 0-.4.7 0 1.1.7 1.1.7.6 1.1 1.7.8 2.1.6 0-.5.3-.8.5-1-1.6-.2-3.3-.8-3.3-3.5 0-.8.3-1.4.7-1.9 0-.2-.3-.9.1-1.9 0 0 .6-.2 2 .7a6.800 6.800 0 0 1 3.600 0c1.400-.9 2-.7 2-.7.4 1 .1 1.700.1 1.900.5.5.7 1.100.7 1.900 0 2.700-1.700 3.300-3.300 3.500.3.200.5.700.5 1.400v2c0 .2.1.5.5.4A7.200 7.200 0 0 0 8 .8Z"
    />
  </Svg>
);

export const TerminalGlyph = () => (
  <Svg>
    <rect x="1.8" y="2.3" width="12.4" height="11.4" rx="2.2" stroke="#d4d4d8" strokeWidth="1.3" />
    <path d="m4.8 6 2 2-2 2M8.4 10.3h2.8" stroke="#d4d4d8" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const StripeGlyph = () => (
  <Svg>
    <rect x="1" y="1" width="14" height="14" rx="3.2" fill="#635bff" />
    <path
      d="M7.6 6.400c0-.4.3-.6.900-.6.800 0 1.800.3 2.600.7V4.300a6.900 6.900 0 0 0-2.600-.5c-2.100 0-3.500 1.100-3.500 3 0 2.900 4 2.400 4 3.700 0 .5-.4.600-1 .6-.9 0-2-.4-2.900-.9v2.300c1 .4 2 .6 2.900.6 2.200 0 3.600-1.100 3.600-3 0-3.100-4-2.600-4-3.700Z"
      fill="#fff"
    />
  </Svg>
);

export const FigmaGlyph = () => (
  <Svg>
    <path d="M5.6 1.2H8v4.400H5.600a2.200 2.200 0 0 1 0-4.400Z" fill="#F24E1E" />
    <path d="M8 1.200h2.400a2.200 2.200 0 0 1 0 4.400H8V1.200Z" fill="#FF7262" />
    <path d="M5.600 5.600H8V10H5.600a2.200 2.200 0 0 1 0-4.400Z" fill="#A259FF" />
    <circle cx="10.3" cy="7.8" r="2.2" fill="#1ABCFE" />
    <path d="M5.600 10H8v2.200a2.200 2.200 0 1 1-2.400-2.200Z" fill="#0ACF83" />
  </Svg>
);

export const DatabaseGlyph = () => (
  <Svg>
    <g stroke="#3ecf8e" strokeWidth="1.3">
      <ellipse cx="8" cy="3.8" rx="5" ry="2" />
      <path d="M3 3.800v8.400c0 1.100 2.200 2 5 2s5-.9 5-2V3.800M3 8c0 1.100 2.200 2 5 2s5-.9 5-2" />
    </g>
  </Svg>
);

export const SearchGlyph = () => (
  <Svg>
    <circle cx="7.2" cy="7.2" r="4.8" stroke="#4ea1f3" strokeWidth="1.5" />
    <path d="m10.8 10.8 3.200 3.200" stroke="#4ea1f3" strokeWidth="1.5" strokeLinecap="round" />
  </Svg>
);

export const NotionGlyph = () => (
  <Svg>
    <path d="M2.5 2.6 11 2l2.600 1.900v9.400l-9 .6-2.100-2.300Z" stroke="#c4c4c8" strokeWidth="1.2" strokeLinejoin="round" />
    <path d="M6 5.8v5.4M6 5.800l4 5.400M10 5.400v5.800" stroke="#c4c4c8" strokeWidth="1.3" strokeLinecap="round" />
  </Svg>
);

export const SlackGlyph = () => (
  <Svg>
    <g fill="#c4c4c8">
      <rect x="6" y="1.5" width="2.4" height="6" rx="1.2" />
      <rect x="1.5" y="7.6" width="6" height="2.4" rx="1.2" />
      <rect x="7.6" y="8.5" width="2.4" height="6" rx="1.2" />
      <rect x="8.5" y="6" width="6" height="2.4" rx="1.2" />
      <circle cx="4" cy="4.8" r="1.2" />
      <circle cx="11.200" cy="4" r="1.2" />
      <circle cx="12" cy="11.200" r="1.2" />
      <circle cx="4.800" cy="12" r="1.2" />
    </g>
  </Svg>
);

export const HubSpotGlyph = () => (
  <Svg>
    <g stroke="#c4c4c8" strokeWidth="1.4" strokeLinecap="round">
      <circle cx="10.5" cy="9.5" r="2.4" />
      <path d="M10.5 7.100V4M3 3l5.600 5M8.600 11.300l-3.300 3" />
    </g>
    <circle cx="10.5" cy="3.2" r="1.1" fill="#c4c4c8" />
  </Svg>
);
