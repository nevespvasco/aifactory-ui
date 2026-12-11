import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SquareMenu } from "lucide-react";
import { AgentLedger, type AgentLedgerEntry } from "./AgentLedger";
import { GitHubGlyph, HubSpotGlyph, NotionGlyph, StripeGlyph } from "@/components/agent-lanes/story-icons";

const VercelGlyph = () => (
  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden>
    <path d="M8 2.5 14.5 13.500h-13L8 2.500Z" fill="#fff" />
  </svg>
);

const entries: AgentLedgerEntry[] = [
  { id: "pr", icon: <GitHubGlyph size={16} color="#fff" />, action: "Merged PR #482", subject: "Pricing page v2", before: "pricing-v2", after: "main", source: "GitHub", at: -13 },
  { id: "deploy", icon: <VercelGlyph />, action: "Deployed", subject: "affectui.com", before: "#481", after: "#483 in production", source: "Vercel", at: 21 },
  { id: "price", icon: <StripeGlyph size={16} />, action: "Changed price", subject: "Pro plan", before: "$29 / month", after: "$34 / month", source: "Stripe", at: 50 },
  { id: "coupon", icon: <StripeGlyph size={16} />, action: "Created coupon", subject: "LAUNCH20", after: "20% off the first year · ends in 7 days", source: "Stripe", at: 75 },
  { id: "faq", icon: <NotionGlyph size={17} />, action: "Updated page", subject: "Pricing FAQ", before: "3 answers", after: "3 answers rewritten", source: "Notion", at: 103 },
  { id: "deals", icon: <HubSpotGlyph size={16} />, action: "Updated 212 deals", subject: "Renewals in Q4", before: "$29 per seat", after: "$34 per seat", source: "HubSpot", at: 127 },
];

const meta = {
  title: "Agents/Agent Ledger",
  component: AgentLedger,
  tags: ["autodocs"],
  args: {
    title: "Ledger",
    subtitle: "Launch agent",
    icon: <SquareMenu className="size-[15px]" strokeWidth={1.75} />,
    entries,
    autoPlay: true,
    timeScale: 22,
    startAt: 0,
    onEntrySelect: fn(),
    className: "min-h-[424px]",
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof AgentLedger>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-ledger-dark.mp4`): changes land one by one. */
export const Overview: Story = {};

/** Everything already recorded, clock stopped. */
export const Complete: Story = { args: { autoPlay: false, startAt: 132 } };

export const SingleChange: Story = { args: { autoPlay: false, startAt: 0 } };
