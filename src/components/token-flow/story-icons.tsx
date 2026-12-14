/**
 * Story-only marks for the Token Flow recording. Not exported from the package;
 * the component receives icons through `icon` / `badges` props.
 */
import { useId, type CSSProperties, type SVGProps } from "react";

// api-audit-ignore copy "PDF" is the artwork of a story-only file icon, not UI text

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({ width: "1em", height: "1em", viewBox: "0 0 16 16", "aria-hidden": true, ...p }) as P;

const DOT_DELAYS = ["0.12s", "0.12s", "0.36s", "0.24s", "0.48s"];
const DOT_AT = [
  [4.5, 0],
  [0, 4.5],
  [9, 4.5],
  [0, 9],
  [9, 9],
];

/** Five-pixel mark; `pulse` plays the staggered loop of the reference. */
export const DotsMark = ({ color = "#4d8dff", pulse = false, alpha = 0.85, colorLight = color }: { color?: string; colorLight?: string; pulse?: boolean; alpha?: number } & Partial<P>) => (
  <span aria-hidden className="relative block size-3">
    {DOT_AT.map(([x, y], i) => (
      <i
        key={i}
        className={`absolute block size-[3px] rounded-[1px] bg-[color-mix(in_srgb,var(--d)_var(--a),transparent)] light:bg-[color-mix(in_srgb,var(--dl)_var(--a),transparent)] ${pulse ? "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]" : ""}`}
        style={{ left: x, top: y, "--d": color, "--dl": colorLight, "--a": `${alpha * 100}%`, animationDelay: pulse ? DOT_DELAYS[i] : undefined } as CSSProperties}
      />
    ))}
  </span>
);

export const AvatarMark = (p: P) => {
  const gradient = useId();
  return (
  <svg {...base({ style: { width: 18, height: 18 }, ...p })}>
    <defs>
      <linearGradient id={gradient} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stopColor="#8fa6d8" />
        <stop offset="1" stopColor="#5a6aa0" />
      </linearGradient>
    </defs>
    <circle cx="8" cy="8" r="7.5" fill={`url(#${gradient})`} />
    <circle cx="8" cy="6.6" r="2.6" fill="#e8c4a8" />
    <path d="M3.2 13.4c.9-2.3 2.700-3.300 4.800-3.300s3.900 1 4.800 3.300A7.300 7.300 0 0 1 8 15.500a7.300 7.300 0 0 1-4.800-2.100z" fill="#2d3550" />
    <path d="M5.300 6.100c.2-1.900 1.300-2.700 2.700-2.700s2.600.8 2.700 2.700c-.8-.9-1.600-1.200-2.700-1.200S6.100 5.200 5.300 6.100z" fill="#3b2a22" />
  </svg>
  );
};

export const PdfMark = (p: P) => (
  <svg {...base({ viewBox: "0 0 16 20", style: { width: 16, height: 20 }, ...p })}>
    <path d="M3 1.5h6.500L13 5v13a.8.8 0 0 1-.8.8H3.800A.8.8 0 0 1 3 18z" fill="#4a4a4d" />
    <path d="M9.500 1.500V5H13" fill="#5c5c60" />
    {/* "PDF" drawn as strokes: SVG <text> would count as visible text of the control that holds the icon. */}
    <path d="M4.700 14.300v-2.600h.9a.8.8 0 0 1 0 1.600h-.9M7.300 11.700v2.600h.6a1.300 1.300 0 0 0 0-2.600zM10.200 14.300v-2.600h1.700M10.200 12.900h1.300" fill="none" stroke="#e5534b" strokeWidth=".6" strokeLinejoin="round" />
  </svg>
);

export const ClaudeMark = (p: P) => (
  <svg {...base(p)} stroke="#d97757" strokeWidth="1.5" strokeLinecap="round">
    <path d="M8 1.800v12.400M1.800 8h12.400M3.600 3.600l8.800 8.800M12.400 3.600l-8.800 8.800M5.500 2.300l5 11.400M2.300 10.500l11.400-5" />
  </svg>
);

export const OpenAIMark = (p: P) => (
  <svg {...base(p)} fill="none" stroke="#111" strokeWidth="1.15" strokeLinejoin="round">
    <path d="M6.200 2.300a3 3 0 0 1 4.700 1.600 3 3 0 0 1 2.300 4.400 3 3 0 0 1-2.400 4.400 3 3 0 0 1-4.700 1 3 3 0 0 1-4-2.700 3 3 0 0 1-.4-4.800 3 3 0 0 1 4.500-3.900z" />
    <path d="M6.300 4.300v5l3.900 2.200M9.700 3.900 5.400 6.300v4.400M12.300 6.200 8 8.700l-3.900-2.200M9.700 11.800V6.900L5.800 4.700M3.800 9.800 8 7.300l3.900 2.200" />
  </svg>
);

export const GeminiMark = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 1c.5 3.800 3.200 6.500 7 7-3.800.5-6.500 3.200-7 7-.5-3.800-3.200-6.500-7-7 3.800-.5 6.500-3.200 7-7z" fill="#3b7cf6" />
  </svg>
);

export const GitHubMark = (p: P) => (
  <svg {...base(p)} fill="#111">
    <path d="M8 .9a7.100 7.100 0 0 0-2.200 13.900c.4.1.5-.2.5-.4v-1.300c-2 .4-2.400-.900-2.400-.900-.300-.800-.800-1.100-.800-1.100-.700-.500 0-.500 0-.500.700.100 1.100.800 1.100.800.600 1.100 1.700.800 2.100.600.100-.500.300-.800.500-1-1.600-.200-3.200-.800-3.200-3.500 0-.800.300-1.400.700-1.900-.100-.200-.300-.900.100-1.900 0 0 .600-.200 2 .700a6.800 6.800 0 0 1 3.600 0c1.400-.900 2-.700 2-.700.400 1 .200 1.700.100 1.900.500.500.700 1.100.700 1.900 0 2.700-1.700 3.300-3.200 3.500.300.200.500.700.500 1.300v2c0 .200.100.500.500.400A7.100 7.100 0 0 0 8 .900z" />
  </svg>
);

export const LinearMark = (p: P) => (
  <svg {...base(p)}>
    <circle cx="8" cy="8" r="6.500" fill="#5e6ad2" />
    <path d="M3.300 9.300 6.700 12.700M3.800 6.300l5.900 5.900M5.600 4.300l6.100 6.100" stroke="#fff" strokeWidth="1.100" strokeLinecap="round" />
  </svg>
);

export const NotionMark = (p: P) => (
  <svg {...base(p)}>
    <rect x="2" y="2" width="12" height="12" rx="2.400" fill="#fff" stroke="#111" strokeWidth="1.300" />
    <path d="M5.700 11.200V5l4.600 6.200V4.800" fill="none" stroke="#111" strokeWidth="1.400" strokeLinejoin="round" />
  </svg>
);
