import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import {
  HandoffRelay,
  type RelayAgent,
  type HandoffEvent,
} from "./HandoffRelay";

/** Intercom-style mark, drawn in the colour of the agent that used it. */
const IntercomMark = () => (
  <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
    <g stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" fill="none">
      <path d="M6.3 6.5v4.2M8.7 5.8v5.6M11.3 5.8v5.6M13.7 6.5v4.2" />
      <path d="M5.8 13.1c2.6 1.8 5.8 1.8 8.4 0" />
    </g>
  </svg>
);

/** Linear-style mark. */
const LinearMark = () => (
  <svg viewBox="0 0 20 20" className="size-3" aria-hidden>
    <circle cx="10" cy="10" r="8.5" fill="none" stroke="currentColor" strokeWidth="2" />
    <path d="M3 12l5 5M2.5 8.5l9 9M5 4l11 11" stroke="currentColor" strokeWidth="1.4" />
  </svg>
);

/** Drive-style mark. */
const DriveMark = () => (
  <svg viewBox="0 0 20 18" className="h-3 w-[13px]" aria-hidden>
    <path d="M6.6 0h6.8l6.6 11.4h-6.8zM6.6 0l3.4 5.9-6.6 11.4L0 11.4zM3.4 17.3l3.4-5.9H20l-3.4 5.9z" fill="currentColor" />
  </svg>
);

const intercom = <IntercomMark />;
const linear = <LinearMark />;
const drive = <DriveMark />;

const agents: RelayAgent[] = [
  {
    id: "triage",
    name: "Triage",
    role: "Router",
    model: "Haiku 5.5",
    glyph: "000101111",
    color: "rgb(77 141 255 / 0.85)",
    lightColor: "rgb(56 131 232)",
    status: "classifying the request",
  },
  {
    id: "researcher",
    name: "Researcher",
    role: "Analyst",
    model: "Opus 5.5",
    glyph: "111111101",
    color: "#b77cf5",
    lightColor: "#a651f0",
    status: "pulling 6 sources",
  },
  {
    id: "writer",
    name: "Writer",
    role: "Author",
    model: "GPT-5",
    glyph: "111000111",
    color: "#f28a2e",
    lightColor: "#d9731a",
    status: "drafting the summary",
  },
  {
    id: "reviewer",
    name: "Reviewer",
    role: "Approver",
    model: "Gemini Pro",
    glyph: "101010101",
    color: "#5fc88a",
    lightColor: "#2f9e60",
    status: "checking the draft",
  },
];

const events: HandoffEvent[] = [
  {
    at: 0,
    label: "Run started",
    detail: "from Intercom",
    icon: intercom,
    cost: 0.004,
  },
  { at: 0.5, label: "parsing request intent" },
  { at: 0.9, label: "scope: churn analysis" },
  { at: 1.4, label: "picking research route", icon: linear },
  {
    at: 1.8,
    handoffTo: "researcher",
    detail: "classified as research",
    cost: 0.01,
  },
  {
    at: 3.0,
    label: "querying Q2 ticket archive",
    icon: intercom,
    cost: 0.05,
  },
  { at: 3.5, label: "214 tickets matched", icon: intercom, cost: 0.09 },
  { at: 4.1, label: "clustering churn themes", cost: 0.13 },
  { at: 4.6, label: "6 sources shortlisted", icon: drive, cost: 0.16 },
  { at: 5.1, handoffTo: "writer", detail: "6 sources attached", cost: 0.2 },
  { at: 6.2, label: "outlining 3 churn drivers", cost: 0.24 },
  { at: 7.0, label: "draft ready, 412 words", cost: 0.27 },
  { at: 7.4, handoffTo: "reviewer", detail: "draft for review", cost: 0.28 },
  { at: 8.3, label: "citations verified", cost: 0.3 },
  { at: 8.9, label: "approved", cost: 0.31 },
];

const meta = {
  title: "Agents/Handoff Relay",
  component: HandoffRelay,
  tags: ["autodocs"],
  args: {
    title: "Handoff Relay",
    task: "Summarize churn drivers from Q2 tickets",
    agents,
    events,
    autoPlay: true,
    speed: 1,
    onPause: fn(),
    onResume: fn(),
    onRestart: fn(),
    onComplete: fn(),
    onPlayingChange: fn(),
    onTimeChange: fn(),
  },
  argTypes: {
    agents: { control: false },
    events: { control: false },
    speed: { control: { type: "range", min: 0.25, max: 4, step: 0.25 } },
    initialTime: { control: { type: "number", step: 0.1 } },
  },
} satisfies Meta<typeof HandoffRelay>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/handoff-relay-dark.mp4`). */
export const Overview: Story = {};

/** Paused mid-run, while the Researcher holds the baton. */
export const Paused: Story = { args: { autoPlay: false, initialTime: 3.6 } };

/** The Researcher's card open: tools used, hand-offs, time held, steps and cost. */
export const AgentCard: Story = { args: { autoPlay: false, initialTime: 3.4, defaultOpenAgent: "researcher" } };

/** Every agent has run; the footer offers a replay. */
export const Complete: Story = { args: { autoPlay: false, initialTime: 99 } };

/** The app owns the clock and the playing state. */
export const Controlled: Story = {
  render: (args) => {
    const [time, setTime] = useState(3.6);
    const [playing, setPlaying] = useState(false);
    return <HandoffRelay {...args} time={time} onTimeChange={setTime} playing={playing} onPlayingChange={setPlaying} />;
  },
};

/** Every UI text replaced through `labels`, the button labels and the money through `locale` / `currency`. */
export const Translated: Story = {
  args: {
    title: "Revezamento",
    task: "Resumir os motivos de cancelamento do 2.º trimestre",
    autoPlay: false,
    initialTime: 5.6,
    locale: "pt-PT",
    currency: "EUR",
    completeLabel: "Execução concluída",
    pauseLabel: "Pausar",
    resumeLabel: "Retomar",
    replayLabel: "Repetir",
    labels: {
      agents: "Agentes – Enter abre o cartão de um agente",
      agentButton: "{name}, {role}, {model} – {state}",
      done: "Concluído",
      working: "A trabalhar",
      waiting: "À espera",
      agentOf: "Agente {n} de {total}",
      close: "Fechar",
      handoffs: "Passagens",
      from: "De",
      toAgent: "Para",
      heldIt: "Tempo",
      steps: "Passos",
      cost: "Custo",
      jumpTo: "Ir para {time}",
      pausedAt: "Em pausa aos",
      holdsTask: "{name} tem a tarefa.",
      relayLog: "Registo",
      to: "para",
      restartRun: "Reiniciar execução",
      seconds: " s",
    },
  },
};
