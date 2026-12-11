import type { SVGProps } from "react";

/** Arrow pointer with a light outline (the "collaborator cursor" look). */
export function ArrowCursor({ fill = "#15161c", stroke = "#f4f4f6", ...p }: SVGProps<SVGSVGElement> & { fill?: string; stroke?: string }) {
  return (
    <svg width="30" height="34" viewBox="0 0 30 34" fill="none" aria-hidden {...p}>
      <path d="M5 3.5 24.5 17l-8.2 1.6-4.3 8.4z" fill={fill} stroke={stroke} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}

/** Small hand pointer used by the inspector overlays. */
export function HandCursor(p: SVGProps<SVGSVGElement>) {
  return (
    <svg width="16" height="18" viewBox="0 0 16 18" fill="#2b2d33" stroke="#e8e8ea" strokeWidth="1" strokeLinejoin="round" aria-hidden {...p}>
      <path d="M6 1.5a1.2 1.2 0 0 1 2.4 0V7l.7-.2a1.2 1.2 0 0 1 1.5.8l.2-.1a1.2 1.2 0 0 1 1.5.9l.3-.1a1.2 1.2 0 0 1 1.4 1.2V12c0 2.5-1.6 4.5-4.2 4.5H8.2c-1.4 0-2.4-.6-3.2-1.6L2.4 11a1.2 1.2 0 0 1 1.8-1.5L6 11z" />
    </svg>
  );
}
