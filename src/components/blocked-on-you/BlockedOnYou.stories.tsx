import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { BlockedOnYou, type BlockedAgent } from "./BlockedOnYou";

const agents: BlockedAgent[] = [
  {
    id: "research",
    name: "Research agent",
    glyph: "111010101",
    color: "rgb(0 96 226 / 0.78)",
    spans: [
      { id: "r1", kind: "work", label: "Market scan", start: 540, end: 578 },
      {
        id: "r2",
        kind: "wait",
        label: "Pick sources",
        start: 578,
        end: 601,
        question: "Which three of the eight sources should the brief rely on?",
      },
      { id: "r3", kind: "work", label: "Draft brief", start: 601, end: 658 },
      {
        id: "r4",
        kind: "wait",
        label: "Review brief",
        start: 658,
        question: "The brief is ready – read it and approve, or tell me what to change.",
      },
    ],
  },
  {
    id: "code",
    name: "Code agent",
    glyph: "101111010",
    color: "#8b5cf6",
    spans: [
      { id: "c1", kind: "work", label: "Fix checkout bug", start: 544, end: 610 },
      {
        id: "c2",
        kind: "wait",
        label: "Merge PR #482",
        start: 610,
        end: 619,
        question: "Merge PR #482 – the checkout fix, all checks green?",
      },
      { id: "c3", kind: "work", label: "Refactor billing", start: 619 },
    ],
  },
  {
    id: "deploy",
    name: "Deploy agent",
    glyph: "111101010",
    color: "#14a39a",
    spans: [
      { id: "d1", kind: "work", label: "Build v2.4", start: 558, end: 585 },
      {
        id: "d2",
        kind: "wait",
        label: "Approve prod deploy",
        start: 585,
        end: 652,
        question: "Deploy v2.4 to production?",
      },
      { id: "d3", kind: "work", label: "Deploy v2.4", start: 652, end: 667 },
      // placeholder: question not shown in recording
      {
        id: "d4",
        kind: "wait",
        label: "Confirm rollback plan",
        start: 671.5,
        question: "Deploy v2.4 is live. Keep the rollback plan as drafted?",
      },
    ],
  },
  {
    id: "support",
    name: "Support agent",
    glyph: "111111000",
    color: "#f08c2e",
    spans: [
      { id: "s1", kind: "work", label: "Triage inbox", start: 540, end: 564 },
      { id: "s2", kind: "work", label: "Answer 14 tickets", start: 568, end: 630 },
      {
        id: "s3",
        kind: "wait",
        label: "Refund $240",
        start: 630,
        end: 644,
        question: "Refund $240 to Northwind for the double charge in November?",
      },
      { id: "s4", kind: "work", label: "Inbox sweep", start: 644 },
    ],
  },
];

const meta = {
  title: "Agents/Blocked On You",
  component: BlockedOnYou,
  tags: ["autodocs"],
  args: {
    agents,
    defaultNow: 665.25,
    autoPlay: true,
    speed: 2.5,
    onNowChange: fn(),
    onOpenIdChange: fn(),
    onApprove: fn(),
    onLater: fn(),
  },
  argTypes: {
    autoPlay: { control: "boolean" },
    speed: { control: { type: "number", min: 0.5, step: 0.5 } },
    agents: { control: false },
  },
} satisfies Meta<typeof BlockedOnYou>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The reference composition: four agents since 9:00, one still waiting on you while the clock runs. */
export const Overview: Story = {};

/** A frozen moment with the open wait's details: Approve or Later. */
export const OpenWait: Story = { args: { autoPlay: false, defaultNow: 671.25, defaultOpenId: "r4" } };

/** A resolved wait: when it was asked, how long it waited and when it was answered. */
export const ResolvedWait: Story = { args: { autoPlay: false, defaultNow: 671.25, defaultOpenId: "r2" } };
