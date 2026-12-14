/**
 * Story-only helpers: simplified stand-ins for the channel marks seen in the reference.
 * The component never imports these; it receives icons through `source.icon`.
 */
import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (p: P) => ({ width: "1em", height: "1em", viewBox: "0 0 16 16", "aria-hidden": true, ...p }) as P;

export const GmailIcon = (p: P) => (
  <svg {...base(p)}>
    <path d="M1 4.6v7.9c0 .5.4.9.9.9h2.2V7.1z" fill="#4285f4" />
    <path d="M15 4.6v7.9c0 .5-.4.9-.9.9h-2.2V7.1z" fill="#34a853" />
    <path d="M4.1 7.1 8 10l3.9-2.9V3.9L8 6.8 4.1 3.9z" fill="#ea4335" />
    <path d="M1 4.6C1 3.4 2.4 2.7 3.4 3.5l.7.4v3.2L1 4.8z" fill="#c5221f" />
    <path d="M15 4.6c0-1.2-1.4-1.9-2.4-1.1l-.7.4v3.2L15 4.8z" fill="#fbbc04" />
  </svg>
);
export const IntercomIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="1" y="1" width="14" height="14" rx="3.2" fill="#1f8ded" />
    <path d="M4.6 5v4M6.5 4.4v5.2M8 4.2v5.6M9.5 4.4v5.2M11.4 5v4" stroke="#fff" strokeWidth="1" strokeLinecap="round" />
    <path d="M4.2 10.9c2.4 1.3 5.2 1.3 7.6 0" stroke="#fff" strokeWidth="1" fill="none" strokeLinecap="round" />
  </svg>
);
export const SlackIcon = (p: P) => (
  <svg {...base(p)}>
    <g fill="#e01e5a">
      <rect x="1" y="8.9" width="2.6" height="2.6" rx="1.3" />
      <rect x="4.3" y="8.9" width="2.6" height="6" rx="1.3" />
    </g>
    <g fill="#36c5f0">
      <rect x="4.3" y="1" width="2.6" height="2.6" rx="1.3" />
      <rect x="1" y="4.3" width="6" height="2.6" rx="1.3" />
    </g>
    <g fill="#2eb67d">
      <rect x="12.4" y="4.3" width="2.6" height="2.6" rx="1.3" />
      <rect x="9.1" y="1" width="2.6" height="6" rx="1.3" />
    </g>
    <g fill="#ecb22e">
      <rect x="9.1" y="12.4" width="2.6" height="2.6" rx="1.3" />
      <rect x="9.1" y="9.1" width="6" height="2.6" rx="1.3" />
    </g>
  </svg>
);
export const LinearIcon = (p: P) => (
  <svg {...base(p)}>
    <path
      d="M1.3 9.3 6.7 14.7A6.9 6.9 0 0 1 1.3 9.3zM1.1 7.2l7.7 7.7a6.9 6.9 0 0 0 1.6-.3L1.4 5.6a6.9 6.9 0 0 0-.3 1.6zM2 4.4l9.6 9.6c.4-.2.8-.5 1.1-.8L2.8 3.3c-.3.3-.6.7-.8 1.1zM3.9 2.3A6.9 6.9 0 1 1 13.7 12.1z"
      fill="#8c95f2"
    />
  </svg>
);
export const StripeIcon = (p: P) => (
  <svg {...base(p)}>
    <rect x="1" y="1" width="14" height="14" rx="3" fill="#635bff" />
    <path
      d="M10.4 5.6C9.8 5.2 9 5 8.2 5 6.8 5 6 5.7 6 6.7c0 2.2 3.4 1.5 3.4 2.9 0 .6-.6.9-1.3.9-.8 0-1.7-.3-2.3-.8"
      fill="none"
      stroke="#fff"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  </svg>
);
export const HubSpotIcon = (p: P) => (
  <svg {...base(p)}>
    <path
      d="M11.3 5.5V4a1.1 1.1 0 1 0-1.2 0v1.5a3.3 3.3 0 0 0-1.6.7L4.2 2.9a1.3 1.3 0 1 0-.6.8L7.8 7a3.3 3.3 0 0 0 .1 3.7l-1.3 1.3a1 1 0 1 0 .8.8l1.3-1.3a3.3 3.3 0 1 0 2.6-6zm-.6 5.1a1.7 1.7 0 1 1 0-3.4 1.7 1.7 0 0 1 0 3.4z"
      fill="#ff7a59"
    />
  </svg>
);
