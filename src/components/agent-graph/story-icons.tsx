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

export const ClaudeGlyph = (p: P) => (
  <Svg {...p}>
    <g stroke="#d97757" strokeWidth="1.5" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <line key={a} x1="8" y1="1.6" x2="8" y2="14.4" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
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

export const GoogleGlyph = (p: P) => (
  <Svg {...p}>
    <path d="M14.5 8.2c0-.5 0-.9-.1-1.3H8v2.5h3.6a3.1 3.1 0 0 1-1.3 2v1.7h2.2c1.3-1.2 2-2.9 2-4.9Z" fill="#4285F4" />
    <path d="M8 14.8c1.8 0 3.4-.6 4.5-1.7l-2.2-1.7c-.6.4-1.4.7-2.3.7-1.8 0-3.3-1.2-3.8-2.8H1.9V11A6.8 6.8 0 0 0 8 14.8Z" fill="#34A853" />
    <path d="M4.2 9.3a4 4 0 0 1 0-2.6V5H1.9a6.8 6.8 0 0 0 0 6l2.3-1.7Z" fill="#FBBC05" />
    <path d="M8 3.9c1 0 1.9.3 2.6 1l2-2A6.8 6.8 0 0 0 1.9 5l2.3 1.7C4.700 5.100 6.200 3.900 8 3.900Z" fill="#EA4335" />
  </Svg>
);

export const NotionGlyph = (p: P) => (
  <Svg {...p}>
    <rect x="2" y="2" width="12" height="12" rx="2" fill="#ececee" />
    <rect x="3.2" y="3.2" width="9.6" height="9.6" rx="1" fill="#1b1b1d" />
    <path d="M5.8 11V5.400L10.2 11V5.400" stroke="#ececee" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" />
  </Svg>
);

export const SlackGlyph = (p: P) => (
  <Svg {...p}>
    <rect x="6" y="1.5" width="2.6" height="6" rx="1.3" fill="#36C5F0" />
    <rect x="1.5" y="6" width="6" height="2.600" rx="1.3" fill="#36C5F0" opacity=".001" />
    <rect x="1.500" y="7.400" width="6" height="2.6" rx="1.3" fill="#E01E5A" />
    <rect x="7.4" y="8.5" width="2.6" height="6" rx="1.3" fill="#ECB22E" />
    <rect x="8.5" y="6" width="6" height="2.6" rx="1.3" fill="#2EB67D" />
    <circle cx="4.200" cy="4.600" r="1.3" fill="#36C5F0" />
    <circle cx="11.4" cy="4.200" r="1.3" fill="#2EB67D" />
    <circle cx="11.800" cy="11.400" r="1.3" fill="#ECB22E" />
    <circle cx="4.600" cy="11.800" r="1.3" fill="#E01E5A" />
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

export const LinearGlyph = (p: P) => (
  <Svg {...p}>
    <circle cx="8" cy="8" r="6.500" fill="#5E6AD2" />
    <path d="M2.600 9.500 6.500 13.400M2.200 6.600l7.200 7.200M3.400 4.200l8.400 8.400" stroke="#1b1b1d" strokeWidth=".9" opacity=".55" />
  </Svg>
);

export const HubSpotGlyph = ({ color = "#ff7a59", ...p }: P & { color?: string }) => (
  <Svg {...p}>
    <g stroke={color} strokeWidth="1.400" strokeLinecap="round">
      <circle cx="10" cy="9.800" r="2.600" />
      <path d="M10 7.200V4.400M7.900 8.300 3.600 5M7.900 11.600l-2.300 2" />
    </g>
    <circle cx="10" cy="3.400" r="1.200" fill={color} />
    <circle cx="3" cy="4.400" r="1.200" fill={color} />
  </Svg>
);

export const StripeGlyph = (p: P) => (
  <Svg {...p}>
    <rect x="1.500" y="1.500" width="13" height="13" rx="3" fill="#635BFF" />
    <path
      d="M10.300 6.200c-.500-.500-1.300-.800-2.200-.800-1 0-1.700.500-1.700 1.200 0 1.700 4 .900 4 3 0 1-.900 1.700-2.300 1.700-1 0-1.900-.300-2.500-.900"
      stroke="#fff"
      strokeWidth="1.400"
      strokeLinecap="round"
    />
  </Svg>
);

export const GmailGlyph = (p: P) => (
  <Svg {...p}>
    <path d="M2 4.200v8.300h2.400V7.300L8 10l3.600-2.700v5.200H14V4.200L8 8.600 2 4.200Z" fill="#EA4335" />
    <path d="M2 4.200v8.300h2.400V6L2 4.200Z" fill="#4285F4" />
    <path d="M14 4.200v8.300h-2.400V6L14 4.200Z" fill="#34A853" />
  </Svg>
);

export const MistralGlyph = (p: P) => (
  <Svg {...p}>
    <rect x="2" y="2" width="3" height="12" fill="#ff7000" />
    <rect x="11" y="2" width="3" height="12" fill="#ff7000" />
    <rect x="5" y="5" width="2" height="3" fill="#ffaf00" />
    <rect x="9" y="5" width="2" height="3" fill="#ffaf00" />
    <rect x="7" y="8" width="2" height="3" fill="#ffd800" />
  </Svg>
);

export const MetaGlyph = (p: P) => (
  <Svg {...p}>
    <path
      d="M1.800 10c0-3 1.200-5.500 2.900-5.500 2.400 0 4.200 7 6.600 7 1.700 0 2.900-.800 2.900-2.600 0-2.200-1.200-4.400-2.900-4.400-2.400 0-4.200 7-6.600 7-1.700 0-2.900-.300-2.900-1.500Z"
      stroke="#0081FB"
      strokeWidth="1.500"
      strokeLinejoin="round"
    />
  </Svg>
);

/** Two offset squares: the "You" pixel mark from the recordings. */
export const YouGlyph = ({ color = "#111113", ...p }: P & { color?: string }) => (
  <Svg {...p}>
    <path fill={color} d="M6 2.500h7.500V10H10v3.500H2.500V6H6V2.500Zm0 3.500v4h4V6H6Z" fillRule="evenodd" />
    <rect x="6" y="6" width="4" height="4" fill={color} opacity="0" />
  </Svg>
);
