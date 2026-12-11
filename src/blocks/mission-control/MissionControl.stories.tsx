import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { MissionControl } from "./MissionControl";
import { agents, events, filters, needsYou, windowMinutes, windowStart } from "./missionData";

const meta = {
  title: "Blocks/Mission Control",
  component: MissionControl,
  tags: ["autodocs"],
  args: {
    title: "Mission control",
    filters,
    windowStart,
    windowMinutes,
    events,
    agents,
    needsYou,
    speed: 9.6,
    onFilterChange: fn(),
    onAnswer: fn(),
    onOpenItem: fn(),
  },
  argTypes: { speed: { control: { type: "range", min: 0, max: 30, step: 0.1 } } },
} satisfies Meta<typeof MissionControl>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/mission-control-dark.mp4`). */
export const Overview: Story = {};

/** Clocks and the activity window frozen. */
export const Paused: Story = { args: { speed: 0 } };

/** The app owns the filter and the selected lead agent. */
export const Controlled: Story = {
  render: (args) => {
    const [filter, setFilter] = useState("running");
    const [selectedId, setSelectedId] = useState("support");
    return <MissionControl {...args} filter={filter} onFilterChange={setFilter} agentsProps={{ selectedId, onSelectedChange: setSelectedId }} />;
  },
};

/** Portuguese text, euro and 24-hour clock. */
export const Translated: Story = {
  args: {
    title: "Centro de controlo",
    filters: [
      { value: "all", label: "Todos", count: 7 },
      { value: "running", label: "A correr", count: 3 },
      { value: "needs-you", label: "Precisam de ti", count: 3 },
      { value: "failed", label: "Falharam", count: 1 },
    ],
    labels: { filter: (title) => `Filtro de ${title}`, sinceYouLooked: "Desde que olhaste", agents: "Agentes", needsYou: "Precisam de ti" },
    sinceProps: {
      formatTime: (m) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`,
      labels: {
        since: (time) => `Desde as ${time}`,
        done: "concluídos",
        needYou: "precisam de ti",
        failed: "falharam",
        chart: "Atividade dos agentes enquanto estiveste fora",
      },
    },
    agentsProps: {
      locale: "pt-PT",
      currency: "EUR",
      formatDuration: (s) => `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, "0")} s`,
      answerLabel: "Responder",
      labels: {
        leadAgents: "Agentes principais",
        subAgentsOf: (name) => `Subagentes de ${name}`,
        status: { running: "A correr", done: "Concluído", "needs-you": "Precisa de ti", queued: "Em fila", failed: "Falhou" },
        noSubAgents: "Sem subagentes",
        needYou: (n) => `${n} ${n === 1 ? "precisa" : "precisam"} de ti`,
        failed: (n) => `${n} ${n === 1 ? "falhou" : "falharam"}`,
        allDone: (n) => `Todos os ${n} concluídos`,
        runningOf: (running, total) => `${running}/${total} a correr`,
        fleetSize: (a, s) => `${a} agentes / ${s} subagentes`,
        running: (n) => `${n} a correr`,
        needYouCount: (n) => `${n} precisam de ti`,
      },
    },
    needsYouProps: {
      formatDuration: (s) => `${Math.floor(s / 60)} min ${String(Math.floor(s % 60)).padStart(2, "0")} s`,
      labels: { failed: "Falhou", waiting: (time) => `À tua espera · ${time}` },
    },
  },
};
