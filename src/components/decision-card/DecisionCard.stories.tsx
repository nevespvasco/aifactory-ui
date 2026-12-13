import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ChatComposer } from "@/components/chat-composer";
import { DecisionCard, DecisionCardView, type DecisionData } from "./DecisionCard";

/* Tile previews for the "empty state" decision (story-supplied illustrations). */
const bar = "rounded-full bg-[#3a3a3c]";
const IllustrationPreview = () => (
  <span className="flex size-full flex-col items-center justify-center">
    <span className="size-[33px] rounded-lg bg-[#4a4a4c]" />
    <span className={`mt-3 h-[5px] w-[72px] ${bar}`} />
    <span className={`mt-[5px] h-[5px] w-[50px] ${bar}`} />
    <span className="mt-[9px] h-[10px] w-[28px] rounded-[4px] bg-[#8a8a8c]" />
  </span>
);
const ChecklistPreview = () => (
  <span className="flex size-full flex-col justify-center px-4">
    <span className={`h-[7px] w-[61px] ${bar} bg-[#454547]`} />
    <span className="mt-[9px] flex h-[3px] w-full rounded-full bg-[#2e2e30]">
      <span className="h-full w-[30%] rounded-full bg-[#8a8a8c]" />
    </span>
    {[true, false, false].map((on, i) => (
      <span key={i} className="mt-[11px] flex items-center gap-2">
        <span className={`size-[11px] rounded-full ${on ? "bg-[#9a9a9c]" : "bg-[#3a3a3c]"}`} />
        <span className={`h-[5px] ${bar} ${["w-[75px]", "w-[64px]", "w-[52px]"][i]}`} />
      </span>
    ))}
  </span>
);
const SampleDataPreview = () => (
  <span className="flex size-full flex-col items-center justify-end px-4 pb-[11px]">
    <span className="mb-auto mt-4 h-4 w-[72px] rounded-full bg-[#8a8a8c]" />
    <span className="flex h-[64px] w-full items-end justify-between gap-[7px]">
      {[30, 44, 24, 55, 38, 64].map((h, i) => (
        <span key={i} className="flex-1 rounded-[3px] bg-[#333335]" style={{ height: h }} />
      ))}
    </span>
  </span>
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
  args: { animated: true },
  parameters: { stage: false },
  render: (args) => (
    <div className="ui-stage" style={{ minHeight: 620 }}>
      <div className="flex w-[600px] max-w-full flex-col gap-2">
        <DecisionCard {...args} />
        <ChatComposer
          className="[&_textarea]:min-h-[67px] [&_textarea]:pt-3 [&_textarea]:text-[13px] [&_button]:text-[13px] [&_div.pb-3]:px-2"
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
