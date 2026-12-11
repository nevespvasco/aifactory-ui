import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import {
  HandoffRelay,
  type RelayAgent,
  type HandoffEvent,
} from "./HandoffRelay";

/** Intercom-style mark: full-bleed blue tile. */
const IntercomMark = () => (
  <svg viewBox="0 0 20 20" className="size-5" aria-hidden>
    <rect width="20" height="20" fill="#2a8bf2" />
    <g stroke="#fff" strokeWidth="1.3" strokeLinecap="round" fill="none">
      <path d="M6.3 6.5v4.2M8.7 5.8v5.6M11.3 5.8v5.6M13.7 6.5v4.2" />
      <path d="M5.8 13.1c2.6 1.8 5.8 1.8 8.4 0" />
    </g>
  </svg>
);

/** Linear-style mark: striped violet disc. */
const LinearMark = () => (
  <svg viewBox="0 0 20 20" className="size-[14px]" aria-hidden>
    <defs>
      <clipPath id="hr-linear">
        <circle cx="10" cy="10" r="9" />
      </clipPath>
    </defs>
    <g clipPath="url(#hr-linear)">
      <circle cx="10" cy="10" r="9" fill="#5e6ad2" />
      <g stroke="#1b1b1d" strokeWidth="1.2">
        <path d="M0 5l15 15M0 9.5l10.5 10.5M5 0l15 15M9.5 0l10.5 10.5" />
      </g>
    </g>
  </svg>
);

/** Drive-style mark: three-part green triangle. */
const DriveMark = () => (
  <svg viewBox="0 0 20 18" className="h-[12px] w-[13px]" aria-hidden>
    <path d="M6.6 0h6.8l6.6 11.4h-6.8z" fill="#43ab7a" />
    <path d="M6.6 0l3.4 5.9-6.6 11.4L0 11.4z" fill="#2f8a5f" />
    <path d="M3.4 17.3l3.4-5.9H20l-3.4 5.9z" fill="#389b6d" />
  </svg>
);

const agents: RelayAgent[] = [
  {
    id: "triage",
    name: "Triage",
    role: "Router",
    glyph: "000101111",
    color: "#517ed7",
    status: "classifying the request",
  },
  {
    id: "researcher",
    name: "Researcher",
    role: "Analyst",
    glyph: "111111110",
    color: "#ba81f7",
    status: "pulling 6 sources",
  },
  {
    id: "writer",
    name: "Writer",
    role: "Author",
    glyph: "111000111",
    color: "#e28f49",
    status: "drafting the summary",
  },
  {
    id: "reviewer",
    name: "Reviewer",
    role: "Approver",
    glyph: "101010101",
    color: "#7fcf9b",
    status: "checking the draft",
  },
];

const events: HandoffEvent[] = [
  {
    at: 0,
    label: "Run started",
    detail: "from Intercom",
    icon: <IntercomMark />,
    cost: 0.004,
  },
  { at: 0.5, label: "parsing request intent" },
  { at: 0.9, label: "scope: churn analysis" },
  { at: 1.4, label: "picking research route", icon: <LinearMark /> },
  {
    at: 1.8,
    handoffTo: "researcher",
    detail: "classified as research",
    cost: 0.01,
  },
  {
    at: 3.0,
    label: "querying Q2 ticket archive",
    icon: <IntercomMark />,
    cost: 0.05,
  },
  { at: 3.5, label: "214 tickets matched", icon: <IntercomMark />, cost: 0.09 },
  { at: 4.1, label: "clustering churn themes", cost: 0.13 },
  { at: 4.6, label: "6 sources shortlisted", icon: <DriveMark />, cost: 0.16 },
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
    labels: { agents: "Agentes", relayLog: "Registo", to: "para", restartRun: "Reiniciar execução", seconds: " s" },
  },
};
