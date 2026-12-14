import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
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
    recipients: [
      { name: "Mia" },
      { name: "Jonas" },
      { name: "Sara" },
      { name: "Alex" },
    ],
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
    status: {
      control: "inline-radio",
      options: [undefined, "pending", "approving", "approved", "denied"],
    },
    icon: { control: false },
  },
} satisfies Meta<typeof ApprovalCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Mirrors the reference recording (`videos/components/approval-card-dark.mp4`):
 * the demo presses Approve after about 2.5 s (or click it, or press Ctrl+Enter) to show the loading state and the collapsed receipt.
 */
export const Overview: Story = {
  args: {
    onApprove: fn(() => wait(700)),
  },
  render: function Render(args) {
    const [status, setStatus] = useState<ApprovalStatus>("pending");
    const resolved = status === "approved" || status === "denied";
    const root = useRef<HTMLDivElement>(null);
    useEffect(() => {
      const approve = () =>
        Array.from(root.current?.querySelectorAll("button") ?? []).find((b) =>
          b.textContent?.startsWith("Approve"),
        );
      const timers: ReturnType<typeof setTimeout>[] = [];
      const play = () => {
        timers.push(
          setTimeout(() => {
            const b = approve();
            if (b) b.style.backgroundColor = "#fff";
          }, 2800),
          setTimeout(() => {
            const b = approve();
            if (b) b.style.backgroundColor = "";
          }, 2960),
          setTimeout(() => approve()?.click(), 2972),
          setTimeout(() => {
            setStatus("pending");
            play();
          }, 4800),
        );
      };
      play();
      return () => timers.forEach(clearTimeout);
    }, []);
    return (
      <div ref={root} className="-mt-1 flex h-[298px] w-[420px] max-w-full flex-col gap-[14.5px]">
        <div className="flex items-start gap-2.5">
          <span className="mt-[3px] flex size-[26px] shrink-0 items-center justify-center rounded-[50%] bg-[#ededed] text-[#161618]">
            <Sparkle className="size-[13px] fill-current" strokeWidth={0} />
          </span>
          <p className="rounded-[6px_18px_18px_18px] bg-[#262628] px-[13px] py-[9px] text-[14px] leading-[18px] text-[#ededed]">
            I drafted the October newsletter. Ready to send?
          </p>
        </div>
        <ApprovalCard
          {...args}
          status={status}
          onStatusChange={(next) => {
            setStatus(next);
            args.onStatusChange?.(next);
          }}
        />
        {resolved ? (
          <button
            type="button"
            onClick={() => setStatus("pending")}
            className="-mt-0.5 h-7 self-center rounded-md px-2 text-[12.5px] text-[#7c7c7c] transition-colors hover:text-[#ededed]"
          >
            Replay
          </button>
        ) : null}
      </div>
    );
  },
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
      ctrlKey: "Ctrl ",
      enterKey: "↵",
      approving: "A aprovar",
      approved: "Aprovado",
      denied: "Recusado",
      justNow: "agora mesmo",
    },
  },
};
