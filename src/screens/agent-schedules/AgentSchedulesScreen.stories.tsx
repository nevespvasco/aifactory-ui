import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { RefreshCw } from "lucide-react";
import { AgentSchedulesScreen } from "./AgentSchedulesScreen";

const meta = {
  title: "Screens/Agent Schedules",
  component: AgentSchedulesScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Fieldwork",
    nav: [
      { items: ["Thread", { label: "Inbox", count: 5 }, "Tasks", "Memory"] },
      { label: "Workspace", items: ["Schedules", "Activity", "Usage", "Permissions", "Settings"] },
    ],
    activeNav: "Schedules",
    title: "Schedules",
    count: "6 / 7",
    aroundNow: "Around now",
    activity: {
      title: "Agent activity",
      rate: "1 action / 10 min",
      line: [[0, 70], [8, 60], [14, 62], [22, 80], [30, 78], [40, 84], [50, 78], [58, 72], [62, 40], [66, 15], [70, 55], [74, 70], [80, 78], [90, 80], [100, 82]],
      runs: [4, 40, 44, 48, 62, 72, 88],
      hours: ["08:00", "10:00", "12:00", "14:00", "16:00", "18:00"],
      nextLabel: "Next:",
      nextValue: "Competitor scan · 11:49, in a moment",
    },
    listTitle: "Schedules",
    rows: [
      { id: "scan", name: "Competitor scan", cadence: "Every Thursday at 11:49", next: "Today 11:49", nextRel: "in a moment", status: "Done", statusTone: "neutral", cost: "€3.10", color: "#e08a45", on: true },
      { id: "triage", name: "Inbox triage", cadence: "Every 2 hours, 8:00 – 20:00", next: "Today 12:00", nextRel: "in 11 min", status: "Done", statusTone: "neutral", cost: "€0.18", color: "#a487e0", on: true },
      { id: "standup", name: "Standup notes", cadence: "Every weekday at 16:30", next: "Today 16:30", nextRel: "in 5 h", status: "Done", statusTone: "neutral", cost: "€0.26", color: "#a487e0", on: true },
      { id: "numbers", name: "Northwind numbers", cadence: "Every weekday at 7:45", next: "Tomorrow 07:45", nextRel: "in 20 h", status: "Done", statusTone: "neutral", cost: "€0.42", color: "#e08a45", on: true },
      { id: "weekly", name: "Weekly update", cadence: "Every Friday at 16:00", next: "Tomorrow 16:00", nextRel: "in 28 h", status: "Needs you", statusTone: "warning", cost: "€0.55", color: "#e08a45", on: true },
      { id: "invoice", name: "Invoice reminders", cadence: "On the 1st of every month", next: "Jan 1 09:00", nextRel: "in 22 days", status: "Failed", statusTone: "danger", cost: "€0.30", color: "#7e7e86", on: true },
      { id: "nightly", name: "Nightly evals", cadence: "Every night at 2:00", next: "", nextRel: "Paused", status: "Done", statusTone: "neutral", cost: "€4.80", color: "#4fb59a", on: false },
    ],
    selectedId: "scan",
    detail: {
      name: "Competitor scan",
      cadence: "Every Thursday at 11:49 · Northwind",
      icon: <RefreshCw />,
      runNow: "Run now",
      pause: "Pause",
      perRun: "€3.10 per run",
      whatTitle: "What it does",
      what: "Check the nine makers' sites and shops for new prices, models and campaigns – and tell me what changed since last week.",
      nextTitle: "Next runs",
      next: [{ title: "Today 11:49", meta: "in a moment" }, { title: "Dec 17 11:49", meta: "in 7 days" }],
      skip: "Skip",
      lastTitle: "Last runs",
      last: [
        { title: "2 makers cut prices, 1 new model", meta: "Dec 3 11:49 · €3.42", status: "Done", tone: "neutral" },
        { title: "Nothing changed", meta: "Nov 26 11:49 · €2.80", status: "Done", tone: "neutral" },
        { title: "Three shops blocked the browser", meta: "Nov 19 11:49 · €1.20", status: "Failed", tone: "danger" },
      ],
    },
  },
  argTypes: { nav: { control: false }, rows: { control: false }, detail: { control: false }, activity: { control: false } },
} satisfies Meta<typeof AgentSchedulesScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors `videos/screens/agent-schedules-dark.mp4`. */
export const Overview: Story = {};

/** The sidebar and the detail panel wired to the app: navigation, search, user, translated labels, row, switch and button callbacks. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Schedules: "Agendamentos", Activity: "Atividade", Usage: "Utilização", Permissions: "Permissões", Settings: "Definições" },
      sectionLabels: { g1: "Espaço de trabalho" },
    },
    onSelectSchedule: fn(),
    onSelectedScheduleIdChange: fn(),
    onToggleSchedule: fn(),
    onRunNow: fn(),
    onPause: fn(),
    onSkipRun: fn(),
    onCloseTab: fn(),
    onTogglePanel: fn(),
    labels: { enabled: (name) => `${name} ativo`, closeTab: "Fechar separador", togglePanel: "Mostrar ou ocultar painel" },
  },
};

/** The selected schedule and the switches owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [selected, setSelected] = useState("triage");
    const [enabled, setEnabled] = useState<Record<string, boolean>>({ scan: true, triage: false, standup: true, numbers: true, weekly: true, invoice: false, nightly: false });
    return (
      <AgentSchedulesScreen
        {...args}
        selectedScheduleId={selected}
        onSelectedScheduleIdChange={setSelected}
        enabled={enabled}
        onEnabledChange={setEnabled}
      />
    );
  },
};
