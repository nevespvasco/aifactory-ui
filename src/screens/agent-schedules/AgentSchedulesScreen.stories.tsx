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
      rate: "2 actions / 10 min",
      line: [[0, 70], [8, 60], [14, 62], [22, 80], [30, 78], [40, 84], [50, 78], [58, 72], [62, 40], [66, 15], [70, 55], [74, 70], [80, 78], [90, 80], [100, 82]],
      runs: [33.4, 89.6, 91.6],
      runLabels: ["Competitor scan, 01:00, in a moment", "Northwind numbers, 07:45, in 7 h", "Inbox triage, 08:00, in 7 h"],
      hours: ["21:00", "00:00", "03:00", "06:00", "09:00"],
      nextLabel: "Next:",
      nextValue: "Competitor scan · 01:00, in a moment",
    },
    listTitle: "Schedules",
    rows: [
      { id: "scan", name: "Competitor scan", cadence: "Every Thursday at 01:00", next: "Today 01:00", nextRel: "in a moment", status: "Done", statusTone: "neutral", cost: "€3.10", color: "#f2a15c", on: true },
      { id: "numbers", name: "Northwind numbers", cadence: "Every weekday at 7:45", next: "Today 07:45", nextRel: "in 7 h", status: "Done", statusTone: "neutral", cost: "€0.42", color: "#f2a15c", on: true },
      { id: "triage", name: "Inbox triage", cadence: "Every 2 hours, 8:00 – 20:00", next: "Today 08:00", nextRel: "in 7 h", status: "Done", statusTone: "neutral", cost: "€0.18", color: "#b98af0", on: true },
      { id: "standup", name: "Standup notes", cadence: "Every weekday at 16:30", next: "Today 16:30", nextRel: "in 16 h", status: "Done", statusTone: "neutral", cost: "€0.26", color: "#b98af0", on: true },
      { id: "weekly", name: "Weekly update", cadence: "Every Friday at 16:00", next: "Tomorrow 16:00", nextRel: "in 39 h", status: "Needs you", statusTone: "warning", cost: "€0.55", color: "#f2a15c", on: true },
      { id: "invoice", name: "Invoice reminders", cadence: "On the 1st of every month", next: "Feb 1 09:00", nextRel: "in 31 days", status: "Failed", statusTone: "danger", cost: "€0.30", color: "rgb(255 255 255 / 0.32)", on: true },
      { id: "nightly", name: "Nightly evals", cadence: "Every night at 2:00", next: "", nextRel: "Paused", status: "Done", statusTone: "neutral", cost: "€4.80", color: "#4fc3b4", on: false },
    ],
    selectedId: "scan",
    detail: {
      name: "Competitor scan",
      cadence: "Every Thursday at 01:00 · Northwind",
      icon: <RefreshCw />,
      runNow: "Run now",
      pause: "Pause",
      perRun: "€3.10 per run",
      whatTitle: "What it does",
      what: "Check the nine makers' sites and shops for new prices, models and campaigns – and tell me what changed since last week.",
      nextTitle: "Next runs",
      next: [{ title: "Today 01:00", meta: "in a moment" }, { title: "Jan 8 01:00", meta: "in 7 days" }],
      skip: "Skip",
      lastTitle: "Last runs",
      last: [
        { title: "2 makers cut prices, 1 new model", meta: "Dec 25 01:00 · €3.42", status: "Done", tone: "neutral" },
        { title: "Nothing changed", meta: "Dec 18 01:00 · €2.80", status: "Done", tone: "neutral" },
        { title: "Three shops blocked the browser", meta: "Dec 11 01:00 · €1.20", status: "Failed", tone: "danger" },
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
