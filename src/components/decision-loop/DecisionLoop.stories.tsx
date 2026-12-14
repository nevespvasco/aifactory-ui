import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Braces, Tag, Timer } from "lucide-react";
import { DecisionLoop, type LoopDestination } from "./DecisionLoop";

/* Brand glyphs (story-supplied). */
const IntercomGlyph = () => (
  <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
    <rect width="16" height="16" rx="4" fill="#2f8ef5" />
    <path d="M4.5 5.5v4M6.8 4.8v5.4M9.2 4.8v5.4M11.5 5.5v4" stroke="#fff" strokeWidth="1" strokeLinecap="round" />
    <path d="M4.3 11.3c2.2 1.3 5.2 1.3 7.4 0" stroke="#fff" strokeWidth="1" strokeLinecap="round" fill="none" />
  </svg>
);
const StripeGlyph = () => (
  <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
    <rect width="16" height="16" rx="4" fill="#635bff" />
    <path
      d="M10.4 6.2c-.5-.5-1.3-.8-2.2-.8-1 0-1.7.5-1.7 1.2 0 1.7 4 .8 4 2.8 0 .9-.9 1.4-2.2 1.4-1 0-2-.4-2.6-1"
      stroke="#fff"
      strokeWidth="1.6"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);
const FolderGlyph = () => (
  <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
    <path d="M1.5 4a1.5 1.5 0 0 1 1.5-1.5h3l1.5 1.5h5.5A1.5 1.5 0 0 1 14.5 5.5V12a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 12Z" fill="#4aa8e8" />
    <path d="M1.5 6.2h13V12a1.5 1.5 0 0 1-1.5 1.5H3A1.5 1.5 0 0 1 1.5 12Z" fill="#6cc3f7" />
  </svg>
);
const LinearGlyph = () => (
  <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
    <defs>
      <clipPath id="linear-glyph">
        <circle cx="8" cy="8" r="7" />
      </clipPath>
    </defs>
    <circle cx="8" cy="8" r="7" fill="#6871d8" />
    <g clipPath="url(#linear-glyph)" stroke="#1c1c1e" strokeWidth="1.1">
      <path d="M0 7.5 8.5 16M0 10.5 5.5 16M0 4.5 11.5 16" />
    </g>
  </svg>
);
const GridGlyph = () => (
  <span aria-hidden className="grid size-4 grid-cols-[repeat(3,3px)] place-content-center gap-[1.5px]">
    {Array.from({ length: 9 }, (_, i) => (
      <i key={i} className="block size-[3px] rounded-[1px] bg-white/90" />
    ))}
  </span>
);

const destinations: LoopDestination[] = [
  { id: "refund", title: "Refund", subtitle: "Stripe", icon: <StripeGlyph />, count: 41 },
  { id: "reply", title: "Reply", subtitle: "Help center", icon: <FolderGlyph />, count: 128 },
  { id: "bug", title: "Bug report", subtitle: "Linear", icon: <LinearGlyph />, count: 17 },
  { id: "human", title: "Human review", subtitle: "Support team", icon: <GridGlyph />, count: 23 },
];

const meta = {
  title: "Agents/Decision Loop",
  component: DecisionLoop,
  tags: ["autodocs"],
  args: {
    source: {
      title: "Intercom",
      subtitle: "Input",
      icon: <IntercomGlyph />,
      message: {
        title: "Charged twice for my plan",
        body: "Hi, I see two charges of $38 on my card from this morning. Can you refund one of them?",
      },
      tags: [
        { label: "Amount", value: "$38", tone: "info" },
        { label: "Plan", value: "Pro", tone: "violet" },
        { label: "Refunds", value: "0", tone: "teal" },
      ],
    },
    classifier: {
      title: "Ticket triage",
      subtitle: "Claude Haiku 5.5",
      badge: "Typed output",
      choiceLabel: "Choice",
      pendingLabel: "Deciding…",
      options: [
        { id: "bug", label: "Bug report", score: 0.02 },
        { id: "reply", label: "Reply", score: 0.04 },
        { id: "refund", label: "Refund", score: 0.94 },
      ],
      details: [
        { id: "output", label: "Output", value: "refund | reply | bug", icon: <Braces /> },
        { id: "latency", label: "Latency", value: "380 ms", icon: <Timer /> },
        { id: "version", label: "Version", value: "v14 · Nov 28", icon: <Tag /> },
      ],
    },
    rules: {
      title: "Rules",
      subtitle: "Code, before anything happens",
      conditions: [
        { id: "score", keyword: "IF", field: "score", operator: "≥", threshold: true },
        { id: "amount", keyword: "AND", field: "amount", operator: "≤", value: 50, actual: 38 },
        { id: "refunds", keyword: "AND", field: "refunds", operator: "<", value: 2, actual: 0 },
      ],
      thenLabel: "Act alone",
      elseLabel: "Ask a person",
    },
    destinations,
    fallbackId: "human",
    defaultThreshold: 0.85,
    thresholdStep: 0.05,
    learnLabel: "Learn",
    autoPlay: true,
    loop: true,
    onThresholdChange: fn(),
    onRoute: fn(),
    onPlayingChange: fn(),
  },
  argTypes: {
    source: { control: false },
    classifier: { control: false },
    rules: { control: false },
    destinations: { control: false },
    defaultThreshold: { control: { type: "number", min: 0, max: 1, step: 0.05 } },
  },
} satisfies Meta<typeof DecisionLoop>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/decision-loop-dark.mp4`, 894x543 stage). */
export const Overview: Story = {
  parameters: { stage: false },
  render: (args) => (
    <div className="ui-stage" style={{ minHeight: 543 }}>
      <DecisionLoop {...args} />
    </div>
  ),
};

/** The finished run, not animating: routed to Refund, count updated. */
export const Static: Story = {
  args: { autoPlay: false },
  parameters: { stage: false },
  render: Overview.render,
};

/** Threshold above the model's confidence: the rules fail and the ticket goes to a person. */
export const AskAPerson: Story = {
  args: { defaultThreshold: 0.95 },
  parameters: { stage: false },
  render: Overview.render,
};

/** The app owns the threshold and the play state. */
export const Controlled: Story = {
  parameters: { stage: false },
  render: (args) => {
    const [threshold, setThreshold] = useState(0.9);
    const [playing, setPlaying] = useState(false);
    return (
      <div className="ui-stage" style={{ minHeight: 543 }}>
        <DecisionLoop {...args} threshold={threshold} onThresholdChange={setThreshold} playing={playing} onPlayingChange={setPlaying} />
      </div>
    );
  },
};

/** Every UI text replaced. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    learnLabel: "Aprender",
    pauseLabel: "Pausar",
    playLabel: "Iniciar",
    classifier: { ...meta.args.classifier, title: "Triagem de pedidos", choiceLabel: "Escolha", pendingLabel: "A decidir…" },
    labels: {
      if: "SE",
      and: "E",
      then: "ENTÃO",
      else: "SENÃO",
      passed: "cumprida",
      failed: "falhada",
      threshold: "Age sozinho acima de",
      lowerThreshold: () => "Baixar o limiar",
      raiseThreshold: () => "Subir o limiar",
      previousEvent: "Evento anterior",
      nextEvent: "Evento seguinte",
      details: (title) => `${title} – detalhes`,
      detailsPanel: (title) => `Detalhes de ${title}`,
      lastDecision: (title) => `${title} – última decisão`,
      lastDecisionPanel: (title) => `${title}, última decisão`,
      nothingYet: "Ainda nada aqui",
    },
  },
  parameters: { stage: false },
  render: Overview.render,
};
