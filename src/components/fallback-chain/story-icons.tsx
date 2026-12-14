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

export const HubSpotMark = (p: P) => (
  <Svg {...p}>
    <g stroke="#ff7a59" strokeWidth="1.5" strokeLinecap="round" fill="none">
      <circle cx="10" cy="10" r="2.6" />
      <path d="M10 7.4V4M8 8.2 3.6 4.8M8.1 11.9l-2.6 2.2" />
    </g>
    <circle cx="10" cy="3.2" r="1.2" fill="#ff7a59" />
    <circle cx="3" cy="4.3" r="1.2" fill="#ff7a59" />
  </Svg>
);

export const SlackMark = (p: P) => (
  <Svg {...p}>
    <g strokeWidth="2.2" strokeLinecap="round">
      <path d="M6 2.5v5" stroke="#36c5f0" />
      <path d="M8.5 6h5" stroke="#2eb67d" />
      <path d="M10 8.5v5" stroke="#ecb22e" />
      <path d="M2.5 10h5" stroke="#e01e5a" />
    </g>
  </Svg>
);

export const AwsMark = (p: P) => (
  <Svg {...p}>
    <path d="M2.5 10.5c3.4 2 7.6 2 11 0" stroke="#ff9900" strokeWidth="1.3" strokeLinecap="round" />
    <path d="M12 9.6l1.6.9-.6 1.6" stroke="#ff9900" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M4 7.6 5.4 3.6 6.8 7.6M4.5 6.3h1.8M8 3.8l.9 3.8 1.1-3 1.1 3 .9-3.8" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const AzureMark = (p: P) => (
  <Svg {...p}>
    <path d="M6.6 2.5h3.2L5.2 13.5H2l4.6-11Z" fill="#3c9ff0" />
    <path d="M10.4 5.6 14 13.5H7.6l4-1.6-1.2-6.3Z" fill="#0f78d4" />
  </Svg>
);

export const GoogleCloudMark = (p: P) => (
  <Svg {...p}>
    <path d="M10.3 5.2a3.6 3.6 0 0 0-6.6 2" stroke="#ea4335" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M3.7 7.2A2.7 2.7 0 0 0 4.8 12.5h2.4" stroke="#fbbc04" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M7.2 12.5h4.3a2.8 2.8 0 0 0 1.1-5.4" stroke="#34a853" strokeWidth="1.5" strokeLinecap="round" />
    <path d="M12.6 7.1a3.6 3.6 0 0 0-2.3-1.9" stroke="#4285f4" strokeWidth="1.5" strokeLinecap="round" />
  </Svg>
);

export const XaiMark = (p: P) => (
  <Svg {...p}>
    <path d="M3 3.5 12.5 13M13 3 8.6 7.4M3 13l3.4-3.4" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
  </Svg>
);
