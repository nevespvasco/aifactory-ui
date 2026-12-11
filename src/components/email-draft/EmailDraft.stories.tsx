import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { EmailDraft } from "./EmailDraft";

const meta = {
  title: "AI/Email Draft",
  component: EmailDraft,
  tags: ["autodocs"],
  args: {
    title: "SUB-1182",
    badge: { label: "Renews in 5 days", tone: "warning" },
    subtitle: "Northwind Logistics",
    amount: "$8,900",
    recipient: { name: "Jonas Weber", email: "jonas@northwind.io" },
    attachment: { name: "Renewal-quote.pdf" },
    body: [
      "Hi Jonas, a heads-up that your Growth plan renews on October 9 for $8,900 a year. If you'd like to add seats or switch to monthly billing, you can review the quote here: ",
      { text: "Review quote", href: "#" },
    ],
    styles: [
      { value: "friendly", label: "Friendly" },
      { value: "short", label: "Short" },
      { value: "formal", label: "Formal" },
    ],
    defaultValue: "friendly",
    hint: "⌘ Enter to send",
    agent: "Renewal agent",
    status: { label: "Ready for review", tone: "success" },
    onValueChange: fn(),
    onDiscard: fn(),
    onSend: fn(),
    onEdit: fn(),
    onRemoveAttachment: fn(),
    onRecipientClick: fn(),
  },
  argTypes: {
    badge: { control: "object" },
    status: { control: "object" },
    body: { control: "object" },
  },
} satisfies Meta<typeof EmailDraft>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/email-draft-dark.mp4`). */
export const Overview: Story = {};

export const NoAttachment: Story = { args: { attachment: undefined } };
export const Short: Story = { args: { defaultValue: "short" } };
