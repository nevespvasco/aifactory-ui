import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentLoop, type AgentLoopArtifact, type AgentLoopStage } from "./AgentLoop";
import {
  ClaudeGlyph,
  GeminiGlyph,
  GitHubGlyph,
  LinearGlyph,
  NotionGlyph,
  OpenAIGlyph,
} from "@/components/agent-lanes/story-icons";

/** Little dot-matrix stage glyphs, as in the recording. */
const Dots = ({ color, cells }: { color: string; cells: [number, number][] }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
    {cells.map(([x, y], i) => (
      <rect key={i} x={x * 4.500 + 0.250} y={y * 4.500 + 0.250} width="2.500" height="2.500" rx="0.600" fill={color} />
    ))}
  </svg>
);
const grid = (rows: number[]): [number, number][] =>
  rows.flatMap((y) => [0, 1, 2].map((x) => [x, y] as [number, number]));

const Chrome = () => (
  <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden>
    <circle cx="8" cy="8" r="7" fill="#EA4335" />
    <path d="M8 8 1.900 11.500A7 7 0 0 0 8 15l3.500-6.100Z" fill="#34A853" />
    <path d="M8 8h7a7 7 0 0 1-7 7l3.500-6.100Z" fill="#FBBC05" />
    <circle cx="8" cy="8" r="3.200" fill="#fff" />
    <circle cx="8" cy="8" r="2.400" fill="#4285F4" />
  </svg>
);
const Vercel = ({ color = "#fff" }: { color?: string }) => (
  <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden>
    <path d="M8 2 15 14H1L8 2Z" fill={color} />
  </svg>
);
const Sentry = () => (
  <svg width="11" height="11" viewBox="0 0 16 16" aria-hidden fill="none" stroke="#9b9ba0" strokeWidth="1.400">
    <path d="M2 13 8 3l6 10M5 13a4 4 0 0 1 2-3.400M8 13a7 7 0 0 0-1-3.400" />
  </svg>
);

const stages: AgentLoopStage[] = [
  {
    id: "plan", name: "Plan", icon: <Dots color="#a66bf0" cells={grid([1, 2])} />, agentIcon: <ClaudeGlyph size={11} />,
    tools: [<LinearGlyph size={11} />, <NotionGlyph size={11} />],
    runningText: "Reading the issue and the checkout code", doneText: "Split the coupon feature into 4 tasks", duration: 65, tokens: 15000,
  },
  {
    id: "build", name: "Build", icon: <Dots color="#4fbf86" cells={grid([0, 1, 2])} />, agentIcon: <OpenAIGlyph size={11} />,
    tools: [<GitHubGlyph size={11} />, <Vercel />],
    runningText: "Writing the coupon field and validation", doneText: "Changed 6 files, +214 −38", duration: 78, tokens: 42000,
  },
  {
    id: "qa", name: "QA", icon: <Dots color="#e08a3c" cells={grid([1, 2])} />, agentIcon: <GeminiGlyph size={11} />,
    tools: [<Chrome />, <Vercel />],
    runningText: "Running 6 browser checks on the preview", doneText: "6 of 6 browser checks passed", duration: 62, tokens: 18000,
  },
  {
    id: "review", name: "Review", icon: <Dots color="#3f7ff0" cells={[[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]} />, agentIcon: <ClaudeGlyph size={11} />,
    tools: [<GitHubGlyph size={11} />],
    runningText: "Reading the diff for regressions", doneText: "Approved with 2 comments", duration: 40, tokens: 12000,
  },
  {
    id: "security", name: "Security", icon: <Dots color="#d6457f" cells={[[0, 0], [1, 0], [2, 0], [1, 1], [0, 1], [0, 2], [2, 2]]} />, agentIcon: <ClaudeGlyph size={11} />,
    tools: [<Sentry />, <GitHubGlyph size={11} />],
    runningText: "Scanning dependencies and inputs", doneText: "No findings", duration: 30, tokens: 8000,
  },
];

const Log = ({ lines }: { lines: string[] }) => (
  <span className="absolute inset-x-[9px] bottom-[8px] top-[18px] block overflow-hidden rounded-[5px] bg-[#2b2b2e] px-[7px] pt-[14px] font-mono text-[8px] leading-[11.5px] text-muted">
    {lines.map((l) => (
      <span key={l} className="block truncate">{l}</span>
    ))}
  </span>
);
/** Stand-in thumbnail for browser screenshots (the recording ends before QA produces them). */
const Shot = ({ narrow }: { narrow?: boolean }) => (
  <span className="absolute inset-0 flex items-end justify-center bg-[#29292c]">
    <span className={`block h-[74px] rounded-t-[5px] bg-[#343438] p-2 ${narrow ? "w-[44px]" : "w-[112px]"}`}>
      <span className="block h-[6px] w-2/3 rounded-full bg-white/15" />
      <span className="mt-[6px] block h-[22px] rounded-[3px] bg-white/[0.07]" />
      <span className="mt-[5px] block h-[6px] w-1/2 rounded-full bg-white/10" />
      <span className="mt-[5px] block h-[9px] rounded-[3px] bg-[#3f7ff0]/60" />
    </span>
  </span>
);

const artifacts: AgentLoopArtifact[] = [
  { id: "m", name: "Checkout · 375px", icon: <Chrome />, stageId: "qa", kind: "Screenshot", preview: <Shot narrow />, badge: "Pass" },
  { id: "d", name: "Checkout · 1440px", icon: <Chrome />, stageId: "qa", kind: "Screenshot", preview: <Shot />, badge: "Pass" },
  { id: "c", name: "Coupon applied", icon: <Chrome />, stageId: "qa", kind: "Screenshot", preview: <Shot />, badge: "Pass" },
  {
    id: "log", name: "Build log", icon: <Vercel />, stageId: "build", kind: "Log", badge: "Pass",
    preview: <Log lines={["vite v7.2 building…", "✓ 412 modules transformed", "dist/checkout.js  48.2 kB", "✓ built in 3.8s"]} />,
  },
  {
    id: "scan", name: "Security scan", icon: <GitHubGlyph size={11} />, stageId: "security", kind: "Report", badge: "Pass",
    preview: <Log lines={["0 critical · 0 high", "214 packages audited", "✓ no secrets found"]} />,
  },
];

const meta = {
  title: "Agents/Agent Loop",
  component: AgentLoop,
  tags: ["autodocs"],
  args: {
    title: "Dev loop",
    contextIcon: <GitHubGlyph size={11} />,
    context: "shop · feat/coupons",
    iteration: 1,
    stages,
    feedback: [
      { from: "qa", to: "build", label: "checks failed", count: 0 },
      { from: "review", to: "build", label: "changes requested", count: 0 },
      { from: "security", to: "build", label: "vulnerability", count: 0 },
    ],
    artifacts,
    autoPlay: true,
    startAt: 14,
    timeScale: 31,
    onStageSelect: fn(),
    onArtifactSelect: fn(),
    onComplete: fn(),
  },
  argTypes: { contextIcon: { control: false } },
} satisfies Meta<typeof AgentLoop>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-loop-dark.mp4`). */
export const Overview: Story = {};

/** Frozen while Build is running (recording at ~2.2s). */
export const Building: Story = { args: { autoPlay: false, startAt: 77 } };

/** Frozen while QA is running; the build log artifact has resolved. */
export const Testing: Story = { args: { autoPlay: false, startAt: 176 } };

/** Every stage finished and every artifact produced. */
export const Complete: Story = { args: { autoPlay: false, startAt: 275 } };

/** A second iteration after QA bounced the work back once. */
export const SecondIteration: Story = {
  args: {
    autoPlay: false,
    startAt: 100,
    iteration: 2,
    feedback: [
      { from: "qa", to: "build", label: "checks failed", count: 1 },
      { from: "review", to: "build", label: "changes requested", count: 0 },
      { from: "security", to: "build", label: "vulnerability", count: 0 },
    ],
  },
};

/** The app owns the loop clock and moves it with a slider; the loop never ticks by itself. */
export const Controlled: Story = {
  render: (args) => {
    const [now, setNow] = useState(120);
    return (
      <div className="flex flex-col gap-4">
        <input type="range" min={0} max={275} value={now} onChange={(e) => setNow(Number(e.target.value))} aria-label="Clock" />
        <AgentLoop {...args} now={now} onNowChange={setNow} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    startAt: 176,
    title: "Ciclo de desenvolvimento",
    formatTime: (s) => `${Math.floor(s)} s`,
    labels: {
      iteration: (n) => `Iteração ${n}`,
      tokens: (t) => `${t} tokens`,
      running: (name) => `A executar · ${name}`,
      done: "Concluído",
      idle: "Inativo",
      waiting: "À espera da sua vez",
      stageStates: { pending: "pendente", running: "em execução", done: "concluída" },
      stepProgress: "Progresso do passo",
      artifacts: "Artefactos",
      pending: "Pendente",
      count: (n) => `${n}×`,
    },
  },
};
