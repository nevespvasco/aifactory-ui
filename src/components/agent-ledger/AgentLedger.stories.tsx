import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { SquareMenu } from "lucide-react";
import { AgentLedger, type AgentLedgerEntry } from "./AgentLedger";
import { GitHubGlyph, HubSpotGlyph, NotionGlyph, StripeGlyph } from "@/components/agent-lanes/story-icons";

const VercelGlyph = () => (
  <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden>
    <path d="M8 2.5 14.5 13.500h-13L8 2.500Z" fill="#fff" />
  </svg>
);

const entries: AgentLedgerEntry[] = [
  { id: "pr", icon: <GitHubGlyph size={14} color="#fff" />, action: "Merged PR #482", subject: "Pricing page v2", before: "pricing-v2", after: "main", source: "GitHub", at: -6 },
  { id: "deploy", icon: <VercelGlyph />, action: "Deployed", subject: "acme.dev", before: "#481", after: "#483 in production", source: "Vercel", at: 27, dependsOn: ["pr"] },
  { id: "price", icon: <StripeGlyph size={14} />, action: "Changed price", subject: "Pro plan", before: "$29 / month", after: "$34 / month", source: "Stripe", at: 56 },
  { id: "coupon", icon: <StripeGlyph size={14} />, action: "Created coupon", subject: "LAUNCH20", after: "20% off the first year · ends in 7 days", source: "Stripe", at: 81 },
  { id: "faq", icon: <NotionGlyph size={14} />, action: "Updated page", subject: "Pricing FAQ", before: "3 answers", after: "3 answers rewritten", source: "Notion", at: 109 },
  { id: "deals", icon: <HubSpotGlyph size={14} />, action: "Updated 212 deals", subject: "Renewals in Q4", before: "$29 per seat", after: "$34 per seat", source: "HubSpot", at: 133 },
];

const meta = {
  title: "Agents/Agent Ledger",
  component: AgentLedger,
  tags: ["autodocs"],
  args: {
    title: "Ledger",
    subtitle: "Launch agent",
    icon: <SquareMenu className="size-4" strokeWidth={1.75} />,
    entries,
    autoPlay: true,
    timeScale: 22,
    startAt: -6,
    onEntryUndo: fn(),
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof AgentLedger>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-ledger-dark.mp4`): changes land one by one. */
export const Overview: Story = {};

/** Everything already recorded, clock stopped. */
export const Complete: Story = { args: { autoPlay: false, startAt: 138 } };

export const SingleChange: Story = { args: { autoPlay: false, startAt: 0 } };

/** The app owns the clock: it shows the ledger as of `now` and moves it with a slider. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [now, setNow] = useState(60);
    return (
      <div className="flex flex-col gap-4">
        <input type="range" min={0} max={140} value={now} onChange={(e) => setNow(Number(e.target.value))} aria-label="Clock" />
        <AgentLedger {...args} now={now} onNowChange={setNow} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    startAt: 138,
    title: "Registo",
    subtitle: "Agente de lançamento",
    labels: {
      changedTo: " mudou para ",
      to: "para",
      undo: "Anular",
      age: (s) => (s < 10 ? "agora mesmo" : s < 60 ? `há ${Math.floor(s)}s` : s < 3600 ? `há ${Math.floor(s / 60)}m` : `há ${Math.floor(s / 3600)}h`),
      changes: (n) => (n === 1 ? "alteração" : "alterações"),
    },
  },
};
