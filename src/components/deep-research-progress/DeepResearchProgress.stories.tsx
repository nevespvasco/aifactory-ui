import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { DeepResearchProgress, type ResearchSource } from "./DeepResearchProgress";

/* Simplified stand-ins for the third-party marks seen in the recording: glyphs sit on a white tile, `iconFill` marks fill it. */
const Glyph = ({ children, box = "0 0 24 24" }: { children: React.ReactNode; box?: string }) => (
  <svg viewBox={box} aria-hidden>
    {children}
  </svg>
);
const Stripe = () => (
  <Glyph>
    <rect width="24" height="24" fill="#635bff" />
    <path d="M15.5 8.5c-.9-.7-2-1.1-3.3-1.1-1.5 0-2.6.7-2.6 1.9 0 2.6 6 1.3 6 4.3 0 1.4-1.4 2.2-3.3 2.2-1.5 0-3-.5-4-1.5" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" fill="none" />
  </Glyph>
);
const GitHub = () => (
  <Glyph box="0 0 16 16">
    <path
      fill="#111"
      d="M8 0a8 8 0 0 0-2.5 15.6c.4 0 .5-.2.5-.4v-1.5c-2.2.5-2.7-1-2.7-1-.4-.9-.9-1.2-.9-1.2-.7-.5.1-.5.1-.5.8.1 1.2.8 1.2.8.7 1.3 1.9.9 2.4.7 0-.5.3-.9.5-1.1-1.8-.2-3.6-.9-3.6-4 0-.9.3-1.6.8-2.1-.1-.2-.4-1 .1-2.1 0 0 .7-.2 2.2.8a7.5 7.5 0 0 1 4 0c1.5-1 2.2-.8 2.2-.8.4 1.1.2 1.9.1 2.1.5.6.8 1.3.8 2.1 0 3.1-1.9 3.7-3.6 3.9.3.3.5.8.5 1.5v2.2c0 .2.1.5.6.4A8 8 0 0 0 8 0Z"
    />
  </Glyph>
);
const Figma = () => (
  <Glyph box="0 0 14 14">
    <circle cx="5.25" cy="2.75" r="2.25" fill="#f24e1e" />
    <circle cx="8.75" cy="2.75" r="2.25" fill="#ff7262" />
    <circle cx="5.25" cy="7" r="2.25" fill="#a259ff" />
    <circle cx="8.75" cy="7" r="2.25" fill="#1abcfe" />
    <circle cx="5.25" cy="11.25" r="2.25" fill="#0acf83" />
  </Glyph>
);
const Vercel = () => (
  <Glyph box="0 0 14 14">
    <path d="M7 1.5 13 12.5H1z" fill="#000" />
  </Glyph>
);
const Salesforce = () => (
  <Glyph box="0 0 14 14">
    <path d="M3.6 11a2.6 2.6 0 0 1-.4-5.2 3 3 0 0 1 5.2-1.3 2.6 2.6 0 0 1 3.9 1.3A2.6 2.6 0 0 1 11.8 11z" fill="#00a1e0" />
  </Glyph>
);
const HubSpot = () => (
  <Glyph box="0 0 14 14">
    <circle cx="9" cy="8.5" r="2.4" stroke="#ff7a59" strokeWidth="1.4" fill="none" />
    <path d="M9 6V2.6M7 7.2 3.4 4.4M7.4 10.3 5 12.4" stroke="#ff7a59" strokeWidth="1.4" strokeLinecap="round" fill="none" />
  </Glyph>
);
const Notion = () => (
  <Glyph box="0 0 14 14">
    <path d="M2.5 2.5h7l2 2v7h-9zM5 10V5l4 5V5" stroke="#111" strokeWidth="1.2" fill="none" />
  </Glyph>
);
const Linear = () => (
  <Glyph box="0 0 14 14">
    <circle cx="7" cy="7" r="6" fill="#5e6ad2" />
  </Glyph>
);
const Medium = () => (
  <Glyph>
    <rect width="24" height="24" fill="#111" />
    <path d="M6.5 7.5h3.2l2.4 5.8 2.4-5.8h3v.5l-.9.4v7l.9.4v.5h-3.9v-.5l.9-.4V9.6l-2.8 6.9h-.5L8.3 9.8v5.6l1.1.6v.5H6.5V16l1.1-.6V8.4l-1.1-.4z" fill="#fff" />
  </Glyph>
);
const Intercom = () => (
  <Glyph>
    <rect width="24" height="24" fill="#1f8ded" />
    <path d="M8 8v6M11 7v8M14 7v8M17 8v6M7.5 17c3 1.6 6 1.6 9 0" stroke="#fff" strokeWidth="1.4" strokeLinecap="round" fill="none" />
  </Glyph>
);
const Gartner = () => (
  <Glyph box="0 0 14 14">
    <path d="M11 4.5A4.5 4.5 0 1 0 11.5 8H7.5" stroke="#002856" strokeWidth="1.6" fill="none" />
  </Glyph>
);
const OpenAI = () => (
  <Glyph box="0 0 14 14">
    <circle cx="7" cy="7" r="4.5" stroke="#111" strokeWidth="1.4" fill="none" />
  </Glyph>
);
const ClaudeMark = () => (
  <Glyph box="0 0 16 16">
    <g stroke="#d97757" strokeWidth="1.6" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <path key={a} d="M8 2v12" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </Glyph>
);
const Google = () => (
  <Glyph box="0 0 14 14">
    <path d="M7 1c.5 3.2 2.8 5.5 6 6-3.2.5-5.5 2.8-6 6-.5-3.2-2.8-5.5-6-6 3.2-.5 5.5-2.8 6-6Z" fill="#4285f4" />
  </Glyph>
);
const YCombinator = () => (
  <Glyph>
    <rect width="24" height="24" fill="#f26522" />
    <path d="M8 6.5 12 13l4-6.5M12 13v5" stroke="#fff" strokeWidth="1.8" fill="none" />
  </Glyph>
);
const Claude = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path
      d="M8 1.5v13M1.5 8h13M3.4 3.4l9.2 9.2M12.6 3.4l-9.2 9.2M5.5 2l5 12M10.5 2l-5 12M2 5.5l12 5M14 5.5l-12 5"
      stroke="#d97757"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

const sources: ResearchSource[] = [
  {
    id: "stripe",
    title: "Billing for AI products",
    domain: "stripe.com",
    icon: <Stripe />,
    iconFill: true,
    feeds: ["models", "costs"],
    words: 160,
    citations: 2,
    quote: "Most AI companies we work with now combine a platform fee with usage – credits that roll over keep customers from rationing the product.",
    highlight: "a platform fee with usage",
  },
  {
    id: "github",
    title: "Premium requests in Copilot",
    domain: "github.blog",
    icon: <GitHub />,
    feeds: ["models", "platforms"],
    words: 140,
    citations: 1,
    quote: "Every plan includes a monthly allowance of premium requests; agent mode and the strongest models draw from it.",
    highlight: "monthly allowance of premium requests",
  },
  {
    id: "figma",
    title: "AI credits on every plan",
    domain: "figma.com",
    icon: <Figma />,
    feeds: ["models"],
    words: 150,
    citations: 2,
    quote: "Seats come with AI credits each month, and teams can buy more when they run out.",
    highlight: "AI credits each month",
  },
  {
    id: "vercel",
    title: "v0 moves to credits",
    domain: "vercel.com",
    icon: <Vercel />,
    feeds: ["models"],
    words: 130,
    citations: 1,
    quote: "Instead of message limits, v0 now charges by the tokens each generation uses, from a monthly credit balance.",
    highlight: "charges by the tokens",
  },
  {
    id: "salesforce",
    title: "Agentforce pricing",
    domain: "salesforce.com",
    icon: <Salesforce />,
    feeds: ["platforms", "outcome"],
    words: 170,
    citations: 2,
    quote: "Customers pay per conversation the agent handles, or buy flex credits that cover every action it takes.",
    highlight: "per conversation",
  },
  {
    id: "hubspot",
    title: "Breeze agents and credits",
    domain: "hubspot.com",
    icon: <HubSpot />,
    feeds: ["platforms"],
    words: 140,
    citations: 1,
    quote: "Breeze agents are included in paid hubs and draw from shared HubSpot credits.",
    highlight: "shared HubSpot credits",
  },
  {
    id: "notion",
    title: "Notion AI in Business",
    domain: "notion.com",
    icon: <Notion />,
    feeds: ["platforms"],
    words: 120,
    citations: 1,
    quote: "AI agents are now part of the Business plan – no separate add-on.",
    highlight: "part of the Business plan",
  },
  {
    id: "linear",
    title: "Agents in Linear",
    domain: "linear.app",
    icon: <Linear />,
    feeds: ["outcome"],
    words: 210,
    citations: 2,
    quote: "Agents are workspace members and don't take a paid seat.",
    highlight: "don't take a paid seat",
  },
  { id: "medium", title: "10 pricing hacks for AI", domain: "medium.com", icon: <Medium />, iconFill: true, feeds: ["costs", "recommend"], words: 260, citations: 1 },
  { id: "intercom", title: "Fin's price per resolution", domain: "intercom.com", icon: <Intercom />, iconFill: true, feeds: ["outcome"], words: 150, citations: 1 },
  { id: "gartner", title: "Agentic pricing report 2026", domain: "gartner.com · PDF", icon: <Gartner />, feeds: ["outcome"], words: 180, citations: 2 },
  { id: "openai", title: "API pricing", domain: "openai.com", icon: <OpenAI />, feeds: ["costs"], words: 120, citations: 1 },
  { id: "claude", title: "Claude pricing", domain: "claude.com", icon: <ClaudeMark />, feeds: ["costs"], words: 110, citations: 1 },
  { id: "gemini", title: "Gemini API pricing", domain: "ai.google.dev", icon: <Google />, feeds: ["costs"], words: 100, citations: 1 },
  { id: "yc", title: "Pricing AI agents like labor", domain: "ycombinator.com", icon: <YCombinator />, iconFill: true, feeds: ["recommend"], words: 190, citations: 2 },
];

const meta = {
  title: "AI/Deep Research Progress",
  component: DeepResearchProgress,
  tags: ["autodocs"],
  args: {
    title: "Research agent",
    question: "How are SaaS companies pricing AI agents in 2026?",
    model: { label: "Claude Opus 5.5", icon: <Claude /> },
    sources,
    sections: [
      { id: "models", title: "Pricing models in use", summary: "Seats give way to included credits plus usage" },
      { id: "platforms", title: "What the big platforms charge", summary: "Credits bundled per seat, overage billed by action" },
      { id: "outcome", title: "Paying per outcome", summary: "Per-resolution pricing is live but still rare" },
      { id: "costs", title: "Model costs and margins", summary: "Inference eats a fifth of revenue at list price" },
      { id: "recommend", title: "What to recommend", summary: "Seat plus pooled credits, usage beyond the pool" },
    ],
    readCount: 4,
    defaultFoundCount: 6,
    elapsed: 74,
    autoPlay: true,
    onStop: fn(),
    onComplete: fn(),
    onReadCountChange: fn(),
    onElapsedChange: fn(),
    onStoppedChange: fn(),
    onFoundCountChange: fn(),
    onActiveSourceChange: fn(),
    onDigDeeper: fn(),
    onDeepSectionsChange: fn(),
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

/** Static snapshot with the detail card of a source open. */
export const SourceDetail: Story = { args: { autoPlay: false, readCount: 5, defaultActiveSource: "github" } };

/** "Dig deeper": hover a waiting section with queued sources (here "What the big platforms charge") and press the magnifier; the app hears `onDigDeeper`. "Paying per outcome" was asked already, so it offers none. */
export const DigDeeper: Story = { args: { autoPlay: false, readCount: 4, defaultDeepSections: ["outcome"] } };

/** Everything read and written. */
export const Complete: Story = { args: { autoPlay: false, readCount: 15, elapsed: 131 } };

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
      readingNow: "a ler agora",
      queued: "em espera",
      report: "Relatório",
      writing: "A escrever…",
      waitingForSources: "À espera de fontes",
      wordCount: (n) => `${n} palavras`,
      citations: "Citações",
      words: "Palavras",
      sectionsWritten: "Secções escritas",
      sections: "secções",
      region: (q) => `Pesquisa aprofundada: ${q}`,
      readingStatus: (title) => `A ler ${title}`,
      researchStopped: "Pesquisa parada",
      citedIn: "Citada em",
      nowReading: "A ler agora",
      notCitedYet: "Ainda não citada",
    },
  },
};
