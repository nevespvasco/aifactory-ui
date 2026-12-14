/**
 * Story-only helpers: simplified stand-ins for third-party marks seen in the recording.
 * The component never imports these; it receives icons through `icon` / `model` props.
 */
import { useId, type SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({ width: "1em", height: "1em", viewBox: "0 0 16 16", "aria-hidden": true, ...p }) as P;

export const NotionIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="1.5" y="1.5" width="13" height="13" rx="2.6" fill="#fff" stroke="#fff" />
    <rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.7" fill="#1c1c1e" />
    <path d="M5.6 11.3V4.9l4.8 6.2V4.7" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);
export const GitHubIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor">
    <path d="M8 .7a7.3 7.3 0 0 0-2.3 14.2c.4.1.5-.2.5-.4v-1.300c-2 .4-2.500-.900-2.500-.900-.300-.800-.800-1.100-.800-1.100-.700-.400 0-.400 0-.400.700.100 1.100.700 1.100.700.700 1.100 1.700.800 2.100.600.100-.500.300-.800.500-1-1.600-.200-3.300-.800-3.300-3.600 0-.800.300-1.400.700-2-.100-.200-.300-.900.100-1.900 0 0 .600-.200 2 .700a7 7 0 0 1 3.600 0c1.400-.900 2-.700 2-.700.400 1 .200 1.700.100 1.900.500.500.700 1.200.700 2 0 2.800-1.700 3.400-3.300 3.600.300.200.500.700.500 1.400v2c0 .200.100.500.500.400A7.300 7.300 0 0 0 8 .700z" />
  </svg>
);
export const ClaudeIcon = (p: P) => (
  <svg {...base(p)} stroke="#d97757" strokeWidth="1.700" strokeLinecap="round">
    <path d="M8 1.800v12.400M1.800 8h12.400M3.600 3.600l8.800 8.800M12.400 3.600l-8.800 8.800M5.500 2.300l5 11.400M2.300 10.500l11.400-5" />
  </svg>
);
export const OpenAIIcon = (p: P) => (
  <svg {...base(p)} fill="none" stroke="currentColor" strokeWidth="1.150">
    <circle cx="8" cy="8" r="6.300" />
    <path d="M8 1.700 5.300 6.400 8 11l2.700-4.600zM2.500 11.200h5.400l2.700-4.700M13.500 11.200 10.800 6.500H5.300" strokeLinejoin="round" />
  </svg>
);
export const GeminiIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M8 1c.5 3.800 3.200 6.500 7 7-3.800.5-6.500 3.200-7 7-.5-3.800-3.200-6.500-7-7 3.800-.5 6.500-3.200 7-7z" fill="#4a8cff" />
  </svg>
);
export const LinearIcon = (p: P) => {
  const clipId = useId();
  return (
  <svg {...base(p)}>
    <defs>
      <clipPath id={clipId}>
        <circle cx="8" cy="8" r="6.6" />
      </clipPath>
    </defs>
    <circle cx="8" cy="8" r="6.6" fill="#5e6ad2" />
    <g clipPath={`url(#${clipId})`} stroke="#1d2030" strokeWidth="1.1">
      <path d="M0 6 10 16M0 2.5l13.5 13.5M2.5 0 16 13.5M6 0l10 10" />
    </g>
  </svg>
);
};
export const TerminalIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="1" y="1.5" width="14" height="13" rx="3" fill="#2c2c30" />
    <path d="M4.6 6.2 6.8 8 4.6 9.8M8.4 10.3h3" fill="none" stroke="#e8e8e9" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const GlobeIcon = (p: P) => (
  <svg {...base(p)} fill="none" stroke="#3d9bff" strokeWidth="1.3">
    <circle cx="8" cy="8" r="6.4" />
    <path d="M1.6 8h12.8M8 1.6c-3.2 3.6-3.2 9.2 0 12.8M8 1.6c3.2 3.6 3.2 9.2 0 12.8" />
  </svg>
);
