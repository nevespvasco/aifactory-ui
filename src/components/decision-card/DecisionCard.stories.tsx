import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ReactNode } from "react";
import { fn } from "storybook/test";
import { Blocks, CircleDot, Sparkles, FolderClosed, ListTodo, Paperclip, PenLine, Puzzle, Target } from "lucide-react";
import { ChatComposer } from "@/components/chat-composer";
import { DecisionCard, DecisionCardView, type DecisionData } from "./DecisionCard";

/* Tile previews for the "empty state" decision (story-supplied artwork). */
const Preview = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 173.5 111.5" preserveAspectRatio="none" aria-hidden>
    <rect width="173.5" height="111.5" rx="8" fill="#1c1c1e" />
    {children}
  </svg>
);
const IllustrationPreview = () => (
  <Preview>
    <rect x="70" y="22" width="33.5" height="27.5" rx="6" fill="#4a4a4c" />
    <rect x="50.5" y="61" width="72.5" height="5" rx="2.5" fill="#3a3a3c" />
    <rect x="61.5" y="71.5" width="50.5" height="4.5" rx="2.25" fill="#3a3a3c" />
    <rect x="72.5" y="84.5" width="28" height="9.5" rx="4.75" fill="#8a8a8c" />
  </Preview>
);
const ChecklistPreview = () => (
  <Preview>
    <rect x="16" y="16" width="61.5" height="7" rx="3.5" fill="#454547" />
    <rect x="16" y="30.5" width="134" height="3" rx="1.5" fill="#2e2e30" />
    <rect x="16" y="30.5" width="45" height="3" rx="1.5" fill="#8a8a8c" />
    {[52, 71.5, 91].map((cy, i) => (
      <g key={cy}>
        <circle cx="21.5" cy={cy} r="5.5" fill={i === 0 ? "#9a9a9c" : "#3a3a3c"} />
        <rect x="36" y={cy - 2.5} width={[75, 64, 52.5][i]} height="5" rx="2.5" fill="#3a3a3c" />
      </g>
    ))}
  </Preview>
);
const SampleDataPreview = () => (
  <Preview>
    <rect x="47" y="16.5" width="72" height="16.5" rx="8.25" fill="#8a8a8c" />
    {[
      [19, 64],
      [41.5, 49.5],
      [63.5, 69.5],
      [86, 38.5],
      [108.5, 55.5],
      [130.5, 30.5],
    ].map(([x, y]) => (
      <rect key={x} x={x} y={y} width="14" height={94 - y} rx="3" fill="#333335" />
    ))}
  </Preview>
);

const queueDecision: DecisionData = {
  id: "ingest-queue",
  context: "Ingest pipeline",
  question: "Which queue should the ingest service use?",
  options: [
    { id: "kafka", label: "Kafka", description: "A durable log – a day of events to replay after a bad deploy", recommended: true },
    { id: "sqs", label: "SQS", description: "Managed, nothing to run – but no replay" },
    { id: "postgres", label: "Postgres queue", description: "The database you already have – won't keep up with the bursts" },
    { id: "nats", label: "NATS JetStream", description: "Light, with replay – a smaller community" },
  ],
};

const emptyStateDecision: DecisionData = {
  id: "empty-state",
  context: "Client dashboard",
  question: "Which empty state for the dashboard?",
  layout: "tiles",
  options: [
    { id: "illustration", label: "Illustration", preview: <IllustrationPreview /> },
    { id: "checklist", label: "Setup checklist", preview: <ChecklistPreview />, recommended: true },
    { id: "sample", label: "Sample data", preview: <SampleDataPreview /> },
  ],
};

const retryDecision: DecisionData = {
  id: "retry-policy",
  context: "Billing sync",
  question: "How should failed invoice syncs retry?",
  options: [
    { id: "backoff", label: "Exponential backoff", description: "Up to an hour between tries", recommended: true },
    { id: "fixed", label: "Every five minutes", description: "Simple – but noisy during outages" },
  ],
};

const weeklyDecision: DecisionData = {
  id: "weekly-update",
  context: "Weekly update",
  question: "Send the weekly update to Northwind?",
  details: [
    { label: "To", value: "Dana Reyes, Northwind" },
    { label: "Subject", value: "Week 45: ingest is live, dashboard in review" },
    { label: "Body", value: "Ingest runs on staging and took Tuesday's spike without losing an event…" },
  ],
  options: [
    { id: "approve", label: "Approve" },
    { id: "decline", label: "Decline" },
  ],
};

const meta = {
  title: "Agents/Decision Card",
  component: DecisionCard,
  tags: ["autodocs"],
  args: {
    decisions: [queueDecision, emptyStateDecision, weeklyDecision],
    status: "Three tasks wait on you – everything else keeps running.",
    ackLabel: (a) => (a.kind === "option" ? `${a.option.label} – on it.` : "On it."),
    badgeLabel: "Needs you",
    recommendedLabel: "Recommended",
    otherLabel: "Something else...",
    laterLabel: "Later",
    autoPlay: false,
    autoPlayDelay: 3300,
    onDecide: fn(),
    onDefer: fn(),
    onIndexChange: fn(),
  },
  argTypes: {
    decisions: { control: false },
    ackLabel: { control: false },
    formatPosition: { control: false },
  },
} satisfies Meta<typeof DecisionCard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/decision-card-dark.mp4`, 894x620 stage). */
export const Overview: Story = {
  args: { animated: true, autoPlay: true, autoPlayDelay: 3420 },
  parameters: { stage: false },
  render: (args) => (
    <div className="ui-stage" style={{ minHeight: 620 }}>
      <div className="flex w-[600px] max-w-full flex-col gap-2">
        <DecisionCard {...args} />
        <ChatComposer
          size="small"
          addMenu={[
            { id: "files", label: "Files and folders", icon: <Paperclip /> },
            { id: "claude", label: "Attach Claude", icon: <Sparkles /> },
            { id: "apps", label: "Connect apps", description: "1 connected", icon: <Blocks /> },
            { id: "goal", label: "Goal", description: "Set a goal to keep working toward", icon: <Target /> },
            { id: "plan", label: "Plan mode", description: "Turn on plan mode", icon: <ListTodo /> },
            { id: "skill", label: "Record a skill", icon: <CircleDot /> },
            { id: "draw", label: "Draw", icon: <PenLine /> },
            { id: "folder", label: "Work in a folder", description: "Choose a folder for this chat", icon: <FolderClosed /> },
            { id: "plugins", label: "Browse plugins", icon: <Puzzle />, group: "Plugins" },
          ]}
          onAddSelect={fn()}
          placeholder="Ask for anything..."
          approvalLabel="Request approval"
          modes={[{ value: "auto", label: "Auto" }]}
          defaultMode="auto"
          onSubmit={fn()}
          onAttach={fn()}
          onVoice={fn()}
          onModeChange={fn()}
          onApprovalChange={fn()}
        />
      </div>
    </div>
  ),
};

/** The queue on its own, waiting for an answer (number keys 1–5 answer). */
export const Interactive: Story = {};

/** Options with visual previews, laid out as tiles. */
export const Tiles: Story = {
  args: { decisions: [emptyStateDecision, retryDecision], status: "Kafka – on it." },
};

/** Last decision in the queue: no pager. */
export const Single: Story = { args: { decisions: [retryDecision], status: "One task waits on you." } };

/** The bare card piece, reused by inboxes and loops. */
export const CardOnly: Story = {
  render: (args) => (
    <DecisionCardView
      decision={queueDecision}
      index={0}
      total={3}
      badgeLabel={args.badgeLabel}
      onAnswer={fn()}
      onPrev={fn()}
      onNext={fn()}
      onLater={fn()}
    />
  ),
};

export const Disabled: Story = { args: { disabled: true } };

/** The app owns the queue and the pager: answered decisions are removed by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [queue, setQueue] = useState<DecisionData[]>([queueDecision, emptyStateDecision, retryDecision]);
    const [index, setIndex] = useState(0);
    return (
      <DecisionCard
        {...args}
        status={`${queue.length} left`}
        decisions={queue}
        onDecisionsChange={setQueue}
        index={index}
        onIndexChange={setIndex}
      />
    );
  },
};

/** Every UI text replaced. */
export const Translated: Story = {
  args: {
    status: "Três tarefas aguardam por si.",
    ackLabel: (a) => (a.kind === "option" ? `${a.option.label} – a tratar.` : "A tratar."),
    badgeLabel: "Precisa de si",
    recommendedLabel: "Recomendado",
    otherLabel: "Outra coisa...",
    laterLabel: "Mais tarde",
    formatPosition: (p, t) => `${p} de ${t}`,
    labels: { previousDecision: "Decisão anterior", nextDecision: "Decisão seguinte" },
  },
};
