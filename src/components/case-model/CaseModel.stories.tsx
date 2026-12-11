import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { PulseGlyph } from "@/components/card";
import { CaseModel, type CaseStage, type CaseTaskStatus } from "./CaseModel";

const X = [true, false, true, false, true, false, true, false, true];
const FULL = Array(9).fill(true);
const ROWS = [true, true, true, true, false, true, false, false, false];

const agent = (color: string, pattern: boolean[]) => (status: CaseTaskStatus) => (
  // `key` remounts the glyph when it starts/stops, so React never mixes its `animation` shorthand with `animationDelay` in one update.
  <PulseGlyph key={status === "working" ? "on" : "off"} color={color} pattern={pattern} paused={status !== "working"} />
);

/** Stand-in portraits; the recording uses photos. */
const Portrait = ({ hue }: { hue: number }) => (
  <svg viewBox="0 0 24 24" className="size-full" aria-hidden>
    <rect width="24" height="24" fill={`hsl(${hue} 18% 78%)`} />
    <circle cx="12" cy="10" r="4.4" fill={`hsl(${hue} 30% 88%)`} />
    <path d="M3 25c0-6 4-9 9-9s9 3 9 9z" fill={`hsl(${hue} 45% 34%)`} />
  </svg>
);

/** Simplified payment-provider glyph (brand marks are passed in as `icon`). */
const PayGlyph = () => (
  <svg viewBox="0 0 24 24" className="size-full" aria-hidden>
    <text x="12" y="18" textAnchor="middle" fontSize="17" fontWeight="800" fill="#6b5bff" fontFamily="Inter, sans-serif">
      S
    </text>
  </svg>
);

const stages: CaseStage[] = [
  {
    id: "intake",
    label: "Intake",
    items: [
      { kind: "task", id: "read", title: "Read the claim", subtitle: "Intake agent", icon: agent("#5b8def", X), requires: ["claim-form"], duration: 2.3 },
      { kind: "task", id: "cover", title: "Check the cover", subtitle: "Policy agent", icon: agent("#a35ee8", FULL), requires: ["policy", "read"], duration: 2.3 },
      { kind: "milestone", id: "covered", title: "Claim covered", requires: ["cover"] },
    ],
  },
  {
    id: "assessment",
    label: "Assessment",
    items: [
      { kind: "task", id: "assess", title: "Assess the damage", subtitle: "Vision agent", icon: agent("#2ec9a9", ROWS), requires: ["photos", "covered"], duration: 2.3 },
      { kind: "task", id: "price", title: "Price the repair", subtitle: "Estimate agent", icon: agent("#f2509b", ROWS), requires: ["assess"], duration: 2.3 },
      { kind: "task", id: "visit", title: "Site visit", subtitle: "Theo Laurent, adjuster", icon: <Portrait hue={30} />, optional: true, note: "Not planned" },
    ],
  },
  {
    id: "settlement",
    label: "Settlement",
    items: [
      { kind: "task", id: "approve", title: "Approve the payout", subtitle: "Mara Lindqvist", icon: <Portrait hue={350} />, requires: ["price"], duration: 2.3 },
      { kind: "task", id: "pay", title: "Pay out $2,480", subtitle: "Stripe", icon: <PayGlyph />, requires: ["approve"], duration: 1.5 },
      { kind: "milestone", id: "settled", title: "Claim settled", requires: ["pay"] },
    ],
  },
];

const meta = {
  title: "Agents/Case Model",
  component: CaseModel,
  tags: ["autodocs"],
  args: {
    cases: [
      { id: "4821", label: "Claim #4821", tone: "blue" },
      { id: "4822", label: "Claim #4822", tone: "purple" },
      { id: "4819", label: "Claim #4819", tone: "pink" },
    ],
    files: [
      { id: "claim-form", label: "Claim form" },
      { id: "policy", label: "Policy" },
      { id: "photos", label: "Photos", arrivesAt: 4.2 },
    ],
    stages,
    autoPlay: true,
    onCaseChange: fn(),
    onPlayingChange: fn(),
    onRestart: fn(),
    onComplete: fn(),
  },
} satisfies Meta<typeof CaseModel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/case-model-dark.mp4`). */
export const Overview: Story = {};

/** Frozen mid-run: first task done, second working. */
export const MidRun: Story = { args: { time: 3.9, autoPlay: false } };

/** Every task finished. */
export const Settled: Story = { args: { time: 30, autoPlay: false } };

export const Idle: Story = { args: { autoPlay: false } };

/** The app owns the selected case and whether the run is playing. */
export const Controlled: Story = {
  render: (args) => {
    const [caseId, setCaseId] = useState("4822");
    const [playing, setPlaying] = useState(false);
    return (
      <div className="flex flex-col gap-4">
        <label className="flex items-center gap-2 text-[13px] text-fg">
          <input type="checkbox" checked={playing} onChange={(e) => setPlaying(e.target.checked)} />
          Playing
        </label>
        <CaseModel {...args} caseId={caseId} onCaseChange={setCaseId} playing={playing} onPlayingChange={setPlaying} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    time: 3.9,
    autoPlay: false,
    labels: {
      waiting: "À espera",
      working: "A trabalhar",
      done: "Concluído",
      optional: "Opcional",
      pause: "Pausar",
      play: "Reproduzir",
      restart: "Reiniciar",
      cases: "Casos",
      caseFiles: "Ficheiros do caso",
      pending: " (pendente)",
      reached: " (atingido)",
      taskStatuses: { waiting: "à espera", working: "a trabalhar", done: "concluída", skipped: "ignorada" },
      task: (title, status) => `${title}: ${status}`,
      seconds: (s) => `${s}s`,
    },
  },
};
