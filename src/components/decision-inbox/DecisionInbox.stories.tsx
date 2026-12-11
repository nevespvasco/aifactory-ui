import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { DecisionInbox, type DecisionInboxItem } from "./DecisionInbox";

const decisions: DecisionInboxItem[] = [
  {
    id: "onboarding",
    question: "Roll out the new onboarding to everyone?",
    detail: "Test won with +8% activation · 2 weeks of data",
    options: [
      { id: "roll-out", label: "Roll out", recommended: true },
      { id: "keep-testing", label: "Keep testing" },
    ],
  },
  {
    id: "figma",
    question: "Renew Figma for the design team?",
    detail: "12 seats · $1,800 per year · renews in 5 days",
    options: [
      { id: "renew", label: "Renew", recommended: true },
      { id: "change-seats", label: "Change seats" },
    ],
  },
];

const meta = {
  title: "Agents/Decision Inbox",
  component: DecisionInbox,
  tags: ["autodocs"],
  args: { decisions, onDecide: fn(), emptyLabel: "All caught up" },
  argTypes: {
    decisions: { control: "object" },
    formatHeading: { control: false },
    persistent: { control: "boolean" },
    disabled: { control: "boolean" },
  },
} satisfies Meta<typeof DecisionInbox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/decision-inbox-dark.mp4`). */
export const Overview: Story = {};

export const SingleDecision: Story = { args: { decisions: [decisions[1]] } };

export const Empty: Story = { args: { decisions: [] } };

export const Disabled: Story = { args: { disabled: true } };

/** The app owns the list: answering reports the remaining decisions and the app stores them. */
export const Controlled: Story = {
  render: (args) => {
    const [list, setList] = useState(decisions);
    return <DecisionInbox {...args} decisions={list} onDecisionsChange={setList} />;
  },
};

/** Heading and empty state replaced (the inbox has no other fixed text). */
export const Translated: Story = {
  args: {
    formatHeading: (n) => (n === 1 ? "1 precisa da sua decisão" : `${n} precisam da sua decisão`),
    emptyLabel: "Tudo em dia",
  },
};
