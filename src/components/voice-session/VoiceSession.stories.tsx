import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AlignLeft, CircleStop, Cpu, Globe, Volume2 } from "lucide-react";
import { VoiceSession, type VoiceLatencyStage, type VoiceSegment, type VoiceSpeaker } from "./VoiceSession";

const AtlasMark = () => (
  <svg viewBox="0 0 14 14" width="14" height="14">
    {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => <rect key={`${r}${c}`} x={1 + c * 4.5} y={1 + r * 4.5} width="3" height="3" rx="0.6" fill="#4b7be5" />))}
  </svg>
);
const MayaAvatar = () => (
  <svg viewBox="0 0 16 16" width="16" height="16">
    <rect width="16" height="16" fill="#d9c7c2" />
    <path d="M3 7.5C3 3.8 5 2 8 2s5 1.8 5 5.5V12H3Z" fill="#4a3530" />
    <circle cx="8" cy="7.6" r="2.9" fill="#e8c3ae" />
    <path d="M3.5 16c.3-2.8 2-4.2 4.5-4.2s4.2 1.4 4.5 4.2Z" fill="#a8324a" />
  </svg>
);

const speakers: VoiceSpeaker[] = [
  { id: "maya", name: "Maya", avatar: <MayaAvatar />, color: "#b9b9bd", kind: "user" },
  { id: "atlas", name: "Atlas", avatar: <AtlasMark />, color: "#3f6fd8", kind: "agent" },
];

const stages: VoiceLatencyStage[] = [
  { id: "endpoint", label: "Endpoint", icon: <CircleStop />, color: "#6b6b70" },
  { id: "transcribe", label: "Transcribe", icon: <AlignLeft />, color: "#a78bfa" },
  { id: "model", label: "Model", icon: <Cpu />, color: "#3b9af0" },
  { id: "voice", label: "Voice", icon: <Volume2 />, color: "#f066a8" },
  { id: "network", label: "Network", icon: <Globe />, color: "#f5a3cc" },
];

const segments: VoiceSegment[] = [
  { speaker: "maya", turn: 5, start: -7100, end: -5500, text: "So why was I charged for the year?" },
  {
    speaker: "atlas", turn: 5, start: -4875, end: -1400, text: "The renewal ran before the switch was applied. I'll fix that.",
    latency: { endpoint: 175, transcribe: 70, model: 220, voice: 115, network: 45 },
  },
  { speaker: "maya", turn: 6, start: 600, end: 3400, text: "Thanks. I think April was charged twice too." },
  {
    speaker: "atlas", turn: 6, start: 4025, end: 9500, text: "I can see both April charges. The second one is a duplicate, so I've refunded it to your card.",
    latency: { endpoint: 180, transcribe: 70, model: 210, voice: 120, network: 45 },
  },
];

const meta = {
  title: "AI/Voice Session",
  component: VoiceSession,
  tags: ["autodocs"],
  args: {
    name: "Atlas",
    description: "Billing support",
    speakers,
    segments,
    stages,
    budgetMs: 800,
    scaleMs: 1000,
    previousLatencies: [620, 625, 630, 630, 660],
    elapsedOffsetMs: 96_400,
    autoPlay: true,
    onPausedChange: fn(),
    onBargeIn: fn(),
    onSettings: fn(),
    onTimeChange: fn(),
  },
  argTypes: { speakers: { control: false }, segments: { control: false }, stages: { control: false } },
} satisfies Meta<typeof VoiceSession>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/voice-session-dark.mp4`): the session replays from clock 0. */
export const Overview: Story = {};

/** Frozen frames of the recording via the controlled clock. */
export const Listening: Story = { args: { time: 2250, autoPlay: false } };
export const Thinking: Story = { args: { time: 3742, autoPlay: false } };
export const Speaking: Story = { args: { time: 5250, autoPlay: false } };
export const Disabled: Story = { args: { time: 5250, autoPlay: false, disabled: true } };

/** The app owns the clock and the paused flag; the session only reports changes. */
export const Controlled: Story = {
  render: (args) => {
    const [time, setTime] = useState(3742);
    const [paused, setPaused] = useState(false);
    return (
      <div className="flex flex-col gap-4">
        <input type="range" min={-7000} max={9500} value={time} onChange={(e) => setTime(Number(e.target.value))} aria-label="Clock" />
        <VoiceSession {...args} time={time} onTimeChange={setTime} paused={paused} onPausedChange={setPaused} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    time: 5250,
    autoPlay: false,
    name: "Atlas",
    description: "Apoio à faturação",
    formatClock: (ms) => `${Math.floor(ms / 1000)} s`,
    labels: {
      settings: "Definições da sessão",
      waveform: "Forma de onda dos dois interlocutores",
      turn: (n) => `Turno ${n}`,
      statuses: { listening: "a ouvir", thinking: "a pensar", speaking: "a falar", paused: "em pausa" },
      ms: (v) => `${v} ms`,
      msUnit: "ms",
      voiceToVoice: "de voz para voz",
      measuring: "A medir",
      budgetDelta: (ms, under) => `${ms} ms ${under ? "abaixo" : "acima"}`,
      latencyBar: (total, budget) => `Latência ${total} de ${budget} ms de orçamento`,
      elapsed: "Decorrido",
      turns: (n) => `${n} turnos`,
      p50: (v) => `P50 ${v} ms`,
      pause: "Pausar",
      resume: "Retomar",
      bargeIn: "Interromper",
    },
  },
};
