/**
 * Simplified provider glyphs used only by the stories (the component takes them as `icon` ReactNode props).
 * Not exported from the package.
 */
import type { ReactNode, SVGProps } from "react";

type P = Omit<SVGProps<SVGSVGElement>, "ref">;
const Svg = ({ children, ...p }: P & { children: ReactNode }) => (
  <svg width={11} height={11} viewBox="0 0 16 16" fill="none" aria-hidden {...p}>
    {children}
  </svg>
);

export const ClaudeMark = () => (
  <Svg className="text-fg-soft">
    <path
      d="M8 1.4v13.2M2.3 4.7l11.4 6.6M2.3 11.3l11.4-6.6M4.7 2.3l6.6 11.4M11.3 2.3 4.7 13.7M1.4 8h13.2"
      stroke="#d97757"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
  </Svg>
);

export const NotionMark = () => (
  <Svg className="text-fg">
    <path
      fill="currentColor"
      fillRule="evenodd"
      d="M3.5 1.8h7.2l2.8 2.4v8.6a1.4 1.4 0 0 1-1.4 1.4H3.5a1.4 1.4 0 0 1-1.4-1.4V3.2a1.4 1.4 0 0 1 1.4-1.4Zm1.6 3v6.6h1.3V7.1l3.6 4.3h1.1V4.8H9.8v4.3L6.2 4.8H5.1Z"
    />
  </Svg>
);

export const GitHubMark = () => (
  <Svg className="text-fg" viewBox="1.1 1.1 13.8 13.8">
    <path
      fill="currentColor"
      d="M8 1.2a6.9 6.9 0 0 0-2.2 13.4c.35.06.48-.15.48-.33v-1.3c-1.9.42-2.3-.8-2.3-.8-.3-.8-.76-1-.76-1-.63-.43.05-.42.05-.42.7.05 1.06.7 1.06.7.6 1.06 1.62.76 2 .58.07-.45.25-.76.45-.93-1.53-.17-3.14-.76-3.14-3.4 0-.76.27-1.37.7-1.85-.06-.18-.3-.88.08-1.83 0 0 .58-.18 1.9.7a6.5 6.5 0 0 1 3.44 0c1.3-.88 1.9-.7 1.9-.7.37.95.13 1.65.06 1.83.44.48.7 1.1.7 1.85 0 2.65-1.6 3.23-3.15 3.4.25.22.48.64.48 1.3v1.9c0 .18.12.4.48.33A6.9 6.9 0 0 0 8 1.2Z"
    />
  </Svg>
);

export const GeminiMark = () => (
  <Svg className="text-fg-soft">
    <path d="M8 1c.5 3.9 3.1 6.5 7 7-3.9.5-6.5 3.1-7 7-.5-3.9-3.1-6.5-7-7 3.9-.5 6.5-3.1 7-7Z" fill="#2f6bff" />
  </Svg>
);

export const GlobeMark = () => (
  <Svg className="text-fg-soft">
    <circle cx="8" cy="8" r="6.2" stroke="#1a86ff" strokeWidth="1.2" />
    <path d="M1.8 8h12.4M8 1.8c1.7 1.8 2.5 3.8 2.5 6.2S9.7 12.4 8 14.2C6.3 12.4 5.5 10.4 5.5 8S6.3 3.6 8 1.8Z" stroke="#1a86ff" strokeWidth="1.2" />
  </Svg>
);

export const OpenAIMark = () => (
  <Svg className="text-fg">
    <path
      stroke="currentColor"
      strokeWidth="1.1"
      strokeLinejoin="round"
      d="M6.2 5.9V4.4a2.3 2.3 0 0 1 4.5-.6 2.3 2.3 0 0 1 2.7 3.2 2.3 2.3 0 0 1-1.3 3.9 2.3 2.3 0 0 1-4.1 2.3 2.3 2.3 0 0 1-3.8-1.6 2.3 2.3 0 0 1-1.6-3.8 2.3 2.3 0 0 1 2.3-4.1m3.9 5.9L6.2 9.4V5.9l2.9-1.7 2.9 1.7v3.5l-3 1.7"
    />
  </Svg>
);

export const ShellMark = () => (
  <Svg className="text-fg-soft">
    <rect x="1.5" y="2.5" width="13" height="11" rx="2.5" fill="currentColor" fillOpacity="0.16" />
    <path d="M4.5 6l2.3 2-2.3 2M8.3 10.3h3.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);
