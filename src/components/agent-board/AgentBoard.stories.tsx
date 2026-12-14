import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentBoard, type BoardAgent, type BoardOutput, type BoardProject, type BoardUpdate } from "./AgentBoard";

/* Simplified brand glyphs, story-only. */
const ClaudeIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden>
    <g stroke="#e0835c" strokeWidth="1.9" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <line key={a} x1="10" y1="1.5" x2="10" y2="18.5" transform={`rotate(${a} 10 10)`} />
      ))}
    </g>
  </svg>
);
const Person = ({ color }: { color: string }) => (
  <svg viewBox="0 0 20 20" aria-hidden>
    <circle cx="10" cy="10" r="9" fill={color} />
    <path d="M7.2 7.6v2.6M10 7.6v3.4M12.8 7.6v2.6" stroke="#fff" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
);
const CodexIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden fill="none" stroke="#ececee" strokeWidth="1.4">
    {[0, 60, 120].map((a) => (
      <rect key={a} x="5.2" y="1.6" width="9.6" height="16.8" rx="4.8" transform={`rotate(${a} 10 10)`} />
    ))}
  </svg>
);
const IntercomIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden>
    <rect width="20" height="20" rx="4.5" fill="#2d8cf0" />
    <path d="M6 6.5v5M8.7 5.5v6.6M11.3 5.5v6.6M14 6.5v5" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
    <path d="M5.5 13.6c2.6 1.7 6.4 1.7 9 0" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" fill="none" />
  </svg>
);
const GitHubIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="#ececee">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.4 7.4 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8Z" />
  </svg>
);
const LinearIcon = () => (
  <svg viewBox="0 0 20 20" aria-hidden>
    <defs>
      <clipPath id="board-linear">
        <circle cx="10" cy="10" r="9.5" />
      </clipPath>
    </defs>
    <circle cx="10" cy="10" r="9.5" fill="#5e6ad2" />
    <g clipPath="url(#board-linear)" stroke="#1c1c1e" strokeWidth="1.1">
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

const agents: BoardAgent[] = [
  { id: "claude", name: "Claude Code", color: "#f28a2e", icon: <ClaudeIcon /> },
  { id: "kenny", name: "Kenny", color: "#a651f0", icon: <Person color="#a35cf0" /> },
  { id: "codex", name: "Codex", color: "#0190fe", icon: <CodexIcon /> },
  { id: "keith", name: "Keith", color: "#ee3e9e", icon: <Person color="#ef2f4f" /> },
];

const projects: BoardProject[] = [
  { id: "support", name: "Support inbox", source: "Intercom", icon: <IntercomIcon /> },
  { id: "billing", name: "billing-api", source: "GitHub", icon: <GitHubIcon /> },
  { id: "onboarding", name: "Onboarding", source: "Linear", icon: <LinearIcon /> },
  { id: "design", name: "Design system", source: "Figma", icon: <FigmaIcon /> },
];

const outputs: BoardOutput[] = [
  { id: "replies", name: "Replies" },
  { id: "prs", name: "Pull requests" },
  { id: "tickets", name: "Tickets" },
  { id: "docs", name: "Docs" },
];

const updates: BoardUpdate[] = [
  { agentId: "claude", projectId: "support", text: "Answered 14 billing tickets", outputId: "replies", ref: "#4812" },
  { agentId: "codex", projectId: "billing", text: "Reviewed the webhook retries", outputId: "prs", ref: "#600" },
  { agentId: "claude", projectId: "billing", text: "Wrote the Stripe v2 migration", outputId: "prs", ref: "#601" },
  { agentId: "keith", projectId: "design", text: "Documented the new Button tokens", outputId: "docs", ref: "Tokens" },
  { agentId: "kenny", projectId: "onboarding", text: "Filed the checklist bugs", outputId: "tickets", ref: "ENG-212" },
  { agentId: "keith", projectId: "onboarding", text: "Rewrote the welcome checklist", outputId: "docs", ref: "Welcome" },
];

const incoming: BoardUpdate[] = [
  { agentId: "kenny", projectId: "onboarding", text: "Split ENG-212 into 3 sub-tasks", outputId: "tickets", ref: "ENG-215" },
  { agentId: "claude", projectId: "support", text: "Answered 6 refund questions", outputId: "replies", ref: "#4830" },
];

const meta = {
  title: "Agents/Agent Board",
  component: AgentBoard,
  tags: ["autodocs"],
  args: {
    agents,
    projects,
    outputs,
    updates,
    incoming,
    autoPlay: true,
    loop: false,
    initialDelayMs: 1700,
    intervalMs: 150,
    stepMs: 1708,
    travelMs: 1900,
    initialApplied: 1,
    slots: 14,
    countLabel: "today",
    onUpdate: fn(),
    onAgentSelect: fn(),
    onProjectSelect: fn(),
    onOutputSelect: fn(),
  },
  argTypes: {
    initialDelayMs: { control: { type: "range", min: 0, max: 5000, step: 100 } },
    intervalMs: { control: { type: "range", min: 0, max: 4000, step: 50 } },
    slots: { control: { type: "range", min: 4, max: 14, step: 1 } },
  },
  decorators: [
    (Story) => (
      <div className="max-w-full pt-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AgentBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference: wires draw in, then Kenny's update is taken back and travels in again, followed by Claude's. */
export const Overview: Story = { args: { animateIn: true } };

/** Board before any incoming update, no animation. */
export const Idle: Story = { args: { autoPlay: false, incoming: [] } };

/** Every incoming update already applied, no animation. */
export const Settled: Story = { args: { autoPlay: false } };

/** Keeps replaying the incoming updates. */
export const Looping: Story = { args: { loop: true, initialDelayMs: 800, intervalMs: 600, stepMs: undefined, initialApplied: 0 } };

/** Portuguese UI text. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    countLabel: "hoje",
    labels: {
      agents: "Agentes",
      projects: "Projetos",
      outputs: "Saídas",
      active: "Ativo",
      idle: "Inativo",
      updates: (n) => `${n} ${n === 1 ? "atualização" : "atualizações"}`,
    },
  },
};
