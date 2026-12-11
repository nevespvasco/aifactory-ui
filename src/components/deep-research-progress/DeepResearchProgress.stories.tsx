import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { DeepResearchProgress, type ResearchSource } from "./DeepResearchProgress";

/* Simplified stand-ins for the third-party marks seen in the recording. */
const Mark = ({ bg, children }: { bg: string; children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <rect width="24" height="24" fill={bg} />
    {children}
  </svg>
);
const Stripe = () => (
  <Mark bg="#635bff">
    <path d="M15.500 8.500c-.9-.7-2-1.100-3.300-1.100-1.500 0-2.600.7-2.600 1.900 0 2.600 6 1.300 6 4.300 0 1.400-1.400 2.200-3.300 2.200-1.500 0-3-.5-4-1.500" stroke="#fff" strokeWidth="2.400" strokeLinecap="round" fill="none" />
  </Mark>
);
const GitHub = () => (
  <Mark bg="#fff">
    <circle cx="12" cy="12" r="7.500" fill="#111" />
    <path d="M9 18.500v-3c-1-1-1.500-2.500-.5-4-.3-1 0-2 .3-2.300 1 0 1.700.5 2.200.9h2c.5-.4 1.200-.9 2.200-.9.3.3.600 1.300.3 2.300 1 1.500.5 3-.5 4v3" fill="#fff" />
  </Mark>
);
const Figma = () => (
  <Mark bg="#fff">
    <circle cx="10" cy="7.500" r="2.500" fill="#f24e1e" />
    <circle cx="14" cy="7.500" r="2.500" fill="#ff7262" />
    <circle cx="10" cy="12" r="2.500" fill="#a259ff" />
    <circle cx="14" cy="12" r="2.500" fill="#1abcfe" />
    <circle cx="10" cy="16.500" r="2.500" fill="#0acf83" />
  </Mark>
);
const Vercel = () => (
  <Mark bg="#fff">
    <rect x="1.500" y="1.500" width="21" height="21" rx="5" fill="#000" />
    <path d="M12 7l6 10H6z" fill="#fff" />
  </Mark>
);
const Salesforce = () => (
  <Mark bg="#fff">
    <path d="M7 16a3 3 0 0 1-.5-6 3.500 3.500 0 0 1 6-1.500 3 3 0 0 1 4.500 1.500 3 3 0 0 1 0 6z" fill="#00a1e0" />
  </Mark>
);
const HubSpot = () => (
  <Mark bg="#fff">
    <circle cx="14" cy="14" r="3" stroke="#ff7a59" strokeWidth="2" fill="none" />
    <path d="M14 11V7.500M11.800 12 7 8.500M12 16l-3 2.500" stroke="#ff7a59" strokeWidth="1.800" strokeLinecap="round" />
    <circle cx="14" cy="6.500" r="1.500" fill="#ff7a59" />
  </Mark>
);
const Notion = () => (
  <Mark bg="#fff">
    <rect x="5.500" y="5.500" width="13" height="13" rx="2" stroke="#111" strokeWidth="1.600" fill="none" />
    <path d="M9.500 15.500v-7l5 7v-7" stroke="#111" strokeWidth="1.600" fill="none" />
  </Mark>
);
const Linear = () => (
  <Mark bg="#fff">
    <circle cx="12" cy="12" r="7" fill="#5e6ad2" />
    <path d="M6 13.500 10.500 18M5.500 10.500l8 8M7 7.500l9.500 9.500" stroke="#fff" strokeWidth="1" />
  </Mark>
);
const Medium = () => (
  <Mark bg="#111">
    <text x="12" y="17" textAnchor="middle" fontSize="13" fontFamily="Georgia, serif" fontWeight="700" fill="#fff">
      M
    </text>
  </Mark>
);
const Claude = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <g stroke="#d97757" strokeWidth="1.500" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <path key={a} d="M8 2v12" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </svg>
);
const Dots = () => (
  <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden>
    {[1, 5, 9].flatMap((y) => [1, 5, 9].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="2.200" height="2.200" rx=".4" />))}
  </svg>
);

const sources: ResearchSource[] = [
  { id: "stripe", title: "Billing for AI products", domain: "stripe.com", icon: <Stripe />, feeds: ["models", "costs"], words: 160, citations: 2 },
  { id: "github", title: "Premium requests in Copilot", domain: "github.blog", icon: <GitHub />, feeds: ["models", "platforms"], words: 140, citations: 1 },
  { id: "figma", title: "AI credits on every plan", domain: "figma.com", icon: <Figma />, feeds: ["models"], words: 150, citations: 2 },
  { id: "vercel", title: "v0 moves to credits", domain: "vercel.com", icon: <Vercel />, feeds: ["models"], words: 130, citations: 1 },
  { id: "salesforce", title: "Agentforce pricing", domain: "salesforce.com", icon: <Salesforce />, feeds: ["platforms", "outcome"], words: 170, citations: 2 },
  { id: "hubspot", title: "Breeze agents and credits", domain: "hubspot.com", icon: <HubSpot />, feeds: ["platforms"], words: 140, citations: 1 },
  { id: "notion", title: "Notion AI in Business", domain: "notion.com", icon: <Notion />, feeds: ["platforms"], words: 120, citations: 1 },
  { id: "linear", title: "Agents in Linear", domain: "linear.app", icon: <Linear />, feeds: ["outcome"], words: 210, citations: 2 },
  { id: "medium", title: "10 pricing hacks for AI", domain: "medium.com", icon: <Medium />, feeds: ["costs", "recommend"], words: 260, citations: 1 },
];

const meta = {
  title: "AI/Deep Research Progress",
  component: DeepResearchProgress,
  tags: ["autodocs"],
  args: {
    title: "Research agent",
    icon: <Dots />,
    model: { label: "Claude Opus 5.5", icon: <Claude /> },
    sources,
    sections: [
      { id: "models", title: "Pricing models in use", summary: "Seats give way to included credits plus usage" },
      { id: "platforms", title: "What the big platforms charge", summary: "Credits bundled per seat, overage billed by action" },
      { id: "outcome", title: "Paying per outcome", summary: "Per-resolution pricing is live but still rare" },
      { id: "costs", title: "Model costs and margins", summary: "Inference eats a fifth of revenue at list price" },
      { id: "recommend", title: "What to recommend", summary: "Seat plus pooled credits, usage beyond the pool" },
    ],
    totalSources: 15,
    readCount: 4,
    elapsed: 74,
    autoPlay: true,
    onStop: fn(),
    onComplete: fn(),
    onReadCountChange: fn(),
    onElapsedChange: fn(),
    onStoppedChange: fn(),
  },
  argTypes: { sources: { control: false }, sections: { control: false }, icon: { control: false }, model: { control: false } },
  decorators: [
    (Story) => (
      <div className="flex min-h-[542px] max-w-full items-center">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DeepResearchProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/deep-research-progress-dark.mp4`). */
export const Overview: Story = {};

/** Static snapshot: five sources read, second section in progress. */
export const Snapshot: Story = { args: { autoPlay: false, readCount: 5 } };

/** Everything read and written. */
export const Complete: Story = { args: { autoPlay: false, readCount: 9, elapsed: 131 } };

/** The app owns the progress: it feeds `readCount`, `elapsed` and `stopped` and nothing runs on its own. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [read, setRead] = useState(3);
    const [stopped, setStopped] = useState(false);
    return (
      <div className="flex flex-col gap-3">
        <DeepResearchProgress {...args} readCount={read} elapsed={read * 15} stopped={stopped} onStoppedChange={setStopped} />
        <button type="button" className="self-start text-sm text-muted" onClick={() => setRead((r) => Math.min(r + 1, sources.length))}>
          Mark one more source as read
        </button>
      </div>
    );
  },
};

export const Translated: Story = {
  args: {
    autoPlay: false,
    readCount: 5,
    elapsed: 74,
    title: "Agente de pesquisa",
    labels: {
      stop: "Parar",
      stopped: "Parado",
      sources: "Fontes",
      reading: "A ler",
      read: "lida",
      report: "Relatório",
      writing: "A escrever…",
      waitingForSources: "À espera de fontes",
      wordCount: (n) => `${n} palavras`,
      citations: "Citações",
      words: "Palavras",
      sectionsWritten: "Secções escritas",
      sections: "secções",
    },
  },
};
