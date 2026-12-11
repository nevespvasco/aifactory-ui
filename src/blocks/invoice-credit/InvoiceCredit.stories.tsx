import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { InvoiceCredit, type InvoiceCreditTab, type InvoiceDocument } from "./InvoiceCredit";

const Mark = () => (
  <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
    <circle cx="10" cy="10" r="10" fill="#2f7be0" />
    <circle cx="10" cy="10" r="3.4" fill="#0f1a2c" />
  </svg>
);

const invoice: InvoiceDocument = {
  amount: "$11,359.68",
  dueLabel: "Due 31 Oct 2026",
  payLink: { label: "Pay online", href: "#" },
  issuer: { name: "Lumen Labs, Inc.", mark: <Mark /> },
  from: { name: "Lumen Labs, Inc.", address: ["48 Harbour Street", "Bristol", "BS1 4RN", "United Kingdom"] },
  to: { name: "Northwind Logistics GmbH", address: ["Speicherstraße 12", "Hamburg", "20457", "Germany"] },
  terms: [
    { label: "Invoice no", value: <span className="font-mono text-[#4aa3ff]">INV-2041</span> },
    { label: "Invoice date", value: "1 Oct 2026" },
    { label: "Due date", value: "31 Oct 2026" },
    { label: "Billing period", value: "1 Sep – 30 Sep 2026" },
  ],
  rows: [
    { kind: "item", id: "growth", name: "Growth plan", qty: "1", rate: "$1,250.00", tax: "20%", price: "$1,250.00" },
    { kind: "item", id: "seats", name: "Extra seats", qty: "12", rate: "$40.00", tax: "20%", price: "$480.00" },
    {
      kind: "group", id: "metered", title: "Metered usage",
      items: [{ id: "api", name: "API calls (per 1k)", qty: "18,420", rate: "$0.42", tax: "20%", price: "$7,736.40" }],
    },
  ],
  totals: [
    { label: "Subtotal", value: "$9,466.40" },
    { label: "Tax", value: "$1,893.28" },
  ],
};

const meta = {
  title: "Blocks/Invoice Credit",
  component: InvoiceCredit,
  tags: ["autodocs"],
  args: { invoice, emptyCredit: "Credit note placeholder" /* placeholder: unreadable in recording (credit-note tab never shown) */, onDownload: fn(), onCredit: fn(), onTabChange: fn() },
  argTypes: { invoice: { control: false }, creditNote: { control: false } },
} satisfies Meta<typeof InvoiceCredit>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/invoice-credit-dark.mp4`). The recording is cropped after the Tax row; the credit-note tab is never shown, so the empty copy is a generic placeholder. */
export const Overview: Story = {};

/** A credit note. Placeholder data: the credit-note tab is never shown in the recording. */
// placeholder: unreadable in recording (credit-note tab never shown)
export const WithCreditNote: Story = {
  args: {
    creditNote: {
      ...invoice,
      amount: "Amount",
      dueLabel: "Issued date",
      payLink: undefined,
      terms: [{ label: "Credit note no", value: <span className="font-mono text-[#4aa3ff]">Number</span> }, { label: "Against", value: "Invoice" }],
      rows: [{ kind: "item", id: "item", name: "Line item", qty: "1", rate: "Rate", tax: "Tax", price: "Price" }],
      totals: [{ label: "Total", value: "Total", strong: true }],
    },
  },
};

/** The app owns the selected document. */
export const Controlled: Story = {
  render: (args) => {
    const [tab, setTab] = useState<InvoiceCreditTab>("credit");
    return <InvoiceCredit {...args} tab={tab} onTabChange={setTab} creditNote={{ ...invoice, amount: "-$1,250.00", dueLabel: "Issued 3 Nov 2026", payLink: undefined }} />;
  },
};

/** Portuguese text. */
export const Translated: Story = {
  args: {
    tabLabels: { invoice: "Fatura", credit: "Nota de crédito" },
    captions: { from: "De", to: "Para", terms: "Condições", columns: ["Nome", "Qtd.", "Preço", "IVA", "Total"] },
    pdfLabel: "PDF",
    creditLabel: "Creditar fatura",
    emptyCredit: "Sem nota de crédito",
    labels: { document: "Documento" },
  },
};
