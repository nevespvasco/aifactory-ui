import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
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
    recipients: [
      { name: "Jonas Weber", email: "jonas@northwind.io" },
      { name: "Lena Hart", email: "lena@northwind.io" },
      { name: "Finance team", email: "billing@northwind.io" },
    ],
    attachment: { name: "Renewal-quote.pdf" },
    body: [
      "Hi Jonas, a heads-up that your Growth plan renews on October 9 for $8,900 a year. If you'd like to add seats or switch to monthly billing, you can review the quote here: ",
      { text: "Review quote", href: "#" },
    ],
    styles: [
      { value: "friendly", label: "Friendly" },
      {
        value: "short",
        label: "Short",
        body: ["Hi Jonas, your Growth plan renews on October 9 ($8,900/year). Quote for changes: ", { text: "Review quote", href: "#" }],
      },
      {
        value: "formal",
        label: "Formal",
        body: [
          "Dear Jonas Weber, this is a reminder that your Growth subscription is scheduled to renew on October 9 for $8,900 per year. Quote for changes: ",
          { text: "Review quote", href: "#" },
        ],
      },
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
    onRecipientChange: fn(),
    onStateChange: fn(),
    onUndo: fn(),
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

/** The app owns the selected tone. */
export const Controlled: Story = {
  args: { defaultValue: undefined },
  render: (args) => {
    const [tone, setTone] = useState("formal");
    return <EmailDraft {...args} value={tone} onValueChange={setTone} />;
  },
};

export const Translated: Story = {
  args: {
    badge: { label: "Renova em 5 dias", tone: "warning" },
    amount: "8 900 €",
    attachment: { name: "Orcamento-renovacao.pdf" },
    body: [
      "Olá Jonas, a sua subscrição Growth renova a 9 de outubro por 8 900 € por ano. Se quiser acrescentar lugares ou passar a faturação mensal, veja o orçamento aqui: ",
      { text: "Ver orçamento", href: "#" },
    ],
    styles: [
      { value: "friendly", label: "Simpático" },
      { value: "short", label: "Curto" },
      { value: "formal", label: "Formal" },
    ],
    hint: "⌘ Enter para enviar",
    agent: "Agente de renovações",
    status: { label: "Pronto para revisão", tone: "success" },
    labels: {
      to: "Para",
      tone: "Tom",
      edit: "Editar rascunho",
      removeAttachment: "Remover anexo",
      discard: "Descartar",
      send: "Enviar email",
    },
  },
};
