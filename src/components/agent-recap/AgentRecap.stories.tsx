import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentRecap, type AgentRecapItem } from "./AgentRecap";
import { GitHubGlyph, LinearGlyph, SlackGlyph } from "@/components/agent-lanes/story-icons";

const Drive = () => (
  <svg width="12" height="12" viewBox="0 0 16 16" aria-hidden>
    <path d="M8 2.500 14 13H2L8 2.500Z" fill="#1fa463" />
    <path d="M8 7 10.300 11H5.700L8 7Z" fill="#19191b" />
  </svg>
);

const items: AgentRecapItem[] = [
  { id: "refund", status: "needs-you", icon: <SlackGlyph size={12} />, title: "Refund $240 to Acme Corp", detail: "Support agent · over the $200 limit", time: "2:14 AM", at: 454, action: "Approve", secondaryAction: "Review" },
  { id: "merge", status: "needs-you", icon: <GitHubGlyph size={12} color="#fff" />, title: "Merge the checkout fix", detail: "All 212 tests green · needs an owner", time: "4:37 AM", at: 597, action: "Merge", secondaryAction: "Review" },
  { id: "crm", status: "failed", icon: <Drive />, title: "Contact sync to the CRM", detail: "Token expired after 1,204 rows", time: "3:02 AM", at: 502, action: "Retry" },
  { id: "tickets", status: "done", icon: <SlackGlyph size={12} />, title: "Answered support tickets", detail: "first reply in 2 min", count: 38, time: "7:05 PM", at: 25 },
  { id: "prs", status: "done", icon: <GitHubGlyph size={12} color="#fff" />, title: "Closed stale pull requests", count: 6, time: "8:10 PM", at: 90 },
  { id: "triage", status: "done", icon: <LinearGlyph size={12} />, title: "Triaged new issues", detail: "4 marked urgent", count: 17, time: "10:30 PM", at: 230 },
];

const meta = {
  title: "Agents/Agent Recap",
  component: AgentRecap,
  tags: ["autodocs"],
  args: {
    title: "While you were away",
    since: "6:40 PM",
    until: "8:10 AM",
    duration: "13h 30m",
    durationMinutes: 810,
    items,
    animate: true,
    onAction: fn(),
    onSecondaryAction: fn(),
    onUndo: fn(),
  },
} satisfies Meta<typeof AgentRecap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-recap-dark.mp4`). */
export const Overview: Story = {};

/** A quiet night: nothing failed, nothing to approve. */
export const AllDone: Story = { args: { animate: false, items: items.filter((i) => i.status === "done") } };
