import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CircleCheck, CircleDot, File, GitPullRequest, Link2, MessageSquare } from "lucide-react";
import { ScheduledRuns, type ScheduleMode, type ScheduledPlacement, type ScheduledTask } from "./ScheduledRuns";
import { ClaudeGlyph, DriveGlyph, GeminiGlyph, GitHubGlyph, LinearGlyph, NotionGlyph, OpenAIGlyph, SlackGlyph } from "./story-icons";

const files = (n: number) => ({ icon: <File />, value: n, label: `${n} files` });
const checks = (n: number) => ({ icon: <CircleCheck />, value: n, label: `${n} checks` });
const prs = (n: number) => ({ icon: <GitPullRequest />, value: n, label: `${n} pull requests` });
const links = (n: number) => ({ icon: <Link2 />, value: n, label: `${n} links` });
const comments = (n: number) => ({ icon: <MessageSquare />, value: n, label: `${n} messages` });
const issues = (n: number) => ({ icon: <CircleDot />, value: n, label: `${n} issues` });

const t = (task: ScheduledTask) => task;

const scheduled: ScheduledPlacement[] = [
  {
    dayId: "tue", session: 0,
    task: t({ id: "react19", title: "Upgrade to React 19", agent: "Claude Code", description: "Bump every package and fix what breaks", icon: <GitHubGlyph />, metrics: [files(48), prs(1)], percent: 30 }),
  },
  {
    dayId: "tue", session: 1,
    task: t({ id: "q4", title: "Q4 metrics report", agent: "Claude Code", description: "Signups, revenue and churn by region", icon: <DriveGlyph />, metrics: [files(6), comments(3)], percent: 40 }),
  },
  {
    dayId: "wed", session: 0,
    task: t({ id: "triage", title: "Triage 120 open issues", agent: "Codex", description: "Label, size and route each one", icon: <LinearGlyph />, metrics: [issues(120)], percent: 25 }),
  },
  {
    dayId: "wed", session: 2,
    task: t({ id: "help", title: "Rebuild help center search", agent: "Gemini CLI", description: "Index 340 articles and their links", icon: <NotionGlyph />, metrics: [files(340), links(50)], percent: 20 }),
  },
  {
    dayId: "thu", session: 0,
    task: t({ id: "v3", title: "Ship the v3.0 release", agent: "Claude Code", description: "Changelog, tag and publish", icon: <GitHubGlyph />, metrics: [prs(14), files(22)], percent: 60 }),
  },
];

const queue: ScheduledTask[] = [
  { id: "oauth", title: "Migrate auth to OAuth 2.1", agent: "Claude Code", description: "Move every login flow to the new provider", icon: <GitHubGlyph />, metrics: [files(63), checks(210)], percent: 140 },
  { id: "api", title: "Public API reference", agent: "Codex", description: "Every endpoint with a curl example", icon: <NotionGlyph />, metrics: [files(38), links(52)], percent: 45 },
  { id: "flaky", title: "Fix the flaky checkout suite", agent: "Claude Code", description: "Find why 12 tests fail on CI", icon: <GitHubGlyph />, metrics: [checks(12), prs(1)], percent: 35 },
  { id: "themes", title: "Support themes for October", agent: "Gemini CLI", description: "Cluster 480 tickets into themes", icon: <SlackGlyph />, metrics: [comments(480)], percent: 25 },
  { id: "billing", title: "Split billing into a service", agent: "Claude Code", description: "Move invoices, usage and plans out", icon: <LinearGlyph />, metrics: [files(112), prs(3)], percent: 90 },
  { id: "changelog", title: "November changelog", agent: "Gemini CLI", description: "Everything merged since October", icon: <NotionGlyph />, metrics: [prs(46)], percent: 20 },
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
    defaultMode: "auto",
    onModeChange: fn(),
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

/** Mirrors the reference recording (`videos/components/scheduled-runs-dark.mp4`): Auto mode files the queue one task at a time. */
export const Overview: Story = {};

/** Manual mode: nothing moves until a queued task is clicked (or activated with Enter/Space). */
export const Manual: Story = { args: { defaultMode: "manual" } };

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
      { dayId: "wed", session: 1, task: queue[2]! },
      { dayId: "wed", session: 1, task: queue[3]! },
      { dayId: "thu", session: 1, task: queue[4]! },
      { dayId: "tue", session: 2, task: queue[5]! },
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
    },
  },
};
