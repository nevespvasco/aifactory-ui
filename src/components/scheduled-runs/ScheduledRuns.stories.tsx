import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CircleCheck, CircleDot, File, GitPullRequest, Link, MessageSquare } from "lucide-react";
import { ScheduledRuns, type ScheduleMode, type ScheduledPlacement, type ScheduledTask, type ScheduledTaskMetric } from "./ScheduledRuns";
import { ClaudeGlyph, DriveGlyph, GeminiGlyph, GitHubGlyph, LinearGlyph, NotionGlyph, OpenAIGlyph, SlackGlyph } from "./story-icons";

const metric = (icon: ScheduledTaskMetric["icon"], name: string, one: string, many: string) => (n: number): ScheduledTaskMetric => ({
  icon,
  value: n,
  name,
  label: `${n} ${n === 1 ? one : many}`,
});
const files = metric(<File strokeWidth={1.75} />, "Files changed", "file changed", "files changed");
const prs = (n: number) => metric(<GitPullRequest strokeWidth={1.75} />, n === 1 ? "Pull request" : "Pull requests", "pull request", "pull requests")(n);
const flaky = metric(<CircleCheck strokeWidth={1.75} />, "Flaky tests", "flaky test", "flaky tests");
const tests = metric(<CircleCheck strokeWidth={1.75} />, "Tests", "test", "tests");
const tickets = metric(<MessageSquare strokeWidth={1.75} />, "Tickets", "ticket", "tickets");
const issues = metric(<CircleDot strokeWidth={1.75} />, "Issues", "issue", "issues");
const pages = metric(<File strokeWidth={1.75} />, "Pages", "page", "pages");
const endpoints = metric(<Link strokeWidth={1.75} />, "Endpoints", "endpoint", "endpoints");
const sheets = metric(<File strokeWidth={1.75} />, "Sheets", "sheet", "sheets");
const comments = metric(<MessageSquare strokeWidth={1.75} />, "Comments", "comment", "comments");
const articles = metric(<File strokeWidth={1.75} />, "Articles", "article", "articles");
const queries = metric(<Link strokeWidth={1.75} />, "Queries", "query", "queries");

const claude = { agent: "Claude Code", agentId: "claude" };
const codex = { agent: "Codex", agentId: "codex" };
const gemini = { agent: "Gemini CLI", agentId: "gemini" };

const scheduled: ScheduledPlacement[] = [
  {
    dayId: "tue", session: 0,
    task: { id: "react19", title: "Upgrade to React 19", ...claude, description: "Bump every package and fix the breaking changes across the app", icon: <GitHubGlyph />, metrics: [files(48), prs(1)], percent: 30 },
  },
  {
    dayId: "wed", session: 0,
    task: { id: "triage", title: "Triage 120 open issues", ...codex, description: "Label, size and route every issue older than 30 days", icon: <LinearGlyph />, metrics: [issues(120)], percent: 25 },
  },
  {
    dayId: "thu", session: 0,
    task: { id: "v3", title: "Ship the v3.0 release", ...claude, description: "Changelog, migration guide, tags and the npm publish", icon: <GitHubGlyph />, metrics: [prs(14), files(22)], percent: 60 },
  },
  {
    dayId: "tue", session: 1,
    task: { id: "q4", title: "Q4 metrics report", ...claude, description: "Signups, activation and churn with a one-page summary for the board", icon: <DriveGlyph />, metrics: [sheets(6), comments(3)], percent: 40 },
  },
  {
    dayId: "wed", session: 2,
    task: { id: "help", title: "Rebuild help center search", ...gemini, description: "Index 340 articles and tune ranking on the top 50 queries", icon: <NotionGlyph />, metrics: [articles(340), queries(50)], percent: 20 },
  },
];

const queue: ScheduledTask[] = [
  { id: "oauth", title: "Migrate auth to OAuth 2.1", ...claude, description: "Move every login to PKCE and keep the old tokens working", icon: <GitHubGlyph />, metrics: [files(63), tests(210)], percent: 140 },
  { id: "api", title: "Public API reference", ...codex, description: "Every endpoint with a curl and an SDK example", icon: <NotionGlyph />, metrics: [pages(38), endpoints(52)], percent: 45 },
  { id: "flaky", title: "Fix the flaky checkout suite", ...claude, description: "Find why 12 tests fail one run in twenty and fix them", icon: <GitHubGlyph />, metrics: [flaky(12), prs(1)], percent: 35 },
  { id: "themes", title: "Support themes for October", ...gemini, description: "Cluster 480 tickets into themes, with quotes for each", icon: <SlackGlyph />, metrics: [tickets(480)], percent: 25 },
  { id: "billing", title: "Split billing into a service", ...claude, description: "Move invoices, usage and webhooks out of the monolith", icon: <LinearGlyph />, metrics: [files(112), prs(3)], percent: 90 },
  { id: "changelog", title: "November changelog", ...gemini, description: "Everything merged since November 1, grouped for skimmers", icon: <NotionGlyph />, metrics: [prs(46)], percent: 20 },
];

const meta = {
  title: "Agents/Scheduled Runs",
  component: ScheduledRuns,
  tags: ["autodocs"],
  args: {
    title: "This week",
    subtitle: "5-hour sessions",
    agents: [
      { id: "claude", label: "Claude Code", icon: <ClaudeGlyph /> },
      { id: "codex", label: "Codex", icon: <OpenAIGlyph /> },
      { id: "gemini", label: "Gemini CLI", icon: <GeminiGlyph /> },
    ],
    days: [
      { id: "tue", weekday: "Tue", date: 27 },
      { id: "wed", weekday: "Wed", date: 28 },
      { id: "thu", weekday: "Thu", date: 29 },
    ],
    sessions: ["07:00", "12:00", "17:00"],
    scheduled,
    queue,
    now: { dayId: "tue", session: 1 },
    autoPlay: true,
    startDelay: 1200,
    interval: 815,
    defaultMode: "auto",
    onModeChange: fn(),
    onAgentFilterChange: fn(),
    onOpenTaskChange: fn(),
    onSchedule: fn(),
  },
  argTypes: {
    mode: { control: "inline-radio", options: ["auto", "manual"] },
    defaultMode: { control: "inline-radio", options: ["auto", "manual"] },
    capacity: { control: { type: "number", min: 50, max: 200, step: 10 } },
    maxPerSession: { control: { type: "number", min: 1, max: 3 } },
    interval: { control: { type: "number", min: 300, max: 3000, step: 100 } },
    agents: { control: false },
    days: { control: false },
    scheduled: { control: false },
    queue: { control: false },
  },
} satisfies Meta<typeof ScheduledRuns>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference: Auto mode files the queue one task at a time. Agent marks filter the view; a card opens its details. */
export const Overview: Story = {};

/** Manual mode: nothing moves until a queued card is clicked (or activated with Enter/Space), or dragged into a session. */
export const Manual: Story = { args: { defaultMode: "manual" } };

/** One agent's tasks: the mark shows its name and the other cards fade. */
export const AgentFilter: Story = { args: { autoPlay: false, defaultAgentFilter: "claude" } };

/** A queued card's details, opened from the start. */
export const TaskDetails: Story = { args: { autoPlay: false, defaultOpenTask: "oauth" } };

/** End state of the recording: every task placed, the 140% migration split across two sessions. */
export const AllScheduled: Story = {
  args: {
    autoPlay: false,
    queue: [],
    scheduled: [
      ...scheduled,
      { dayId: "tue", session: 1, task: queue[0]!, percent: 60, part: [1, 2] },
      { dayId: "tue", session: 2, task: queue[0]!, percent: 80, part: [2, 2] },
      { dayId: "wed", session: 0, task: queue[1]! },
      { dayId: "tue", session: 2, task: queue[5]! },
      { dayId: "wed", session: 1, task: queue[2]! },
      { dayId: "wed", session: 1, task: queue[3]! },
      { dayId: "thu", session: 1, task: queue[4]! },
    ],
  },
};

/** The app owns the Auto/Manual mode. */
export const Controlled: Story = {
  render: function Render(args) {
    const [mode, setMode] = useState<ScheduleMode>("manual");
    return (
      <div className="flex flex-col gap-3">
        <button type="button" className="self-start text-[0.8125rem] text-fg-soft" onClick={() => setMode((m) => (m === "auto" ? "manual" : "auto"))}>
          Switch to {mode === "auto" ? "manual" : "auto"}
        </button>
        <ScheduledRuns {...args} mode={mode} onModeChange={setMode} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels` and the text props. */
export const Translated: Story = {
  args: {
    defaultMode: "manual",
    title: "Esta semana",
    subtitle: "sessões de 5 horas",
    queueLabel: "Por agendar",
    emptyLabel: "Tudo agendado",
    formatTaskCount: (n) => `${n} tarefas`,
    labels: {
      agents: "Agentes",
      mode: "Modo de agendamento",
      auto: "Automático",
      manual: "Manual",
      queue: "Por agendar",
      queueCount: (n) => `${n} por agendar`,
      schedule: (task) => `Agendar ${task.title}`,
      slot: (d, time, past) => `${d.weekday} ${d.date} ${time}${past ? " (passado)" : ""}`,
      agent: "Agente",
      session: "Sessão",
      needs: "Precisa de",
      notScheduled: "Ainda não agendada",
      sessionName: (d, time) => `${d.weekday} ${d.date} · ${time}`,
      needsQueued: (p, n) => (n > 1 ? `${p}% · dividida em ${n} sessões` : `${p}% de uma sessão`),
      needsPlaced: (p) => `${p}% da sessão`,
      dragHint: "Arraste-a para uma sessão para a marcar",
      sessionOver: "Esta sessão já terminou",
    },
  },
};
