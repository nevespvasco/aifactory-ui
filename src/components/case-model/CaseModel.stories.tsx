import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CaseModel, type CaseFile, type CaseGlyph, type CaseStage } from "./CaseModel";

const cells = (rows: string) => rows.replace(/\//g, "").split("").map((c) => c === "#");
const BLUE_AGENT: CaseGlyph = { color: "rgb(77 141 255 / 0.85)", lightColor: "#3883e8", pattern: cells("#.#/.#./#.#") };
const POLICY: CaseGlyph = { color: "#a651f0", pattern: cells(".#./#.#/###") };
const VISION: CaseGlyph = { color: "#13b3a0", pattern: cells("###/#.#/...") };
const ESTIMATE: CaseGlyph = { color: "#ee3e9e", pattern: cells("###/#.#/...") };
const FRAUD: CaseGlyph = { color: "#f28a2e", pattern: cells("###/.#./.#.") };
const POLICE: CaseGlyph = { color: "#13b3a0", pattern: cells("#.#/.#./###") };

/** Stand-in portrait as a plain <img> (the reference uses photos, not available as files). */
const portrait = (skin: string, hair: string, shirt: string, bg: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><rect width="48" height="48" fill="${bg}"/><path d="M6 50c0-11 8-17 18-17s18 6 18 17z" fill="${shirt}"/><ellipse cx="24" cy="21" rx="8" ry="9.5" fill="${skin}"/><path d="M15.5 19c0-8 4-11 8.5-11s8.5 3 8.5 11c-2-4-5-5-8.5-5s-6.5 1-8.5 5z" fill="${hair}"/></svg>`,
  )}`;
const Photo = ({ src }: { src: string }) => <img src={src} alt="" width={24} height={24} />;
const THEO = portrait("#d9b49a", "#3a3a3a", "#2f3b2f", "#c9ccd0");
const MARA = portrait("#e8c3a8", "#3b2219", "#b3202e", "#d8d4cf");
const JONAS = portrait("#d9b49a", "#2b2420", "#3b4a5a", "#b9c4cf");

/** Simplified payment-provider mark (brand marks are passed in as `icon`). */
const PayGlyph = () => (
  <svg viewBox="0 0 14 14" width={14} height={14} aria-hidden>
    <path
      d="M7.6 5.4c-1.1-.4-1.7-.6-1.7-1.1 0-.4.4-.7 1-.7 1 0 2 .4 2.7.8l.4-2.4c-.6-.3-1.7-.7-3.2-.7-1.1 0-2 .3-2.6.8-.7.5-1 1.3-1 2.2 0 1.6 1 2.3 2.6 2.9 1.1.4 1.4.7 1.4 1.1 0 .5-.4.8-1.1.8-.9 0-2.3-.4-3.2-1l-.4 2.5c.8.4 2.2.9 3.6.9 1.2 0 2.1-.3 2.8-.8.7-.6 1.1-1.4 1.1-2.4 0-1.6-1-2.3-2.4-2.9z"
      fill="#635bff"
    />
  </svg>
);

const stages: CaseStage[] = [
  {
    id: "intake",
    label: "Intake",
    items: [
      { kind: "task", id: "read", title: "Read the claim", subtitle: "Intake agent", glyph: BLUE_AGENT, requires: ["claim-form"], duration: 1.5 },
      { kind: "task", id: "cover", title: "Check the cover", subtitle: "Policy agent", glyph: POLICY, requires: ["read", "policy"], duration: 1.5 },
      { kind: "milestone", id: "covered", title: "Claim covered", requires: ["cover"] },
    ],
  },
  {
    id: "assessment",
    label: "Assessment",
    items: [
      { kind: "task", id: "assess", title: "Assess the damage", subtitle: "Vision agent", glyph: VISION, requires: ["covered", "photos"], duration: 1.5 },
      { kind: "task", id: "price", title: "Price the repair", subtitle: "Estimate agent", glyph: ESTIMATE, requires: ["assess"], duration: 1.5 },
      { kind: "task", id: "visit", title: "Site visit", subtitle: "Theo Laurent, adjuster", icon: <Photo src={THEO} />, optional: true, note: "Not planned" },
    ],
  },
  {
    id: "settlement",
    label: "Settlement",
    items: [
      { kind: "task", id: "approve", title: "Approve the payout", subtitle: "Mara Lindqvist", icon: <Photo src={MARA} />, requires: ["price"], duration: 1.5 },
      { kind: "task", id: "pay", title: "Pay out $2,480", subtitle: "Stripe", icon: <PayGlyph />, requires: ["approve"], duration: 1.2 },
      { kind: "milestone", id: "settled", title: "Claim settled", requires: ["pay"] },
    ],
  },
];
const files: CaseFile[] = [
  { id: "claim-form", label: "Claim form" },
  { id: "policy", label: "Policy" },
  { id: "photos", label: "Photos", arrivesAt: 4.2 },
];

/** Claim #4822 (roof damage): the same three stages with different tasks, files and a $6,150 payout. */
const stages4822: CaseStage[] = [
  {
    id: "intake",
    label: "Intake",
    items: [
      { kind: "task", id: "read", title: "Read the claim", subtitle: "Intake agent", glyph: BLUE_AGENT, requires: ["claim-form"], duration: 1.5 },
      { kind: "task", id: "cover", title: "Check the cover", subtitle: "Policy agent", glyph: POLICY, requires: ["read"], duration: 1.5 },
      { kind: "milestone", id: "covered", title: "Claim covered", requires: ["cover"] },
    ],
  },
  {
    id: "assessment",
    label: "Assessment",
    items: [
      { kind: "task", id: "assess", title: "Assess the roof", subtitle: "Vision agent", glyph: VISION, requires: ["covered", "roof-photos"], duration: 1.5 },
      { kind: "task", id: "quote", title: "Check the quote", subtitle: "Estimate agent", glyph: ESTIMATE, requires: ["assess", "roofer-quote"], duration: 1.5 },
    ],
  },
  {
    id: "settlement",
    label: "Settlement",
    items: [
      { kind: "task", id: "approve", title: "Approve the payout", subtitle: "Jonas Weber", icon: <Photo src={JONAS} />, requires: ["quote"], duration: 1.5 },
      { kind: "task", id: "pay", title: "Pay out $6,150", subtitle: "Stripe", icon: <PayGlyph />, requires: ["approve"], duration: 1.2 },
      { kind: "milestone", id: "settled", title: "Claim settled", requires: ["pay"] },
    ],
  },
];
const files4822: CaseFile[] = [
  { id: "claim-form", label: "Claim form" },
  { id: "roof-photos", label: "Roof photos", arrivesAt: 4.2 },
  { id: "roofer-quote", label: "Roofer's quote", arrivesAt: 6.8 },
];

/** Claim #4819 (stolen bike): a fraud screen and a police report before a $1,290 payout. */
const stages4819: CaseStage[] = [
  {
    id: "intake",
    label: "Intake",
    items: [
      { kind: "task", id: "read", title: "Read the claim", subtitle: "Intake agent", glyph: BLUE_AGENT, requires: ["claim-form"], duration: 1.5 },
      { kind: "task", id: "fraud", title: "Screen for fraud", subtitle: "Fraud agent", glyph: FRAUD, requires: ["read"], duration: 1.5 },
    ],
  },
  {
    id: "assessment",
    label: "Assessment",
    items: [
      { kind: "task", id: "verify", title: "Verify the report", subtitle: "Police-report agent", glyph: POLICE, requires: ["fraud", "police-report"], duration: 1.5 },
      { kind: "task", id: "value", title: "Value the bike", subtitle: "Estimate agent", glyph: ESTIMATE, requires: ["verify"], duration: 1.5 },
    ],
  },
  {
    id: "settlement",
    label: "Settlement",
    items: [
      { kind: "task", id: "pay", title: "Pay out $1,290", subtitle: "Stripe", icon: <PayGlyph />, requires: ["value"], duration: 1.2 },
      { kind: "milestone", id: "settled", title: "Claim settled", requires: ["pay"] },
    ],
  },
];
const files4819: CaseFile[] = [
  { id: "claim-form", label: "Claim form" },
  { id: "receipt", label: "Receipt" },
  { id: "police-report", label: "Police report", arrivesAt: 4.6 },
];

const meta = {
  title: "Agents/Case Model",
  component: CaseModel,
  tags: ["autodocs"],
  args: {
    cases: [
      { id: "4821", label: "Claim #4821", tone: "blue", stages, files },
      { id: "4822", label: "Claim #4822", tone: "purple", stages: stages4822, files: files4822 },
      { id: "4819", label: "Claim #4819", tone: "pink", stages: stages4819, files: files4819 },
    ],
    files,
    stages,
    autoPlay: true,
    leadIn: 0.28,
    startDelay: 0.3,
    handoff: 1,
    onCaseChange: fn(),
    onPlayingChange: fn(),
    onRestart: fn(),
    onComplete: fn(),
  },
} satisfies Meta<typeof CaseModel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference: each claim tab has its own stages and files; a card opens its details. */
export const Overview: Story = { args: { intro: true } };

/**
 * Each tab carries its own stages and files; choosing a tab swaps them and restarts the run. Opens on Claim #4822
 * (reference screenshot): the panel is as tall as the tallest case, so it does not jump between tabs.
 */
export const PerCaseData: Story = {
  args: {
    defaultCaseId: "4822",
    cases: [
      { id: "4821", label: "Claim #4821", tone: "blue", stages, files },
      { id: "4822", label: "Claim #4822", tone: "purple", stages: stages4822, files: files4822 },
      { id: "4819", label: "Claim #4819", tone: "pink", stages: stages4819, files: files4819 },
    ],
  },
};

/** One shared set of stages for every tab (no per-case data). */
export const SharedStages: Story = {
  args: {
    cases: [
      { id: "4821", label: "Claim #4821", tone: "blue" },
      { id: "4822", label: "Claim #4822", tone: "purple" },
      { id: "4819", label: "Claim #4819", tone: "pink" },
    ],
  },
};

/** A card's details popover held open by the app. */
export const DetailsOpen: Story = { args: { time: 1, autoPlay: false, defaultOpenItemId: "cover" } };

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
      <div className="flex w-full max-w-[754px] flex-col gap-4">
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
      caseFiles: "Processo",
      pending: " (pendente)",
      reached: " (atingido)",
      taskStatuses: { waiting: "à espera", working: "a trabalhar", done: "concluída", skipped: "ignorada" },
      task: (title, status, subtitle) => [title, subtitle, status].filter(Boolean).join(", "),
      milestone: (title, reached) => `Marco ${title}, ${reached ? "atingido" : "ainda não atingido"}`,
      started: (title) => `${title} começou`,
      finished: (title) => `${title} concluída`,
      seconds: (s) => `${s}s`,
      stage: "Fase",
      startedAt: "Início",
      ago: (s) => `há ${s}s`,
      notYet: "Ainda não",
      startsWhen: "Começa quando",
      reachedWhen: "Atingido quando",
      kindTask: "Tarefa",
      kindMilestone: "Marco",
      inFile: "No processo",
      notInYet: "Ainda não chegou",
      reachedStatus: "Atingido",
    },
  },
};
