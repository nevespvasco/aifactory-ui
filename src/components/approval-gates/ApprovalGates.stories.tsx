import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ApprovalGates, type ApprovalGate, type DecidedGate } from "./ApprovalGates";
import { ClaudeIcon } from "../autonomy-dial/brandIcons";

const gates: ApprovalGate[] = [
  {
    id: "pricing",
    agentName: "Coder",
    agentIcon: <ClaudeIcon />,
    kind: "File change",
    time: "1m ago",
    blocking: true,
    title: "Change prices in pricing.ts",
    description: "Changes what customers pay from Monday",
    preview: {
      type: "diff",
      file: "src/billing/pricing.ts",
      lines: [
        { type: "context", text: "export const plans = {" },
        { type: "remove", text: '  pro: { seat: 8, currency: "usd" },' },
        { type: "add", text: '  pro: { seat: 10, currency: "usd" },' },
        { type: "remove", text: '  team: { seat: 12, currency: "usd" },' },
        { type: "add", text: '  team: { seat: 15, currency: "usd", minSeats: 3 },' },
        { type: "context", text: "};" },
      ],
    },
    steps: ["Migration approved", "Created the Stripe prices in test mode", "Checkout tests passed"],
    touches: ["src/billing/pricing.ts"],
    holds: ["Deploy to production", "Post to #launch"],
    secondaryLabel: "Ask for changes",
  },
  {
    id: "email",
    agentName: "Growth agent",
    agentIcon: "GA",
    kind: "Message",
    time: "just now",
    blocking: true,
    title: "Email 1,284 trial users",
    description: "Sends to customers outside the team",
    preview: {
      type: "message",
      paragraphs: [
        "Subject: New plans, same price for you",
        "Hi {first_name}, we're changing our plans on Monday. As a trial user you keep today's price for a year.",
      ],
    },
    holds: ["Schedule the send"],
    steps: ["Exported 1,284 trial users from HubSpot", "Drafted the announcement"],
    secondaryLabel: "Edit",
  },
];

const decided: DecidedGate[] = [
  {
    id: "migration",
    title: "Run the database migration",
    agentName: "Coder",
    decision: "approved",
    time: "6m ago",
    steps: ["Backed up the production database", "Ran the migration on staging", "Checked the row counts"],
    touches: ["db/migrations/0042_seat_prices.sql"],
  },
];

const incoming = [
  {
    afterMs: 30000,
    gate: {
      id: "changelog",
      agentName: "Writer",
      agentIcon: <ClaudeIcon />,
      kind: "Post",
      time: "just now",
      blocking: true,
      title: "Publish the pricing changelog",
      description: "Goes live on the public changelog",
      preview: { type: "message" as const, label: "Post", paragraphs: ["New plans from Monday", "Pro is now $10 per seat and Team is $15 with a three-seat minimum."] },
      holds: ["Announce on the blog"],
      secondaryLabel: "Edit",
    },
  },
];

const meta = {
  title: "Agents/Approval Gates",
  component: ApprovalGates,
  tags: ["autodocs"],
  args: { subject: "Launch the new pricing page", gates, decided, onApprove: fn(), onReject: fn(), onSecondary: fn() },
} satisfies Meta<typeof ApprovalGates>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/components/approval-gates-dark.mp4`): the first gate is approved by itself
 * after a few seconds and brings up the next one; a third gate arrives after half a minute.
 */
export const Overview: Story = { args: { incoming, autoDecide: { afterMs: 3600, decision: "approved" } } };

/** A gate with its full context open: the context note, the steps taken before it and the files it touches. */
export const FullContext: Story = {
  args: {
    defaultContextOpen: true,
    gates: [{ ...gates[0]!, context: "Requested in the launch plan: Pro goes from $8 to $10 and Team from $12 to $15 per seat, with a three-seat minimum." }, gates[1]!],
  },
};

export const MessageGate: Story = { args: { gates: gates.slice(1), decided: [{ id: "pricing", title: "Change prices in pricing.ts", agentName: "Coder", decision: "approved", time: "just now" }, ...decided] } };
export const AllClear: Story = { args: { gates: [], decided: [{ id: "email", title: "Email 1,284 trial users", agentName: "Growth agent", decision: "rejected", time: "2m ago" }, ...decided] } };

/** Fully controlled: the app owns both lists and the pager, and learns about every change. */
export const Controlled: Story = {
  render: (args) => {
    const [open, setOpen] = useState(args.gates);
    const [done, setDone] = useState(args.decided ?? []);
    const [index, setIndex] = useState(0);
    return (
      <ApprovalGates {...args} gates={open} onGatesChange={setOpen} decided={done} onDecidedChange={setDone} gateIndex={index} onGateIndexChange={setIndex} />
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    title: "Aprovações",
    labels: {
      waitingOnYou: "À espera de si",
      allClear: "Tudo tratado",
      decided: "Decididas",
      run: "Execução",
      runIdle: "A correr – sem aprovações abertas",
      runPaused: (steps, gates) => `Em pausa – ${steps} passos à espera de ${gates} aprovações`,
      blocking: "Bloqueia",
      approved: "Aprovada",
      rejected: "Rejeitada",
      fullContext: "Contexto completo",
      askForChanges: "Pedir alterações",
      reject: "Rejeitar",
      approve: "Aprovar",
      nothingWaiting: "Nada à espera de si",
      holds: (n) => `Retém ${n} passos:`,
      pageOf: (i, n) => `${i} de ${n}`,
      previousGate: "Aprovação anterior",
      nextGate: "Aprovação seguinte",
      pendingGates: "Aprovações pendentes",
      justNow: "agora mesmo",
      beforeThis: "Antes disto",
      touches: "Mexe em",
    },
  },
};
