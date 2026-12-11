import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Box, Code, FileText, Quote, ReceiptText, User } from "lucide-react";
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
const Tile = ({ bg, children }: { bg: string; children: React.ReactNode }) => (
  <span className="flex size-full items-center justify-center rounded-[inherit] p-[15%] text-white [&_svg]:size-full" style={{ background: bg }}>
    {children}
  </span>
);
const Pdf = () => <Tile bg="#e5484d"><FileText strokeWidth={2.5} /></Tile>;
const Orders = () => <Tile bg="#f0883e"><Box strokeWidth={2.5} /></Tile>;
const Crm = () => <Tile bg="#9b6ade"><User strokeWidth={2.5} /></Tile>;
const Vendor = () => <Tile bg="#3fae6a"><ReceiptText strokeWidth={2.5} /></Tile>;

const fromInput = (quote: string, mono = false) => [
  { icon: <IntercomMark />, lead: "Intercom", text: "My order arrived broken", dotted: true },
  { icon: <Quote />, text: quote, mono },
];
const lookedUp = (call: string, system: React.ReactNode, lead: string, text: string) => [
  { icon: <ExtractorMark done className="scale-90" />, lead: "Field extractor", text: "looked it up" },
  { icon: <Code />, text: call, mono: true },
  { icon: system, lead, text },
];

const fields: ExtractionField[] = [
  { id: "order_id", name: "order_id", type: "string", value: "48213", origin: "input", tone: "blue", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("#48213", true) },
  { id: "product", name: "product", type: "string", value: "Glass lamp", origin: "input", tone: "purple", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("glass lamp") },
  { id: "issue", name: "issue", type: "enum", value: "damaged", origin: "input", tone: "teal", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("cracked") },
  { id: "wants_refund", name: "wants_refund", type: "boolean", value: "true", origin: "input", tone: "orange", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("I'd like my money back") },
  { id: "email", name: "email", type: "string", value: "sam.ortega@example.com", origin: "input", tone: "pink", sourceLabel: "Input", sourceIcon: <IntercomMark />, provenance: fromInput("sam.ortega@example.com") },
  { id: "order_total", name: "order_total", type: "number", value: "189.00", origin: "lookup", tone: "green", sourceLabel: "Orders", sourceIcon: <Orders />, provenance: lookedUp('orders.search("sam.ortega@…")', <Orders />, "Orders", "returned Order #48123 · $189.00") },
  { id: "customer_tier", name: "customer_tier", type: "enum", value: "gold", origin: "lookup", tone: "blue", sourceLabel: "CRM", sourceIcon: <Crm />, provenance: lookedUp('contacts.find("sam.ortega@…")', <Crm />, "CRM", "returned Sam Ortega · Gold since 2021") },
];

const meta = {
  title: "AI/Extraction Review",
  component: ExtractionReview,
  tags: ["autodocs"],
  args: {
    examples: [
      { id: "lamp", label: "Broken lamp", icon: <IntercomMark /> },
      { id: "invoice", label: "Invoice INV-20418", icon: <GmailMark /> },
      { id: "msa", label: "Acme MSA v3", icon: <Pdf /> },
    ],
    activeExample: "lamp",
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
      { id: "vendor", icon: <Vendor />, field: "vendor_id", from: "V-1128", to: "V-1182", mono: true, avoided: 6 },
      { id: "plan", icon: <Crm />, field: "plan", from: "Starter", to: "Growth", avoided: 3 },
    ],
    failureTitle: "Failure cases",
    failureDescription: "Field extractor reads these before every lookup",
    autoPlay: true,
    onExampleChange: fn(),
    onFieldSelect: fn(),
    onConfirm: fn(),
    onReject: fn(),
  },
  argTypes: {
    revealed: { control: { type: "range", min: 0, max: 7, step: 1 } },
    startDelayMs: { control: { type: "number", step: 50 } },
    stepMs: { control: { type: "number", step: 50 } },
  },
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
        onFieldSelect={(f) => setField(f.id)}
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
      confirm: "Está certo",
      reject: "Marcar como errado",
    },
  },
};
