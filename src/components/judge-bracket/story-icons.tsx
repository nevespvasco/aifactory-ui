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
  <Svg className="text-white/62" {...p}>
    <path
      d="M8 1.4v13.2M2.3 4.7l11.4 6.6M2.3 11.3l11.4-6.6"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
  </Svg>
);

export const OpenAIGlyph = (p: P) => (
  <Svg className="text-white" {...p}>
    <path
      d="M8 1.8c2 0 3.5 1.4 3.5 3.2v3.6L8 10.7M8 14.2c-2 0-3.5-1.4-3.5-3.2V7.4L8 5.3M13.2 5l-3.1 1.8M2.8 11l3.1-1.8"
      stroke="currentColor"
      strokeWidth="1"
      fill="none"
      strokeLinecap="round"
    />
  </Svg>
);

export const GeminiGlyph = (p: P) => (
  <Svg className="text-white/62" {...p}>
    <path d="M8 1c.2 2 .8 3.2 1.4 4.2L8 8Z" fill="currentColor" />
    <path d="M15 8c-2 .2-3.200.8-4.200 1.400L8 8Z" fill="currentColor" />
    <path d="M8 15c-.2-2-.8-3.200-1.400-4.200L8 8Z" fill="currentColor" />
    <path d="M1 8c2-.2 3.200-.8 4.200-1.400L8 8Z" fill="currentColor" />
    <path d="M9.400 5.200C10.800 6.400 12.800 7.600 15 8L8 8Z" fill="currentColor" opacity="0.7" />
    <path d="M6.600 10.800C5.200 9.600 3.200 8.400 1 8L8 8Z" fill="currentColor" opacity="0.7" />
  </Svg>
);

export const GrokGlyph = (p: P) => (
  <Svg className="text-white" {...p}>
    <g stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
      <path d="M12.2 5.6A4.8 4.8 0 1 1 9.8 3.4" />
      <path d="M3.2 13.6 13.4 2.6" />
    </g>
  </Svg>
);
