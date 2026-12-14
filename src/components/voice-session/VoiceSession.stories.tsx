import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AlignLeft, AudioLines, CircleDot, CircleStop, Copy, Cpu, Download, Globe, Volume2 } from "lucide-react";
import { VoiceSession, type VoiceLatencyStage, type VoiceSegment, type VoiceSpeaker } from "./VoiceSession";

const AtlasMark = () => (
  <span className="grid size-3 grid-cols-3 gap-[1.5px]">
    {Array.from({ length: 9 }, (_, i) => (
      <i key={i} className="size-[3px] rounded-[1px] bg-[#4d8dff]/85 light:bg-[#156de4]/85" />
    ))}
  </span>
);
const mayaSvg =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" fill="#d9c7c2"/><path d="M3 7.5C3 3.8 5 2 8 2s5 1.8 5 5.5V12H3Z" fill="#4a3530"/><circle cx="8" cy="7.6" r="2.9" fill="#e8c3ae"/><path d="M3.5 16c.3-2.8 2-4.2 4.5-4.2s4.2 1.4 4.5 4.2Z" fill="#a8324a"/></svg>',
  );
const MayaAvatar = () => <img src={mayaSvg} alt="" className="size-4 rounded-[50%] bg-white/8 [box-shadow:0_0_0_0.5px_rgb(255_255_255/0.1)] light:[box-shadow:0_0_0_0.5px_rgb(0_0_0/0.06)]" />;

const speakers: VoiceSpeaker[] = [
  { id: "maya", name: "Maya", avatar: <MayaAvatar />, color: "#b9b9bd", kind: "user" },
  { id: "atlas", name: "Atlas", avatar: <AtlasMark />, color: "#3f6fd8", kind: "agent" },
];

const stages: VoiceLatencyStage[] = [
  { id: "endpoint", label: "Endpoint", icon: <CircleStop />, color: "color-mix(in srgb, var(--color-white) 30%, transparent)", lightColor: "rgb(194 194 194)" },
  { id: "transcribe", label: "Transcribe", icon: <AlignLeft />, color: "#a78bfa", lightColor: "#5e3ee0" },
  { id: "model", label: "Model", icon: <Cpu />, color: "#3aa8ff", lightColor: "#0090fe" },
  { id: "voice", label: "Voice", icon: <Volume2 />, color: "#f472b6", lightColor: "#dd0674" },
  { id: "network", label: "Network", icon: <Globe />, color: "#f9a8d4", lightColor: "#f28fc0" },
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
    defaultBudgetMs: 800,
    scaleMs: 1000,
    previousLatencies: [620, 625, 630, 630, 660],
    elapsedOffsetMs: 95_940,
    autoPlay: true,
    onPausedChange: fn(),
    onBargeIn: fn(),
    menu: {
      title: "Call",
      toggles: [
        { id: "transcript", label: "Show transcript", icon: <AlignLeft />, defaultChecked: true },
        { id: "noise", label: "Noise reduction", icon: <AudioLines />, defaultChecked: true },
        { id: "record", label: "Record call", icon: <CircleDot /> },
      ],
      budgetTitle: "Latency budget",
      budgets: [600, 800, 1000],
      actions: [
        { id: "copy", label: "Copy transcript", icon: <Copy /> },
        { id: "download", label: "Download recording", icon: <Download /> },
      ],
    },
    onBudgetChange: fn(),
    onMenuOpenChange: fn(),
    onCheckedChange: fn(),
    onMenuAction: fn(),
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
      settings: "Definições da chamada",
      waveform: "Forma de onda dos dois interlocutores",
      turn: (n) => `Turno ${n}`,
      statuses: { listening: "A ouvir", thinking: "A pensar", speaking: "A falar", paused: "Em pausa" },
      ms: (v) => `${v} ms`,
      gapMs: (v) => `${v} ms`,
      msUnit: "ms",
      voiceToVoice: "de voz para voz",
      measuring: "A medir",
      budgetDelta: (ms, under) => `${ms} ms ${under ? "abaixo" : "acima"}`,
      latencyBar: (total, budget, parts) => `${total} ms de um orçamento de ${budget} ms: ${parts.map((p) => `${p.label} ${p.ms} ms`).join(", ")}`,
      session: (n) => `Chamada de voz com ${n}`,
      stage: (label, ms, pct) => `${label}: ${ms} ms, ${pct}% da espera`,
      budget: (ms) => `${ms.toLocaleString("pt-PT")} ms`,
      elapsed: "Decorrido",
      turns: (n) => `${n} turnos`,
      p50: (v) => `P50 ${v} ms`,
      pause: "Pausar",
      resume: "Retomar",
      bargeIn: "Interromper",
    },
  },
};
