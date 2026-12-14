import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ChartColumn, CodeXml, FlaskConical, Search } from "lucide-react";
import { ReasoningSummary, type ReasoningAgent, type ReasoningPhase, type ReasoningSource, type ReasoningStep } from "./ReasoningSummary";

/* Simplified stand-in glyphs for vendor marks. */
const Burst = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <g stroke="#e07a55" strokeWidth="1.4" strokeLinecap="round">
      {[0, 22.5, 45, 67.5, 90, 112.5, 135, 157.5].map((a) => (
        <path key={a} d="M8 1.5v13" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </svg>
);
const Slash = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="#ececee" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="8" cy="8" r="4.6" />
    <path d="M3 13 13 3" />
  </svg>
);
const Knot = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="#ececee" strokeWidth="1.2">
    {[0, 60, 120].map((a) => (
      <rect key={a} x="4.4" y="1.6" width="7.2" height="12.8" rx="3.6" transform={`rotate(${a} 8 8)`} />
    ))}
  </svg>
);
const GitHubIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="#ececee" className="text-white">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  </svg>
);
const NotionIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="#ececee" strokeWidth="1.3" strokeLinejoin="round" className="text-white">
    <path d="M3 3.2 10.6 2.5 13 4.2v9.2l-8 .6L3 12.4Z" fill="#1c1b1d" />
    <path d="M5.2 5.6v6.2M5.2 5.6l4.6 6.4V5.4M3 3.2 5.2 5.6 13 5" />
  </svg>
);
const LinearIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden>
    <defs>
      <clipPath id="reasoning-linear">
        <circle cx="10" cy="10" r="9.5" />
      </clipPath>
    </defs>
    <circle cx="10" cy="10" r="9.5" fill="#5e6ad2" />
    <g clipPath="url(#reasoning-linear)" stroke="#1c1c1e" strokeWidth="1.1">
      <path d="M-2 9 11 22M-2 12.5 7.5 22M-2 5.5 14.5 22" />
    </g>
  </svg>
);
const FigmaIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden>
    <path d="M7.2 1H10v5.6H7.2a2.8 2.8 0 0 1 0-5.6Z" fill="#f24e1e" />
    <path d="M10 1h2.8a2.8 2.8 0 0 1 0 5.6H10V1Z" fill="#ff7262" />
    <path d="M7.2 6.6H10v5.6H7.2a2.8 2.8 0 0 1 0-5.6Z" fill="#a259ff" />
    <circle cx="12.8" cy="9.4" r="2.8" fill="#1abcfe" />
    <path d="M7.2 12.2H10V15a2.8 2.8 0 1 1-2.8-2.8Z" fill="#0acf83" />
  </svg>
);

const phases: ReasoningPhase[] = [
  { id: "search", label: "Search", icon: <Search />, tone: "red" },
  { id: "analyze", label: "Analyze", icon: <ChartColumn />, tone: "yellow" },
  { id: "code", label: "Code", icon: <CodeXml />, tone: "green" },
  { id: "test", label: "Test", icon: <FlaskConical />, tone: "blue" },
];

const steps: ReasoningStep[] = [
  { phase: "search", duration: 1.8, label: "Searched the docs for rate limits" },
  { phase: "search", duration: 1.5, label: "Searched GitHub issues for 429 errors" },
  { phase: "analyze", duration: 2.2, label: "Compared the limits across three plans" },
  { phase: "code", duration: 1.6, label: "Wrote a retry helper with backoff" },
  { phase: "test", duration: 0.75, label: "Ran the retry tests" },
];

const agents: ReasoningAgent[] = [
  { id: "claude", name: "Claude Opus 5.5", icon: <Burst />, activity: "Researching", phases: ["search"], signal: 2, vendor: "Anthropic", tokens: "20.5k tokens", cost: "$0.06", reason: "Picked for long docs and issue threads" },
  { id: "grok", name: "Grok 5", icon: <Slash />, activity: "Analyzing", phases: ["analyze"], signal: 3, vendor: "xAI", tokens: "10.8k tokens", cost: "$0.03", reason: "Picked for comparing numbers across sources" },
  { id: "gpt", name: "GPT-5.5", icon: <Knot />, activity: "Solving", phases: ["code", "test"], signal: 4, vendor: "OpenAI", tokens: "28.0k tokens", cost: "$0.09", reason: "Picked for writing and running code" },
];

const sources: ReasoningSource[] = [
  { id: "github", name: "GitHub", icon: <GitHubIcon />, detail: "11 issues · 3 PRs" },
  { id: "notion", name: "Notion", icon: <NotionIcon />, detail: "API limits" },
  { id: "linear", name: "Linear", icon: <LinearIcon />, detail: "6 tickets" },
  { id: "figma", name: "Figma", icon: <FigmaIcon />, detail: "Rate limit banner" },
];

const meta = {
  title: "AI/Reasoning Summary",
  component: ReasoningSummary,
  tags: ["autodocs"],
  args: {
    title: "Reasoning",
    phases,
    steps,
    agents,
    sources,
    sourcesLabel: "Searched 24 sources",
    sourcesMore: "+20 more",
    scale: 10.83,
    autoPlay: true,
    startAt: 0,
    speed: 1,
    onSourcesClick: fn(),
    onComplete: fn(),
  },
  argTypes: {
    phases: { control: false },
    steps: { control: false },
    agents: { control: false },
    sources: { control: false },
    elapsed: { control: { type: "range", min: 0, max: 7.85, step: 0.05 } },
    speed: { control: { type: "range", min: 0.25, max: 4, step: 0.25 } },
  },
} satisfies Meta<typeof ReasoningSummary>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/reasoning-summary-dark.mp4`). */
export const Overview: Story = {
  args: { startAt: 1.85 },
  render: (args) => (
    <div className="flex w-full flex-1 items-start justify-center pt-[71px]">
      <ReasoningSummary {...args} />
    </div>
  ),
};

/** Early in the run: only the first phase has started, later models are queued. */
export const Searching: Story = { args: { autoPlay: false, elapsed: 2.3 } };

/** Run finished: all phases recorded, animations stopped. */
export const Complete: Story = { args: { autoPlay: false } };

/** The app drives the clock: `elapsed` is owned by a wrapper (here a slider), so the internal clock is off. */
export const Controlled: Story = {
  render: (args) => {
    const [elapsed, setElapsed] = useState(4.2);
    return (
      <div className="flex flex-col gap-3">
        <ReasoningSummary {...args} elapsed={elapsed} />
        <input type="range" min={0} max={7.85} step={0.05} value={elapsed} onChange={(e) => setElapsed(Number(e.target.value))} aria-label="Elapsed" />
      </div>
    );
  },
};

/** Every UI text replaced through `labels` and the text props. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    elapsed: 2.3,
    title: "Raciocínio",
    sourcesLabel: "Pesquisou 24 fontes",
    sourcesMore: "+20 mais",
    defaultOpenAgent: "grok",
    labels: {
      summary: (title) => `Resumo de ${title}`,
      timeline: (title, phases) => `Cronologia de ${title}: ${phases}`,
      phaseTime: (label, time) => `${label} ${time}`,
      signal: (level) => `esforço ${["baixo", "médio", "alto", "máximo"][level - 1]}`,
      queued: "Em fila",
      models: "Modelos",
      agent: ({ name, activity, time, effort }) => `${name}, ${activity}, ${time}, ${effort}`,
      stepCount: (n) => `${n} ${n === 1 ? "passo" : "passos"}`,
      sources: "Fontes",
      steps: "Passos",
    },
  },
};
