/**
 * Story-only helpers: small simplified stand-ins for third-party marks seen in the recordings.
 * Components never import these; they receive icons through `icon` props.
 */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({ width: "1em", height: "1em", viewBox: "0 0 16 16", "aria-hidden": true, ...p }) as P;

export const NotionIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="1.5" y="1.5" width="13" height="13" rx="2.6" fill="#fff" stroke="#fff" />
    <rect x="2.6" y="2.6" width="10.8" height="10.8" rx="1.7" fill="#1c1c1e" />
    <path d="M5.6 11.3V4.9l4.8 6.2V4.7" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
  </svg>
);
export const GmailIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M1 4.2v8.3h2.6V7.1z" fill="#4285f4" />
    <path d="M15 4.2v8.3h-2.6V7.1z" fill="#34a853" />
    <path d="M1 4.2c0-1.2 1.4-1.9 2.4-1.1L8 6.6l4.6-3.5c1-.8 2.4-.1 2.4 1.1L8 9.6z" fill="#ea4335" />
    <path d="M12.4 7.1 15 4.2v1.2l-2.6 1.9z" fill="#fbbc04" />
  </svg>
);
export const HubSpotIcon = (p: P) => (
  <svg {...base(p)} fill="none" stroke="#ff7a59" strokeWidth="1.6" strokeLinecap="round">
    <circle cx="10.2" cy="10" r="2.9" />
    <path d="M10.2 7.1V4.4M7.9 8.2 3.6 4.6M8 12l-2.6 2" />
    <circle cx="10.2" cy="3.4" r="1.1" fill="#ff7a59" stroke="none" />
    <circle cx="2.9" cy="3.9" r="1.2" fill="#ff7a59" stroke="none" />
  </svg>
);
export const DriveIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5.6 2h4.8l5 8.6h-4.8z" fill="#00ac47" />
    <path d="M5.6 2 .6 10.6 3 14.6l5-8.5z" fill="#0f9d58" opacity=".85" />
    <path d="M5.4 10.6h10l-2.4 4H3z" fill="#34c279" />
  </svg>
);
export const StripeIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="1" y="1" width="14" height="14" rx="3" fill="#635bff" />
    <path d="M10.4 5.6C9.8 5.2 9 5 8.2 5 6.8 5 6 5.7 6 6.7c0 2.2 3.4 1.5 3.4 2.9 0 .6-.6.9-1.3.9-.8 0-1.7-.3-2.3-.8" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
);
export const SlackIcon = (p: P) => (
  <svg {...base(p)} strokeWidth="2.6" strokeLinecap="round" fill="none">
    <path d="M6 2.3v4.2" stroke="#36c5f0" />
    <path d="M2.3 10h4.2" stroke="#2eb67d" transform="translate(0 -4)" />
    <path d="M10 9.5v4.2" stroke="#ecb22e" />
    <path d="M9.5 6h4.2" stroke="#2eb67d" />
    <path d="M2.3 10h4.2" stroke="#e01e5a" />
  </svg>
);
export const GitHubIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor">
    <path d="M8 .7a7.3 7.3 0 0 0-2.3 14.2c.4.1.5-.2.5-.4v-1.300c-2 .4-2.500-.900-2.500-.900-.300-.800-.800-1.100-.800-1.100-.700-.400 0-.400 0-.400.700.100 1.100.700 1.100.700.700 1.100 1.700.800 2.100.600.100-.500.300-.800.500-1-1.600-.200-3.300-.800-3.300-3.600 0-.800.300-1.400.700-2-.100-.200-.300-.900.100-1.900 0 0 .600-.200 2 .700a7 7 0 0 1 3.600 0c1.400-.900 2-.700 2-.700.400 1 .200 1.700.100 1.900.500.500.700 1.200.700 2 0 2.800-1.700 3.400-3.300 3.600.300.200.500.700.500 1.400v2c0 .200.100.500.500.400A7.300 7.300 0 0 0 8 .700z" />
  </svg>
);
export const CalendarIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="1.5" y="1.5" width="13" height="13" rx="2.2" fill="#4285f4" />
    <rect x="4" y="4" width="8" height="8" rx=".6" fill="#fff" />
    <path d="M1.500 12h2.500v2.500H3.700a2.200 2.200 0 0 1-2.200-2.200z" fill="#188038" />
    <path d="M12 12h2.500v.3a2.200 2.200 0 0 1-2.200 2.200H12z" fill="#fbbc04" />
    <text x="8" y="10.400" textAnchor="middle" fontSize="5.400" fontWeight="700" fontFamily="Inter, sans-serif" fill="#4285f4">31</text>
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
export const JiraIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M14.300 1.700H8.200a2.800 2.800 0 0 0 2.800 2.800h1.100v1.100a2.800 2.800 0 0 0 2.800 2.800V2.300a.600.600 0 0 0-.600-.600z" fill="#2684ff" />
    <path d="M11.300 4.700H5.200A2.800 2.800 0 0 0 8 7.500h1.100v1.100a2.800 2.800 0 0 0 2.800 2.800V5.300a.600.600 0 0 0-.600-.600z" fill="#1f6fe0" />
    <path d="M8.300 7.700H2.200A2.800 2.800 0 0 0 5 10.500h1.100v1.100a2.800 2.800 0 0 0 2.800 2.800V8.300a.600.600 0 0 0-.600-.600z" fill="#1558bc" />
  </svg>
);
export const FigmaIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M5.700 1.500H8v4.300H5.700a2.150 2.150 0 0 1 0-4.300z" fill="#f24e1e" />
    <path d="M8 1.500h2.300a2.150 2.150 0 0 1 0 4.300H8z" fill="#ff7262" />
    <path d="M5.700 5.800H8v4.300H5.700a2.150 2.150 0 0 1 0-4.300z" fill="#a259ff" />
    <circle cx="10.200" cy="8" r="2.150" fill="#1abcfe" />
    <path d="M5.700 10.200H8v2.100a2.150 2.150 0 1 1-2.300-2.100z" fill="#0acf83" />
  </svg>
);
export const WikipediaIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="1.500" y="1.500" width="13" height="13" rx="2.600" fill="#fff" />
    <path d="M3.800 5.200 6 11l2-4.600L10 11l2.200-5.800" fill="none" stroke="#1c1c1e" strokeWidth="1.300" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);
export const AirbnbIcon = (p: P) => (
  <svg {...base(p)} fill="none" stroke="#ff5a5f" strokeWidth="1.400" strokeLinejoin="round">
    <path d="M8 2.200c-.900 0-1.300.800-2 2.200L3 10.600c-.700 1.600.200 3 1.700 3 1.300 0 2.300-1 3.300-2.400 1 1.400 2 2.400 3.300 2.400 1.500 0 2.400-1.400 1.700-3L10 4.400c-.700-1.400-1.100-2.200-2-2.200z" />
    <path d="M8 11.200c-1-1.300-1.600-2.300-1.600-3.200a1.600 1.600 0 0 1 3.200 0c0 .900-.600 1.900-1.600 3.200z" />
  </svg>
);
export const G2Icon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="8" cy="8" r="6.500" fill="#ff492c" />
    <path d="M10.800 6.300A3.300 3.300 0 1 0 11.300 9H8.600" fill="none" stroke="#fff" strokeWidth="1.400" strokeLinecap="round" />
  </svg>
);
export const FlightsIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="m1.500 9 12.300-5.300c.700-.300 1.300.400.900 1L9.300 13l-1.500-3.800z" fill="#4285f4" />
    <path d="m1.500 9 6.300.200 1.500 3.800z" fill="#1a56c4" />
  </svg>
);
export const VercelIcon = (p: P) => (
  <svg {...base(p)} fill="currentColor">
    <path d="M8 2.500 14.500 13.500h-13z" />
  </svg>
);
export const LinearIcon = (p: P) => (
  <svg {...base(p)}>
    <circle cx="8" cy="8" r="6.500" fill="#5e6ad2" />
    <path d="M3.300 9.300 6.700 12.700M3.800 6.300l5.900 5.900M5.600 4.300l6.100 6.100" stroke="#fff" strokeWidth="1.100" strokeLinecap="round" />
  </svg>
);
const file = (color: string, letter: string) => (p: P) => (
  <svg {...base(p)}>
    <rect x="1.500" y="1.500" width="13" height="13" rx="2.400" fill={color} />
    <text x="8" y="11.300" textAnchor="middle" fontSize="8.500" fontWeight="700" fontFamily="Inter, sans-serif" fill="#fff">{letter}</text>
  </svg>
);
export const ExcelIcon = file("#1d9f5b", "X");
export const WordIcon = file("#2b6fd6", "W");
export const PdfIcon = file("#d93025", "P");
export const FolderIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M1.500 4c0-.800.700-1.500 1.500-1.500h3l1.500 1.500H13c.800 0 1.500.700 1.500 1.500v6.500c0 .800-.700 1.500-1.500 1.500H3c-.800 0-1.500-.700-1.500-1.500z" fill="#58b4f5" />
    <path d="M1.500 6h13v6c0 .800-.700 1.500-1.500 1.500H3c-.800 0-1.500-.700-1.500-1.500z" fill="#7cc8ff" />
  </svg>
);
