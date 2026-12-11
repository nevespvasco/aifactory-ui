import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileText, Globe, Layers, ShieldCheck } from "lucide-react";
import { AgentRoadmap, type RoadmapTask } from "./AgentRoadmap";

const Dots = ({ color, cells }: { color: string; cells: [number, number][] }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
    {cells.map(([x, y], i) => (
      <rect key={i} x={x * 4.500} y={y * 4.500} width="3" height="3" rx="0.600" fill={color} />
    ))}
  </svg>
);
const all: [number, number][] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y] as [number, number]));
const ic = "size-3";

const tasks: RoadmapTask[] = [
  {
    id: "node", title: "Migrate 84 repos to Node 22", start: "2026-03-10", end: "2026-06-01", forecastEnd: "2026-06-26", progress: 1, status: "at-risk",
    agentIcon: <Dots color="#2f8fe8" cells={all} />, milestones: [{ date: "2026-04-10", label: "First 20 repos", done: true }],
  },
  {
    id: "embeddings", title: "Backfill product embeddings", icon: <Layers className={ic} />, start: "2026-06-01", end: "2026-07-31", forecastEnd: "2026-08-07", progress: 0.135, status: "behind",
    agentIcon: <Dots color="#22b8a0" cells={all} />, dependsOn: ["node"],
  },
  {
    id: "docs", title: "Translate the docs into 6 languages", icon: <Globe className={ic} />, start: "2026-04-06", end: "2026-07-03", progress: 0.64, status: "on-track",
    agentIcon: <Dots color="#a45be8" cells={all} />, milestones: [{ date: "2026-05-08", label: "3 languages", done: true }, { date: "2026-06-19", label: "Review" }],
  },
  {
    id: "security", title: "Security review of 340 pull requests", icon: <ShieldCheck className={ic} />, start: "2026-05-04", end: "2026-07-03", progress: 0.55, status: "paused",
    agentIcon: <Dots color="#e8459a" cells={[[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]]} />,
  },
  { id: "notes", title: "Write the v4 release notes", icon: <FileText className={ic} />, start: "2026-07-13", end: "2026-08-07", status: "planned", dependsOn: ["docs", "security"] },
  {
    id: "churn", title: "Churn analysis for Q2", start: "2026-03-19", end: "2026-06-05", status: "done",
    agentIcon: <Dots color="#f0983e" cells={[[1, 0], [1, 1], [0, 2], [1, 2], [2, 2]]} />,
  },
];

const meta = {
  title: "Agents/Agent Roadmap",
  component: AgentRoadmap,
  tags: ["autodocs"],
  args: { tasks, start: "2026-03-23", weeks: 21, today: "2026-06-09", weekWidth: 36, animate: true, onTaskSelect: fn() },
} satisfies Meta<typeof AgentRoadmap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-roadmap-dark.mp4`). */
export const Overview: Story = {};

/** No animation, wider weeks. */
export const Zoomed: Story = { args: { animate: false, start: "2026-05-04", weekWidth: 56, weeks: 14 } };

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    animate: false,
    labels: {
      roadmap: "Roteiro",
      statuses: { "on-track": "No prazo", behind: "Atrasado", "at-risk": "Em risco", paused: "Em pausa", done: "Concluído", planned: "Planeado" },
      task: (title, status, percent, from, to) => `${title}: ${status}, ${percent}% concluído, de ${from} a ${to}`,
      months: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
      today: (month, day) => `${day} ${month}`,
    },
  },
};
