import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Mail, Sparkle, Trash2 } from "lucide-react";
import { ApprovalCard, type ApprovalStatus } from "./ApprovalCard";

const meta = {
  title: "AI/Approval Card",
  component: ApprovalCard,
  tags: ["autodocs"],
  args: {
    title: "Send campaign email",
    description: "October product update · Newsletter",
    icon: <Mail />,
    risk: "medium",
    recipients: [{ name: "Mia" }, { name: "Jonas" }, { name: "Sara" }, { name: "Alex" }],
    moreRecipients: 38,
    details: [
      { label: "Subject", value: "What's new in October" },
      { label: "Send", value: "Today, 9:00 AM" },
    ],
    onApprove: fn(),
    onDeny: fn(),
    onStatusChange: fn(),
    onAlwaysAllowChange: fn(),
  },
  argTypes: {
    risk: { control: "inline-radio", options: ["low", "medium", "high"] },
    status: { control: "inline-radio", options: [undefined, "pending", "approving", "approved", "denied"] },
    icon: { control: false },
  },
} satisfies Meta<typeof ApprovalCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Mirrors the reference recording (`videos/components/approval-card-dark.mp4`):
 * click Approve (or press Ctrl+Enter) to see the loading state and the collapsed receipt.
 */
export const Overview: Story = {
  args: {
    onApprove: fn(() => wait(700)),
  },
  render: (args) => (
    <div className="flex h-[322px] w-[419px] max-w-full flex-col gap-[15px]">
      <div className="flex items-center gap-[10px]">
        <span className="flex size-[26px] shrink-0 items-center justify-center rounded-full bg-[#eeeeee] text-[#1f1f21]">
          <Sparkle className="size-[10px] fill-current" strokeWidth={0} />
        </span>
        <p className="rounded-full bg-[#252527] px-[13px] py-2 text-[14px] leading-5 text-fg">
          I drafted the October newsletter. Ready to send?
        </p>
      </div>
      <ApprovalCard {...args} />
    </div>
  ),
};

export const Approving: Story = { args: { status: "approving" } };
export const Approved: Story = { args: { status: "approved" } };
export const Denied: Story = { args: { status: "denied" } };
export const HighRisk: Story = {
  args: {
    title: "Delete 214 stale branches",
    description: "acme/web · Cannot be undone",
    icon: <Trash2 />,
    risk: "high",
    recipients: [],
    moreRecipients: 0,
    details: [
      { label: "Older", value: "90 days" },
      { label: "Keeps", value: "main, release/*" },
    ],
    alwaysAllowLabel: null,
  },
};
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the status and the checkbox, and learns about every change. */
export const Controlled: Story = {
  render: (args) => {
    const [status, setStatus] = useState<ApprovalStatus>("pending");
    const [alwaysAllow, setAlwaysAllow] = useState(false);
    return (
      <ApprovalCard
        {...args}
        status={status}
        onStatusChange={setStatus}
        alwaysAllow={alwaysAllow}
        onAlwaysAllowChange={setAlwaysAllow}
        onApprove={undefined}
      />
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    title: "Enviar email de campanha",
    description: "Novidades de outubro · Newsletter",
    details: [
      { label: "Assunto", value: "Novidades de outubro" },
      { label: "Envio", value: "Hoje, 9:00" },
    ],
    labels: {
      risk: { low: "Baixo", medium: "Médio", high: "Alto" },
      riskSuffix: "risco",
      moreRecipients: (n) => `+${n} mais`,
      alwaysAllow: "Permitir sempre esta ação",
      deny: "Recusar",
      approve: "Aprovar",
      escKey: "Esc",
      ctrlKey: "Ctrl",
      approving: "A aprovar",
      approved: "Aprovado",
      denied: "Recusado",
      justNow: "agora mesmo",
    },
  },
};
