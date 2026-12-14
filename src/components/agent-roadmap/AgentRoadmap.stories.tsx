import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ChartColumn, FileText, GitBranch, Globe, Layers, ShieldCheck } from "lucide-react";
import { AgentRoadmap, type RoadmapTask } from "./AgentRoadmap";

const ic = "size-[13px]";

const tasks: RoadmapTask[] = [
  {
    id: "node", title: "Migrate 1,284 repos to Node 22", icon: <GitBranch className={ic} />, start: "2026-03-02", end: "2026-05-15", forecastEnd: "2026-06-26",
    progress: 0.78, status: "off-track", agent: { name: "Migrator", color: "#0190fe" }, milestones: [{ date: "2026-04-10", label: "First 300 repos", done: true }],
    detail: "1,002 of 1,284 repos", now: "Repo 1,003 – fixing 2 failing tests",
    history: [0, 0.02, 0.06, 0.12, 0.2, 0.28, 0.36, 0.43, 0.5, 0.56, 0.61, 0.65, 0.69, 0.72, 0.75, 0.78],
  },
  {
    id: "embeddings", title: "Backfill product embeddings", icon: <Layers className={ic} />, start: "2026-06-01", end: "2026-07-31", forecastEnd: "2026-08-07",
    progress: 0.12, status: "at-risk", agent: { name: "Indexer", color: "#13b3a0" }, dependsOn: ["node"],
    detail: "1.4M of 11.8M items", now: "Waiting on the Node 22 migration for 3 services",
  },
  {
    id: "docs", title: "Translate the docs into 6 languages", icon: <Globe className={ic} />, start: "2026-04-06", end: "2026-07-03", progress: 0.64, status: "on-track",
    agent: { name: "Writer", color: "#a651f0" }, milestones: [{ date: "2026-05-08", label: "3 languages", done: true }, { date: "2026-06-19", label: "Review" }],
    detail: "4 of 6 languages", now: "Japanese – 212 of 340 pages",
    history: [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.64],
  },
  {
    id: "security", title: "Security review of 340 pull requests", icon: <ShieldCheck className={ic} />, start: "2026-05-04", end: "2026-07-03", progress: 0.55, status: "needs-you",
    agent: { name: "Reviewer", color: "#ee3e9e", cells: [0, 2, 4, 6, 8] }, detail: "187 of 340 pull requests", now: "Paused at 3 dependency upgrades",
    callout: { text: "3 dependency upgrades need your approval", action: "Review" },
  },
  {
    id: "notes", title: "Write the v4 release notes", icon: <FileText className={ic} />, start: "2026-07-13", end: "2026-08-07", progress: 0, status: "on-track",
    agent: { name: "Writer", color: "#a651f0" }, dependsOn: ["docs", "security"], detail: "Starts when docs and review are done", now: "Queued",
  },
  {
    id: "churn", title: "Churn analysis for Q2", icon: <ChartColumn className={ic} />, start: "2026-03-16", end: "2026-06-05", status: "done",
    agent: { name: "Analyst", color: "#f28a2e", cells: [1, 4, 6, 7, 8] }, detail: "Report sent to 4 people", now: "Done – 3 accounts flagged",
  },
];

const meta = {
  title: "Agents/Agent Roadmap",
  component: AgentRoadmap,
  tags: ["autodocs"],
  args: { tasks, start: "2025-12-01", weeks: 48, viewStart: "2026-03-23", today: "2026-06-09", weekWidth: 36, animate: true, onTaskSelect: fn(), onSelectedIdChange: fn(), onTaskAction: fn() },
} satisfies Meta<typeof AgentRoadmap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-roadmap-dark.mp4`). */
export const Overview: Story = {};

/** No animation, wider weeks. */
export const Zoomed: Story = { args: { animate: false, start: "2026-02-02", viewStart: "2026-05-04", weekWidth: 56, weeks: 30 } };

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    animate: false,
    labels: {
      roadmap: "Roteiro",
      statuses: {
        "on-track": "No prazo", behind: "Atrasado", "at-risk": "Em risco", "off-track": "Fora do prazo", paused: "Em pausa", "needs-you": "Precisa de si", done: "Concluído", planned: "Planeado",
      },
      task: (title, status, percent, from, to) => `${title}: ${status}, ${percent}% concluído, de ${from} a ${to}`,
      date: (month, day) => `${day} ${month}`,
      details: (title) => `Progresso de ${title}`,
      done: "concluído",
      now: "Agora",
      target: "Meta",
      projected: "Previsto",
      finished: "Terminado",
      late: (days) => (days >= 14 ? `${Math.round(days / 7)} semanas de atraso` : `${days} dias de atraso`),
      months: ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"],
      today: (month, day) => `${day} ${month}`,
    },
  },
};
