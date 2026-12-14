import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SourceMap, type SourceMapDocument, type SourceMapField, type SourceMapInput } from "./SourceMap";

const GmailIcon = () => (
  <svg viewBox="52 42 88 66" aria-hidden>
    <path fill="#4285f4" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6" />
    <path fill="#34a853" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15" />
    <path fill="#fbbc04" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2" />
    <path fill="#ea4335" d="M72 74V48l24 18 24-18v26L96 92" />
    <path fill="#c5221f" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2" />
  </svg>
);

const BooksIcon = () => (
  <svg viewBox="0 0 12 12" aria-hidden>
    <rect width="12" height="12" rx="2.5" fill="#5fcf8f" />
    <rect x="3.5" y="2.75" width="5" height="6.5" rx="0.75" fill="none" stroke="#fff" strokeWidth="1" />
    <path d="M4.75 5h2.5M4.75 7h2.5" stroke="#fff" strokeWidth="0.9" />
  </svg>
);

const PdfIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect width="16" height="16" rx="4" fill="#e5484d" />
    <path d="M5.5 3.5h3.25L11 5.75v6.25a.5.5 0 0 1-.5.5h-5a.5.5 0 0 1-.5-.5V4a.5.5 0 0 1 .5-.5Z" fill="#fff" />
    <path d="M6.75 8h2.5M6.75 10h2.5" stroke="#e5484d" strokeWidth="0.9" strokeLinecap="round" />
  </svg>
);

const IntercomIcon = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect width="16" height="16" rx="4" fill="#1f8ded" />
    <path d="M5 5v4M6.67 4.5v5M8 4.25v5.5M9.33 4.5v5M11 5v4" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" />
    <path d="M4.75 10.75c2 1.33 4.5 1.33 6.5 0" fill="none" stroke="#fff" strokeWidth="0.9" strokeLinecap="round" />
  </svg>
);

const document: SourceMapDocument = {
  subject: "Invoice INV-20418 – November retainer",
  meta: "billing@northwind.example · Nov 30",
  paragraphs: [
    [
      "Hi team,\n\nplease find attached ",
      { text: "invoice INV-20418", field: "invoice_no" },
      " for the November retainer. The total due is ",
      { text: "$4,280.00", field: "amount" },
      ", payable by ",
      { text: "December 15, 2026", field: "due_date" },
      " by bank transfer to the account ",
      { text: "ending in 7731", field: "account_last4" },
      ".\n\nThanks,\nMara Lindqvist – ",
      { text: "Northwind Studio", field: "vendor" },
    ],
  ],
};

const fields: SourceMapField[] = [
  { id: "vendor", name: "vendor", type: "string", value: "Northwind Studio", origin: "input", tone: "blue" },
  { id: "invoice_no", name: "invoice_no", type: "string", value: "INV-20418", origin: "input", tone: "purple" },
  { id: "amount", name: "amount", type: "number", value: "4280.00", origin: "input", tone: "teal" },
  { id: "due_date", name: "due_date", type: "date", value: "2026-12-15", origin: "input", tone: "orange" },
  { id: "account_last4", name: "account_last4", type: "string", value: "7731", origin: "input", tone: "pink" },
  { id: "vendor_id", name: "vendor_id", type: "string", value: "V-1182", origin: "external", originLabel: "Books", originIcon: <BooksIcon /> },
  { id: "po_number", name: "po_number", type: "string", origin: "missing", originLabel: "Not in input" },
];

const documents: SourceMapInput[] = [
  {
    source: { name: "Intercom", description: "Input", icon: <IntercomIcon /> },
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
          " please – I don't need a replacement.\n\nYou can reach me at ",
          { text: "sam.ortega@example.com", field: "email" },
          ".",
        ],
      ],
    },
    fields: [
      { id: "order_id", name: "order_id", type: "string", value: "48213", origin: "input", tone: "blue" },
      { id: "product", name: "product", type: "string", value: "Glass lamp", origin: "input", tone: "purple" },
      { id: "issue", name: "issue", type: "enum", value: "damaged", origin: "input", tone: "teal" },
      { id: "wants_refund", name: "wants_refund", type: "boolean", value: "true", origin: "input", tone: "orange" },
      { id: "email", name: "email", type: "string", value: "sam.ortega@example.com", origin: "input", tone: "pink" },
      { id: "order_total", name: "order_total", type: "number", value: "89.00", origin: "external", originLabel: "Books", originIcon: <BooksIcon /> },
      { id: "photo_attached", name: "photo_attached", type: "boolean", origin: "missing", originLabel: "Not in input" },
    ],
  },
  {
    source: { name: "Acme_MSA_v3.pdf", description: "Input", icon: <PdfIcon /> },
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
          " written notice.\n4.3 Fees rise by no more than ",
          { text: "5% per year", field: "fee_cap_pct" },
          ", on each anniversary of the start date.",
        ],
      ],
    },
    fields: [
      { id: "start_date", name: "start_date", type: "date", value: "2027-01-01", origin: "input", tone: "blue" },
      { id: "term_months", name: "term_months", type: "number", value: "24", origin: "input", tone: "purple" },
      { id: "notice_days", name: "notice_days", type: "number", value: "60", origin: "input", tone: "teal" },
      { id: "fee_cap_pct", name: "fee_cap_pct", type: "number", value: "5", origin: "input", tone: "orange" },
      { id: "account_id", name: "account_id", type: "string", value: "ACME-0042", origin: "external", originLabel: "Books", originIcon: <BooksIcon /> },
      { id: "auto_renews", name: "auto_renews", type: "boolean", origin: "missing", originLabel: "Not in input" },
    ],
  },
];

const meta = {
  title: "AI/Source Map",
  component: SourceMap,
  tags: ["autodocs"],
  args: {
    source: { name: "Gmail", description: "Input", icon: <GmailIcon /> },
    document,
    extractor: { title: "Field extractor", description: "Typed output" },
    fields,
    documents,
    autoPlay: true,
    startDelayMs: 700,
    stepMs: 650,
    onPausedChange: fn(),
    onDocumentIndexChange: fn(),
  },
  argTypes: {
    revealed: { control: { type: "range", min: 0, max: fields.length, step: 1 } },
    source: { control: false },
    document: { control: false },
    fields: { control: false },
    documents: { control: false },
    doneLabel: { control: false },
  },
} satisfies Meta<typeof SourceMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/source-map-dark.mp4`). */
export const Overview: Story = {};

/** Mid-extraction: three fields linked back to the email. */
export const Reading: Story = { args: { autoPlay: false, revealed: 3 } };

/** Every field resolved, one from another source and one missing. */
export const Complete: Story = { args: { autoPlay: false, revealed: fields.length } };

/** Before anything has been extracted. */
export const Idle: Story = { args: { autoPlay: false, revealed: 0 } };

/** Rows become buttons when `onFieldClick` is set. */
export const ClickableFields: Story = { args: { autoPlay: false, onFieldClick: fn() } };
