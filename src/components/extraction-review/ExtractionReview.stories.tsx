import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Box, Code, FileText, ReceiptText, User } from "lucide-react";
import { ExtractionReview, ExtractorMark, type ExtractionField } from "./ExtractionReview";

const IntercomMark = () => (
  <svg viewBox="0 0 16 16" className="rounded-[3px]" aria-hidden>
    <rect width="16" height="16" rx="3.5" fill="#2f8cf5" />
    <path d="M4.5 5v4.5M6.8 4.2v6M9.2 4.2v6M11.5 5v4.5M4.5 11.2c2 1.4 5 1.4 7 0" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" fill="none" />
  </svg>
);
const GmailMark = () => (
  <svg viewBox="0 0 16 16" fill="none" strokeWidth="2.2" strokeLinejoin="round" aria-hidden>
    <path d="M3.1 12.5V5.2" stroke="#4285f4" />
    <path d="M12.9 12.5V5.2" stroke="#34a853" />
    <path d="M3.1 5.2 8 9l4.9-3.8" stroke="#ea4335" />
  </svg>
);
type Glyph = typeof FileText;
const Tile = ({ bg, icon: Icon }: { bg: string; icon: Glyph }) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <rect width="24" height="24" rx="6" fill={bg} />
    <Icon x={5} y={5} width={14} height={14} color="#fff" strokeWidth={2.5} />
  </svg>
);
const Pdf = () => <Tile bg="#e5484d" icon={FileText} />;
const Orders = () => <Tile bg="#f0883e" icon={Box} />;
const Crm = () => <Tile bg="#9b6ade" icon={User} />;
const Vendor = () => <Tile bg="#3fae6a" icon={ReceiptText} />;

const intercom = { icon: <IntercomMark />, name: "Intercom", subject: "My order arrived broken" };
const gmail = { icon: <GmailMark />, name: "Gmail", subject: "Invoice INV-20418 – November retainer" };
const msa = { icon: <Pdf />, name: "Acme_MSA_v3.pdf", subject: "Master services agreement – §4 Term and fees" };

const fromInput = (quote: string, source: { icon: React.ReactNode; name: string; subject: string } = intercom) => [
  { icon: source.icon, lead: source.name, text: source.subject, dotted: true },
  { text: quote, quote: true },
];
const lookedUp = (call: string, system: React.ReactNode, lead: string, text: string) => [
  { icon: <ExtractorMark done className="scale-90" />, lead: "Field extractor", text: "looked it up" },
  { icon: <Code />, text: call, mono: true },
  { icon: system, lead, text },
];

const fields: ExtractionField[] = [
  { id: "order_id", name: "order_id", type: "string", value: "48213", origin: "input", tone: "blue", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("#48213") },
  { id: "product", name: "product", type: "string", value: "Glass lamp", origin: "input", tone: "purple", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("glass lamp") },
  { id: "issue", name: "issue", type: "enum", value: "damaged", origin: "input", tone: "teal", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("cracked") },
  { id: "wants_refund", name: "wants_refund", type: "boolean", value: "true", origin: "input", tone: "orange", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("I'd like my money back") },
  { id: "email", name: "email", type: "string", value: "sam.ortega@example.com", origin: "input", tone: "pink", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("sam.ortega@example.com") },
  { id: "order_total", name: "order_total", type: "number", value: "189.00", origin: "lookup", tone: "green", sourceLabel: "Orders", sourceIcon: <Orders />, provenance: lookedUp('orders.search("sam.ortega@…")', <Orders />, "Orders", "returned Order #48123 · $189.00") },
  { id: "customer_tier", name: "customer_tier", type: "enum", value: "gold", origin: "lookup", tone: "blue", sourceLabel: "CRM", sourceIcon: <Crm />, provenance: lookedUp('contacts.find("sam.ortega@…")', <Crm />, "CRM", "returned Sam Ortega · Gold since 2021") },
];

const invoiceFields: ExtractionField[] = [
  { id: "vendor", name: "vendor", type: "string", value: "Northwind Studio", origin: "input", tone: "blue", sourceLabel: "Input", sourceIcon: <GmailMark />, provenance: fromInput("Northwind Studio", gmail) },
  { id: "invoice_no", name: "invoice_no", type: "string", value: "INV-20418", origin: "input", tone: "purple", sourceLabel: "Input", sourceIcon: <GmailMark />, provenance: fromInput("invoice INV-20418", gmail) },
  { id: "amount", name: "amount", type: "number", value: "4280.00", origin: "input", tone: "teal", sourceLabel: "Input", sourceIcon: <GmailMark />, provenance: fromInput("$4,280.00", gmail) },
  { id: "due_date", name: "due_date", type: "date", value: "2026-12-15", origin: "input", tone: "orange", sourceLabel: "Input", sourceIcon: <GmailMark />, provenance: fromInput("December 15, 2026", gmail) },
  { id: "vendor_id", name: "vendor_id", type: "string", value: "V-1182", origin: "lookup", tone: "green", sourceLabel: "Vendors", sourceIcon: <Vendor />, provenance: lookedUp('vendors.find("Northwind Studio")', <Vendor />, "Vendors", "returned V-1182 · Northwind Studio") },
  { id: "po_number", name: "po_number", type: "string", value: "PO-7731", origin: "lookup", tone: "blue", sourceLabel: "Books", sourceIcon: <Orders />, provenance: lookedUp('books.purchaseOrders("V-1182")', <Orders />, "Books", "returned PO-7731 · open") },
];

const msaFields: ExtractionField[] = [
  { id: "start_date", name: "start_date", type: "date", value: "2027-01-01", origin: "input", tone: "blue", sourceLabel: "Input", sourceIcon: <Pdf />, provenance: fromInput("January 1, 2027", msa) },
  { id: "term_months", name: "term_months", type: "number", value: "24", origin: "input", tone: "purple", sourceLabel: "Input", sourceIcon: <Pdf />, provenance: fromInput("24 months", msa) },
  { id: "notice_days", name: "notice_days", type: "number", value: "60", origin: "input", tone: "teal", sourceLabel: "Input", sourceIcon: <Pdf />, provenance: fromInput("60 days'", msa) },
  { id: "account_id", name: "account_id", type: "string", value: "ACME-0042", origin: "lookup", tone: "green", sourceLabel: "CRM", sourceIcon: <Crm />, provenance: lookedUp('accounts.find("Acme")', <Crm />, "CRM", "returned ACME-0042 · Acme Corp") },
  { id: "account_owner", name: "account_owner", type: "string", value: "Dana Whitfield", origin: "lookup", tone: "blue", sourceLabel: "CRM", sourceIcon: <Crm />, provenance: lookedUp('accounts.owner("ACME-0042")', <Crm />, "CRM", "returned Dana Whitfield") },
  { id: "auto_renews", name: "auto_renews", type: "boolean", value: "false", origin: "lookup", tone: "orange", sourceLabel: "CRM", sourceIcon: <Crm />, provenance: lookedUp('contracts.renewal("ACME-0042")', <Crm />, "CRM", "returned manual renewal") },
];

const meta = {
  title: "AI/Extraction Review",
  component: ExtractionReview,
  tags: ["autodocs"],
  args: {
    examples: [
      { id: "lamp", label: "Broken lamp", icon: <IntercomMark /> },
      {
        id: "invoice",
        label: "Invoice INV-20418",
        icon: <GmailMark />,
        source: { name: "Gmail", description: "Input", icon: <GmailMark /> },
        document: {
          subject: "Invoice INV-20418 – November retainer",
          meta: "billing@northwind.example · Nov 30",
          paragraphs: [
            ["Hi team,"],
            [
              "please find attached ",
              { text: "invoice INV-20418", field: "invoice_no" },
              " for the November retainer. The total due is ",
              { text: "$4,280.00", field: "amount" },
              ", payable by ",
              { text: "December 15, 2026", field: "due_date" },
              " by bank transfer to the account ending in 7731.",
            ],
            ["Thanks,\nMara Lindqvist – ", { text: "Northwind Studio", field: "vendor" }],
          ],
        },
        fields: invoiceFields,
      },
      {
        id: "msa",
        label: "Acme MSA v3",
        icon: <Pdf />,
        source: { name: "Acme_MSA_v3.pdf", description: "Input", icon: <Pdf /> },
        document: {
          subject: "Master services agreement – §4 Term and fees",
          meta: "Page 2 of 14",
          paragraphs: [
            [
              "4.1 This Agreement starts on ",
              { text: "January 1, 2027", field: "start_date" },
              " and runs for an initial term of ",
              { text: "24 months", field: "term_months" },
              ".\n4.2 Either party may end it with ",
              { text: "60 days'", field: "notice_days" },
              " written notice.\n4.3 Fees rise by no more than 5% per year, on each anniversary of the start date.",
            ],
          ],
        },
        fields: msaFields,
      },
    ],
    source: { name: "Intercom", description: "Input", icon: <IntercomMark /> },
    document: {
      subject: "My order arrived broken",
      meta: "Sam Ortega · Order help · 2 min ago",
      paragraphs: [
        [
          "Hey, my order ",
          { text: "#48213", field: "order_id" },
          " arrived today and the ",
          { text: "glass lamp", field: "product" },
          " is ",
          { text: "cracked", field: "issue" },
          " right down the middle. ",
          { text: "I'd like my money back", field: "wants_refund" },
          " please – I don't need a replacement.",
        ],
        ["You can reach me at ", { text: "sam.ortega@example.com", field: "email" }, "."],
      ],
    },
    extractor: { title: "Field extractor", description: "Typed output" },
    fields,
    failureCases: [
      { id: "vendor", icon: <Vendor />, field: "vendor_id", from: "V-1128", to: "V-1182", avoided: 6 },
      { id: "plan", icon: <Crm />, field: "plan", from: "Starter", to: "Growth", avoided: 3 },
    ],
    failureTitle: "Failure cases",
    failureDescription: "Field extractor reads these before every lookup",
    autoPlay: true,
    startDelayMs: 700,
    stepMs: 650,
    onExampleChange: fn(),
    onActiveFieldChange: fn(),
    onSaveFailure: fn(),
    onFieldSelect: fn(),
    onConfirm: fn(),
    onReject: fn(),
  },
  argTypes: {
    revealed: { control: { type: "range", min: 0, max: 7, step: 1 } },
    startDelayMs: { control: { type: "number", step: 50 } },
    stepMs: { control: { type: "number", step: 50 } },
  },
  // The reference keeps the tabs at a fixed height while the cards below change size between examples.
  decorators: [
    (Story) => (
      <div className="flex h-[347px] w-full flex-col items-center">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ExtractionReview>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: fields resolve one by one and the detail card follows. */
export const Overview: Story = {};

/** Every field resolved; the last lookup is under review. */
export const Done: Story = { args: { autoPlay: false } };

/** Mid-run: three fields resolved from the input. */
export const Reading: Story = { args: { autoPlay: false, revealed: 3 } };

/** The app owns the selected example tab and the field under review. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [example, setExample] = useState("lamp");
    const [field, setField] = useState<string | null>("product");
    return (
      <ExtractionReview
        {...args}
        activeExample={example}
        onExampleChange={setExample}
        activeField={field}
        onActiveFieldChange={setField}
      />
    );
  },
};

export const Translated: Story = {
  args: {
    autoPlay: false,
    revealed: 5,
    labels: {
      examples: "Exemplos",
      fieldDetail: "Detalhe do campo",
      changedFrom: "mudou de",
      changedTo: "para",
      failureTitle: "Casos de falha",
      avoided: (n) => `Evitado ${n}×`,
      reading: "A ler…",
      done: (found, total) => `${found}/${total} da entrada`,
      inputBadge: "Da entrada",
      lookupBadge: "Consultado",
      provenance: "De onde veio",
      pickField: "Escolha um campo para ver de onde veio",
      confirm: "Está certo",
      reject: "Marcar como errado",
    },
  },
};
