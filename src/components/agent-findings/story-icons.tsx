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
        <path key={a} d="M5.300 3.400a3.100 3.100 0 0 1 5.700 1.300v3.600L8 10" transform={`rotate(${a} 8 8)`} strokeLinecap="round" />
      ))}
    </g>
  </Svg>
);

export const GeminiMark = (p: P) => (
  <Svg {...p}>
    <path d="M8 1c.5 3.900 3.100 6.500 7 7-3.900.5-6.500 3.100-7 7-.5-3.900-3.100-6.500-7-7 3.900-.5 6.500-3.100 7-7Z" fill="#2f6bff" />
  </Svg>
);

export const TerminalMark = (p: P) => (
  <Svg {...p}>
    <rect x="1.500" y="2.500" width="13" height="11" rx="2.500" fill="#2a2a2d" />
    <path d="M4.500 6l2.300 2-2.300 2M8.300 10.300h3.200" stroke="#ececee" strokeWidth="1.300" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

export const NotionMark = (p: P) => (
  <Svg {...p}>
    <rect x="2" y="2" width="12" height="12" rx="2" fill="#ececee" />
    <rect x="3.200" y="3.200" width="9.600" height="9.600" rx="1" fill="#1b1b1d" />
    <path d="M5.800 11V5.400l4.400 5.600V5.400" stroke="#ececee" strokeWidth="1.300" strokeLinejoin="round" strokeLinecap="round" />
  </Svg>
);

export const SlackMark = (p: P) => (
  <Svg {...p}>
    <rect x="6" y="1.500" width="2.600" height="6" rx="1.300" fill="#36C5F0" />
    <rect x="1.500" y="7.400" width="6" height="2.600" rx="1.300" fill="#E01E5A" />
    <rect x="7.400" y="8.500" width="2.600" height="6" rx="1.300" fill="#ECB22E" />
    <rect x="8.500" y="6" width="6" height="2.600" rx="1.300" fill="#2EB67D" />
    <circle cx="4.200" cy="4.600" r="1.300" fill="#36C5F0" />
    <circle cx="11.400" cy="4.200" r="1.300" fill="#2EB67D" />
    <circle cx="11.800" cy="11.400" r="1.300" fill="#ECB22E" />
    <circle cx="4.600" cy="11.800" r="1.300" fill="#E01E5A" />
  </Svg>
);

export const FigmaMark = (p: P) => (
  <Svg {...p}>
    <path d="M5.500 1.500H8v4.300H5.500a2.150 2.150 0 0 1 0-4.300Z" fill="#F24E1E" />
    <path d="M8 1.500h2.500a2.150 2.150 0 0 1 0 4.300H8V1.500Z" fill="#FF7262" />
    <path d="M5.500 5.800H8v4.300H5.500a2.150 2.150 0 0 1 0-4.300Z" fill="#A259FF" />
    <circle cx="10.400" cy="7.950" r="2.150" fill="#1ABCFE" />
    <path d="M5.500 10.100H8v2.200a2.200 2.200 0 1 1-2.500-2.200Z" fill="#0ACF83" />
  </Svg>
);

export const GitHubMark = (p: P) => (
  <Svg {...p}>
    <path
      fill="#ececee"
      d="M8 1.200a6.900 6.900 0 0 0-2.200 13.400c.35.06.48-.15.48-.33v-1.300c-1.900.42-2.300-.8-2.300-.8-.3-.8-.76-1-.76-1-.63-.43.05-.42.05-.42.7.05 1.060.7 1.060.7.6 1.060 1.620.76 2 .58.07-.45.25-.76.45-.93-1.530-.17-3.140-.76-3.140-3.400 0-.76.27-1.370.7-1.850-.06-.18-.3-.88.08-1.830 0 0 .58-.18 1.900.7a6.500 6.500 0 0 1 3.440 0c1.300-.88 1.900-.7 1.900-.7.37.95.13 1.650.06 1.830.44.48.7 1.100.7 1.850 0 2.650-1.600 3.230-3.150 3.400.25.22.48.64.48 1.300v1.900c0 .18.12.4.48.33A6.900 6.900 0 0 0 8 1.200Z"
    />
  </Svg>
);

export const HubSpotMark = (p: P) => (
  <Svg {...p}>
    <g stroke="#ff7a59" strokeWidth="1.400" strokeLinecap="round">
      <circle cx="10" cy="9.800" r="2.600" />
      <path d="M10 7.200V4.400M7.900 8.300 3.600 5M7.900 11.600l-2.300 2" />
    </g>
    <circle cx="10" cy="3.400" r="1.200" fill="#ff7a59" />
    <circle cx="3" cy="4.400" r="1.200" fill="#ff7a59" />
  </Svg>
);

export const StripeMark = (p: P) => (
  <Svg {...p}>
    <rect x="1.500" y="1.500" width="13" height="13" rx="3" fill="#635BFF" />
    <path
      d="M10.300 6.200c-.5-.5-1.300-.8-2.200-.8-1 0-1.700.5-1.700 1.200 0 1.700 4 .9 4 3 0 1-.9 1.700-2.300 1.700-1 0-1.900-.3-2.500-.9"
      stroke="#fff"
      strokeWidth="1.400"
      strokeLinecap="round"
    />
  </Svg>
);
