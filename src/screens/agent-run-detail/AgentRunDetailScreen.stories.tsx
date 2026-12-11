import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentRunDetailScreen, type RunDetailStep } from "./AgentRunDetailScreen";

const s = (id: string, name: string, kind: RunDetailStep["kind"], start: number, duration: number, extra: Partial<RunDetailStep> = {}): RunDetailStep => ({ id, name, kind, start, duration, ...extra });
const steps: RunDetailStep[] = [
  s("1", "Plan the migration", "thinking", 0, 3.2),
  s("2", "Read the schema", "tool", 3.3, 1.4),
  s("3", "Read 14 migrations", "tool", 4.7, 3.2),
  s("4", "Write migration 0042", "thinking", 8, 6.3),
  s("5", "Open pull request #491", "tool", 13.7, 0.9),
  s("6", "Reviewer checks the diff", "agent", 14.5, 7.4),
  s("7", "Run the test suite", "tool", 15, 5.3, { depth: 1 }),
  s("8", "Write the review", "thinking", 20.5, 1.6, { depth: 1 }),
  s("9", "Dry run on staging", "tool", 22, 1.4, { failed: true, label: "failed" }),
  s("10", "Dry run on staging · retry", "tool", 23.5, 9.6),
  s("11", "Add the missing index", "thinking", 33, 2.5),
  s("12", "Update pull request #491", "tool", 35.7, 0.9),
  s("13", "Run the test suite again", "tool", 36.6, 5.4),
  s("14", "Guard checks the data rules", "agent", 37, 7.4),
  s("15", "Scan the logs for personal data", "tool", 37.5, 3.4, { depth: 1 }),
  s("16", "Check the access rules", "thinking", 41, 3.2, { depth: 1 }),
  s("17", "Dry run on staging · final", "tool", 43.3, 0.2),
];

const meta = {
  title: "Screens/Agent Run Detail",
  component: AgentRunDetailScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Fieldwork",
    nav: [
      { items: ["Thread", { label: "Inbox", count: 2 }, "Tasks", "Agents", "Memory", "Skills"] },
      { label: "Workspace", items: ["Schedules", "Activity", "Usage", "Permissions", "Settings"] },
    ],
    activeNav: "Agents",
    title: "Migrate users table",
    subtitle: "Builder · Opus 5.5 · started 11:48",
    status: "Running",
    stop: "Stop",
    stats: [
      { label: "Time", value: "47s" },
      { label: "Cost", value: "€0.86" },
      { label: "Tokens", value: "57.7K" },
      { label: "Steps", value: <>17 · <span className="text-danger">1 failed</span></> },
    ],
    legend: { thinking: "Thinking", tool: "Tool call", agent: "Sub-agent", failed: "Failed" },
    axis: { labels: ["0s", "10s", "20s", "30s", "40s", "50s", "1m", "1m 10s"], step: 10, total: 70 },
    now: 45.8,
    steps,
    selectedId: "4",
    panel: {
      tab: "Write migration",
      title: "Write migration 0042",
      kind: "Thinking",
      done: "Done",
      fields: [
        { label: "Started", value: "+7.8s" },
        { label: "Took", value: "6.3s" },
        { label: "Tokens", value: "18,640 in · 2,104 out" },
        { label: "Cost", value: "€0.41" },
      ],
      inputTitle: "Input",
      input: "Write 0042_split_users with an up and a down step. Copy in batches of 5,000 and keep a view named users for old reads.",
      outputTitle: "Output",
      output: "CREATE TABLE accounts (…);\nCREATE TABLE profiles (…);\nINSERT INTO accounts SELECT … LIMIT 5000;\nCREATE VIEW users AS SELECT … ;",
      copy: "Copy",
    },
    onStop: fn(),
  },
  argTypes: { nav: { control: false }, steps: { control: false }, panel: { control: false }, stats: { control: false } },
} satisfies Meta<typeof AgentRunDetailScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors `videos/screens/agent-run-detail-dark.mp4`. */
export const Overview: Story = {};

/** The sidebar and the step panel wired to the app: navigation, search, user, translated labels, step selection and panel buttons. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Agents: "Agentes", Memory: "Memória", Skills: "Competências" },
      sectionLabels: { g1: "Espaço de trabalho" },
    },
    onStepSelect: fn(),
    onActiveStepIdChange: fn(),
    onCopyText: fn(),
    onCloseTab: fn(),
    onTogglePanel: fn(),
    labels: { seconds: " s", closeTab: "Fechar separador", togglePanel: "Mostrar ou ocultar painel" },
  },
};

/** The selected step owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [step, setStep] = useState("4");
    return <AgentRunDetailScreen {...args} activeStepId={step} onActiveStepIdChange={setStep} />;
  },
};
