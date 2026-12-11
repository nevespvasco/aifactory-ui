/**
 * Shared simplified brand / model marks for the Illustrations group (hand-drawn SVG, 16x16 viewBox).
 * Marks that already exist in `@/components/autonomy-dial/brandIcons` are re-exported, not redrawn.
 */
import type { SVGProps } from "react";

export {
  NotionIcon, HubSpotIcon, DriveIcon, StripeIcon, SlackIcon, GitHubIcon, CalendarIcon, ClaudeIcon,
  FigmaIcon, LinearIcon, VercelIcon, JiraIcon,
} from "@/components/autonomy-dial/brandIcons";

type P = SVGProps<SVGSVGElement>;
const b = (p: P) => ({ width: "1em", height: "1em", viewBox: "0 0 16 16", "aria-hidden": true, ...p }) as P;

/** Eight-petal flower used as the product mark in the integration illustrations. */
export const FlowerMark = (p: P) => (
  <svg {...b(p)} fill="currentColor">
    <path d="M8 1.2c1.5 0 2.2 1.2 2.2 2.4L8 6.2 5.8 3.6C5.8 2.4 6.5 1.2 8 1.2Z" />
    <path d="M8 14.8c-1.5 0-2.2-1.2-2.2-2.4L8 9.8l2.2 2.6c0 1.2-.7 2.4-2.2 2.4Z" />
    <path d="M1.2 8c0-1.5 1.2-2.2 2.4-2.2L6.2 8l-2.6 2.2C2.4 10.2 1.2 9.5 1.2 8Z" />
    <path d="M14.8 8c0 1.5-1.2 2.2-2.4 2.2L9.8 8l2.6-2.2c1.2 0 2.4.7 2.4 2.2Z" />
    <circle cx="8" cy="8" r="1.2" opacity=".5" />
  </svg>
);
/** Open ring crossed by a thin blade (brand mark of the orbit illustrations). */
export const SlashMark = (p: P) => (
  <svg {...b(p)}>
    <g fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round">
      <path d="M11.770 5.750A4.500 4.500 0 0 1 5.550 11.970M4.230 10.650A4.500 4.500 0 0 1 10.450 4.430" />
    </g>
    <path d="M1.200 15.200 6.250 9.220 8.970 6.420 14.800 1.200 9.760 7.180 7.030 9.980z" fill="currentColor" />
  </svg>
);
/** Gmail "M" in the multicolour style: red body, pink and amber top corners, green to blue right leg. */
export const GmailIcon = (p: P) => (
  <svg {...b(p)}>
    <defs>
      <clipPath id="logos-gmail-m">
        <path d="M1 4.600C1 3.400 1.900 2.400 3 2.400c.5 0 .9.150 1.300.500L8 6.200l3.700-3.300c.4-.35.8-.5 1.300-.5 1.100 0 2 1 2 2.200v8c0 .5-.4 1-1 1h-2.100V6.800L8 10.600 4.100 6.800v6.800H2c-.6 0-1-.5-1-1z" />
      </clipPath>
      <radialGradient id="logos-gmail-pink" cx="3" cy="3.600" r="3.600" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#ff62b0" /><stop offset="1" stopColor="#ff62b0" stopOpacity="0" />
      </radialGradient>
      <radialGradient id="logos-gmail-amber" cx="13.200" cy="3.200" r="4" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#ffc800" /><stop offset=".6" stopColor="#ff9a1f" stopOpacity=".8" /><stop offset="1" stopColor="#ff9a1f" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="logos-gmail-leg" x1="0" y1="5.500" x2="0" y2="13.600" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#1fbf55" /><stop offset=".55" stopColor="#10a7b4" /><stop offset="1" stopColor="#3b86f6" />
      </linearGradient>
    </defs>
    <g clipPath="url(#logos-gmail-m)">
      <rect width="16" height="16" fill="#ff3b3b" />
      <rect x="11.900" y="5.500" width="3.200" height="8.200" fill="url(#logos-gmail-leg)" />
      <rect width="16" height="16" fill="url(#logos-gmail-pink)" />
      <rect width="16" height="16" fill="url(#logos-gmail-amber)" />
    </g>
  </svg>
);
/** Four small dots in a cross: placeholder node glyph. */
export const CrossDots = (p: P) => (
  <svg {...b(p)} fill="currentColor">
    <circle cx="8" cy="3.6" r="2" /><circle cx="8" cy="12.4" r="2" /><circle cx="3.6" cy="8" r="2" /><circle cx="12.4" cy="8" r="2" />
    <circle cx="8" cy="8" r="1.4" opacity=".6" />
  </svg>
);
/** Stacked squares mark used in the logo cluster hub. */
export const BlocksMark = (p: P) => (
  <svg {...b(p)} fill="currentColor">
    <rect x="1.5" y="2" width="5.6" height="5.6" rx=".6" /><rect x="8.4" y="6.6" width="3.2" height="3.2" rx=".4" />
    <rect x="3.6" y="8.8" width="3.4" height="3.4" rx=".4" /><rect x="11.6" y="8.8" width="3" height="3" rx=".4" opacity=".9" />
  </svg>
);
export const SpotifyIcon = (p: P) => (
  <svg {...b(p)}>
    <circle cx="8" cy="8" r="7" fill="#1ed760" />
    <path d="M3.9 6c2.6-.8 5.6-.6 8 .8M4.3 8.2c2.2-.6 4.6-.4 6.7.8M4.6 10.2c1.8-.5 3.6-.3 5.2.6" stroke="#121212" strokeWidth="1.1" strokeLinecap="round" fill="none" />
  </svg>
);
export const DropboxIcon = (p: P) => (
  <svg {...b(p)} fill="#0061ff">
    <path d="M4.2 1.6 8 4 4.2 6.4.5 4zM11.8 1.6 15.5 4 11.8 6.4 8 4zM.5 8.8 4.2 6.4 8 8.8 4.2 11.2zM8 8.8l3.8-2.4 3.7 2.4-3.7 2.4zM4.4 12.2 8 9.9l3.6 2.3L8 14.5z" />
  </svg>
);
export const ShopifyIcon = (p: P) => (
  <svg {...b(p)}>
    <path d="M3 4.4 10.4 3l2.6 1.2-.8 9.6L7.6 15 3 13.6z" fill="#95bf47" />
    <path d="M7.4 6.2c-.8-.2-1.6.2-1.6 1 0 1.2 2.2.8 2.2 2.4 0 .9-.9 1.3-1.8 1.1" stroke="#fff" strokeWidth="1" fill="none" strokeLinecap="round" />
  </svg>
);
export const ZapierIcon = (p: P) => (
  <svg {...b(p)}>
    <rect x=".5" y="2.5" width="15" height="11" rx="3" fill="#ff4a00" />
    <text x="8" y="9.5" textAnchor="middle" fontSize="4.3" fontWeight="700" fill="#fff" fontFamily="Inter, sans-serif">zapier</text>
  </svg>
);
export const AirtableIcon = (p: P) => (
  <svg {...b(p)}>
    <path d="M8 1.6 1 4.4l7 2.8 7-2.8z" fill="#ffba05" />
    <path d="M8.6 8.2v6l6.4-2.6V5.5z" fill="#18bfff" />
    <path d="M7.4 8.2v6L1 11.6V5.5z" fill="#ef4f8f" opacity=".95" />
  </svg>
);
export const AsanaIcon = (p: P) => (
  <svg {...b(p)} fill="#f06a6a"><circle cx="8" cy="4.6" r="2.7" /><circle cx="3.9" cy="11" r="2.7" /><circle cx="12.1" cy="11" r="2.7" /></svg>
);
export const TrelloIcon = (p: P) => (
  <svg {...b(p)}>
    <rect x="1.5" y="1.5" width="13" height="13" rx="2.4" fill="#0c66e4" />
    <rect x="3.5" y="3.5" width="3.8" height="8" rx=".7" fill="#fff" /><rect x="8.7" y="3.5" width="3.8" height="5" rx=".7" fill="#fff" />
  </svg>
);
export const DiscordIcon = (p: P) => (
  <svg {...b(p)}>
    <path d="M3.4 3.6c1.2-.7 2.6-1 4.6-1s3.4.3 4.6 1c1.2 1.9 1.9 4 2 6.6-1 .9-2.2 1.5-3.4 1.8l-.7-1.2c.5-.2.9-.4 1.3-.7-1.9.9-4.5.9-6.4 0 .4.3.8.5 1.3.7l-.7 1.2c-1.2-.3-2.4-.9-3.4-1.8.1-2.6.8-4.7 2-6.600Z" fill="#5865f2" />
    <circle cx="5.9" cy="8" r="1.1" fill="#fff" /><circle cx="10.1" cy="8" r="1.1" fill="#fff" />
  </svg>
);
export const SalesforceIcon = (p: P) => (
  <svg {...b(p)} fill="#00a1e0"><path d="M6.2 3.2a3 3 0 0 1 4.6.9 2.5 2.5 0 0 1 3.2 2.4 2.5 2.5 0 0 1-.8 4.4 2.2 2.2 0 0 1-3.1.6 3 3 0 0 1-4.6-.1 2.6 2.6 0 0 1-2.7-4.100A2.9 2.9 0 0 1 6.2 3.200Z" /></svg>
);
export const SegmentIcon = (p: P) => (
  <svg {...b(p)} fill="none" stroke="#6c4ff0" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="8" cy="8" r="2.4" /><path d="M8 1.5v2.4M8 12.1v2.4M1.5 8h2.4M12.1 8h2.4M3.4 3.4l1.7 1.7M10.9 10.9l1.7 1.7M3.4 12.6l1.7-1.7M10.9 5.1l1.7-1.7" />
  </svg>
);
export const IntercomIcon = (p: P) => (
  <svg {...b(p)}>
    <rect x="1" y="1.5" width="14" height="12" rx="3" fill="#fff" />
    <path d="M4.4 4.800v3.200M6.2 4.200v4.400M8 4v5M9.8 4.200v4.400M11.6 4.800v3.2" stroke="#1c1c1e" strokeWidth="1" strokeLinecap="round" />
    <path d="M4 10.600c2.6 1.2 5.4 1.2 8 0" stroke="#1c1c1e" strokeWidth="1" fill="none" strokeLinecap="round" />
  </svg>
);
export const WebflowIcon = (p: P) => (
  <svg {...b(p)} fill="#146ef5"><path d="M15.5 4.4 12.2 11.600c-.3.4-.7.5-1 .3L9.8 6.6 7.8 11.600c-.2.4-.5.5-.9.300L1 4.400l2.2 6.3.9-2.200c.2-.5.5-.6.9-.4l1.6 3.1 1.8-5.100c.1-.5.6-.6 1-.3l1.6 4.400L13.5 4.400z" /></svg>
);
export const CircleIcon = (p: P) => (
  <svg {...b(p)} fill="none" stroke="#0a6cf5" strokeWidth="1.5" strokeLinecap="round">
    <path d="M13 4.500A6 6 0 1 0 13 11.5" /><path d="M10.6 5.700A3.6 3.6 0 1 0 10.6 10.3" />
  </svg>
);
export const SnowflakeIcon = (p: P) => (
  <svg {...b(p)} fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round">
    <path d="M8 1.500v13M2.4 4.700l11.2 6.600M2.4 11.3 13.6 4.700M6.4 2.8 8 4.300l1.6-1.500M6.4 13.2 8 11.700l1.6 1.5" />
  </svg>
);
export const ClickUpIcon = (p: P) => (
  <svg {...b(p)} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="m3 10.2 5-3.7 5 3.700M3.4 5.7 8 2.400l4.6 3.3" opacity=".95" /><path d="m4.8 13 3.2-2.3 3.2 2.3" />
  </svg>
);
export const OktaIcon = (p: P) => (
  <svg {...b(p)} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      return <path key={i} d={`M${8 + Math.cos(a) * 3.6} ${8 + Math.sin(a) * 3.6}L${8 + Math.cos(a) * 6.2} ${8 + Math.sin(a) * 6.2}`} />;
    })}
  </svg>
);
/** Pinwheel mark of the "Data Analysis" node. */
export const PinwheelIcon = (p: P) => (
  <svg {...b(p)} fill="currentColor">
    <path d="M8 1.500a6.5 6.5 0 0 0-6.3 5L8 8z" /><path d="M14.5 8a6.5 6.5 0 0 0-5-6.300L8 8z" opacity=".85" />
    <path d="M8 14.500a6.5 6.5 0 0 0 6.3-5L8 8z" /><path d="M1.5 8a6.5 6.5 0 0 0 5 6.300L8 8z" opacity=".85" />
  </svg>
);
export const MetaIcon = (p: P) => (
  <svg {...b(p)} fill="none" stroke="#0a7cf0" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 8c-1.500-2.600-2.800-4.500-4.300-4.500C2 3.500 .9 5.500.9 8s1.100 4.500 2.800 4.500c1.500 0 2.800-1.900 4.300-4.500s2.800-4.500 4.300-4.500c1.700 0 2.800 2 2.800 4.500s-1.100 4.500-2.800 4.500c-1.500 0-2.800-1.900-4.300-4.500Z" />
  </svg>
);
export const MistralIcon = (p: P) => (
  <svg {...b(p)}>
    <defs>
      <linearGradient id="logos-mistral" x1="0" y1="2.700" x2="0" y2="13.300" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#ffd800" /><stop offset=".5" stopColor="#ff8a05" /><stop offset="1" stopColor="#e8200a" />
      </linearGradient>
    </defs>
    <path d="M2.64 2.70h2.14v2.12h-2.14zM11.21 2.70h2.14v2.12h-2.14zM2.64 4.82h2.14v2.12h-2.14zM4.79 4.82h2.14v2.12h-2.14zM9.07 4.82h2.14v2.12h-2.14zM11.21 4.82h2.14v2.12h-2.14zM2.64 6.94h2.14v2.12h-2.14zM4.79 6.94h2.14v2.12h-2.14zM6.93 6.94h2.14v2.12h-2.14zM9.07 6.94h2.14v2.12h-2.14zM11.21 6.94h2.14v2.12h-2.14zM2.64 9.06h2.14v2.12h-2.14zM6.93 9.06h2.14v2.12h-2.14zM11.21 9.06h2.14v2.12h-2.14zM0.50 11.18h2.14v2.12h-2.14zM2.64 11.18h2.14v2.12h-2.14zM4.79 11.18h2.14v2.12h-2.14zM9.07 11.18h2.14v2.12h-2.14zM11.21 11.18h2.14v2.12h-2.14zM13.36 11.18h2.14v2.12h-2.14z" fill="url(#logos-mistral)" />
  </svg>
);
export const QwenIcon = (p: P) => (
  <svg {...b(p)}>
    <path d="M8 .9 14.200 4.500v7L8 15.100 1.800 11.500v-7z" fill="#5a3fe0" />
    <path d="M4.600 5.600h6.800L8 11.600z" fill="#8468f8" />
    <path d="M5.200 4.600H13M3.100 9.400 6.900 2.800M9.700 12.900 13.400 6.600" stroke="#1c1c1e" strokeWidth="1.100" fill="none" />
  </svg>
);
export const DeepSeekIcon = (p: P) => (
  <svg {...b(p)}>
    <path d="M.8 8.600C.8 5.800 3 3.700 5.900 3.600c.8-.8 1.700-1.100 2.700-1l.5-1 .9 1.100 1.300-.3-.5 1.300c1.700.6 3 2 3.700 3.700l1-.3-.4 1.500c-.4 3-2.900 5.300-6 5.300-1.200 0-2.100-.3-3-.8L4 14.100l.1-1.500C2 11.800.8 10.300.8 8.600z" fill="#4d6bfe" />
    <path d="M3 8.300c0-1 1.200-1.700 2.700-1.700 1.400 0 2.400.8 3.100 1.800.8 1 1.600 1.700 2.600 1.900-.9 1.200-2.600 1.800-4.200 1.500C4.700 11.500 3 10 3 8.300z" fill="#1c1c1e" />
    <circle cx="10.900" cy="6.300" r=".55" fill="#1c1c1e" />
  </svg>
);
export const PerplexityIcon = (p: P) => (
  <svg {...b(p)} fill="none" stroke="#20b8cd" strokeWidth="1.2" strokeLinejoin="round">
    <path d="M8 1.500v13M3.5 3.5 8 7.500l4.5-4v6.600L8 14.5 3.5 10.100z" /><path d="M3.5 6.800h9" />
  </svg>
);

/** Gemini four-point sparkle: four colour quadrants (coral, amber, green, blue) blending into each other. */
export const GeminiIcon = (p: P) => (
  <svg {...b(p)}>
    <defs>
      <clipPath id="logos-gemini-star"><path d="M8 1c.5 3.800 3.200 6.500 7 7-3.800.5-6.500 3.200-7 7-.5-3.800-3.200-6.500-7-7 3.800-.5 6.500-3.200 7-7z" /></clipPath>
      <linearGradient id="logos-gemini-tl" x1="1" y1="8" x2="8" y2="1" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#ea4a5a" /><stop offset="1" stopColor="#fbbc04" /></linearGradient>
      <linearGradient id="logos-gemini-tr" x1="8" y1="1" x2="15" y2="8" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#fbbc04" /><stop offset="1" stopColor="#34a853" /></linearGradient>
      <linearGradient id="logos-gemini-br" x1="15" y1="8" x2="8" y2="15" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#34a853" /><stop offset="1" stopColor="#4a90f5" /></linearGradient>
      <linearGradient id="logos-gemini-bl" x1="8" y1="15" x2="1" y2="8" gradientUnits="userSpaceOnUse"><stop offset="0" stopColor="#4a90f5" /><stop offset="1" stopColor="#ea4a5a" /></linearGradient>
    </defs>
    <g clipPath="url(#logos-gemini-star)">
      <rect x="0" y="0" width="8" height="8" fill="url(#logos-gemini-tl)" />
      <rect x="8" y="0" width="8" height="8" fill="url(#logos-gemini-tr)" />
      <rect x="8" y="8" width="8" height="8" fill="url(#logos-gemini-br)" />
      <rect x="0" y="8" width="8" height="8" fill="url(#logos-gemini-bl)" />
    </g>
  </svg>
);

/** OpenAI blossom (solid mark: six interlocking ribbons). */
export const OpenAIIcon = (p: P) => (
  <svg {...b(p)} viewBox="0 0 24 24" fill="currentColor">
    <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.910 6.046 6.046 0 0 0-6.510-2.900A6.065 6.065 0 0 0 4.981 4.182a5.985 5.985 0 0 0-3.998 2.900 6.046 6.046 0 0 0 .743 7.097 5.980 5.980 0 0 0 .510 4.911 6.051 6.051 0 0 0 6.515 2.900A5.985 5.985 0 0 0 13.260 24a6.056 6.056 0 0 0 5.772-4.206 5.990 5.990 0 0 0 3.997-2.900 6.056 6.056 0 0 0-.747-7.073zM13.260 22.430a4.476 4.476 0 0 1-2.876-1.040l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.020 1.169a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494zM3.600 18.304a4.470 4.470 0 0 1-.535-3.014l.142.085 4.783 2.759a.771.771 0 0 0 .780 0l5.843-3.369v2.332a.080.080 0 0 1-.033.062L9.740 19.950a4.500 4.500 0 0 1-6.140-1.646zM2.340 7.896a4.485 4.485 0 0 1 2.366-1.973V11.600a.766.766 0 0 0 .388.677l5.815 3.354-2.020 1.168a.076.076 0 0 1-.071 0l-4.830-2.787A4.504 4.504 0 0 1 2.340 7.872zm16.597 3.855-5.833-3.387L15.119 7.200a.076.076 0 0 1 .071 0l4.830 2.791a4.494 4.494 0 0 1-.676 8.105v-5.678a.790.790 0 0 0-.407-.667zm2.010-3.023-.141-.085-4.774-2.782a.776.776 0 0 0-.785 0L9.409 9.230V6.897a.066.066 0 0 1 .028-.061l4.830-2.787a4.499 4.499 0 0 1 6.680 4.660zM8.306 12.863l-2.020-1.164a.080.080 0 0 1-.038-.057V6.075a4.499 4.499 0 0 1 7.375-3.453l-.142.080L8.704 5.460a.795.795 0 0 0-.393.681zm1.097-2.365 2.602-1.500 2.607 1.500v2.999l-2.597 1.500-2.607-1.500z" />
  </svg>
);
