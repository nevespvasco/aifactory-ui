import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SourceMap, type SourceMapDocument, type SourceMapField } from "./SourceMap";

const GmailIcon = () => (
  <svg viewBox="52 42 88 66" className="h-[11px] w-[14px]" aria-hidden>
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

const document: SourceMapDocument = {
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
      " by bank transfer to the account ",
      { text: "ending in 7731", field: "account_last4" },
      ".",
    ],
    ["Thanks,\nMara Lindqvist – ", { text: "Northwind Studio", field: "vendor" }],
  ],
};

const fields: SourceMapField[] = [
  { id: "vendor", name: "vendor", type: "string", value: "Northwind Studio", origin: "input", tone: "blue" },
  { id: "invoice_no", name: "invoice_no", type: "string", value: "INV-20418", mono: true, origin: "input", tone: "purple" },
  { id: "amount", name: "amount", type: "number", value: "4280.00", mono: true, origin: "input", tone: "teal" },
  { id: "due_date", name: "due_date", type: "date", value: "2026-12-15", mono: true, origin: "input", tone: "orange" },
  { id: "account_last4", name: "account_last4", type: "string", value: "7731", mono: true, origin: "input", tone: "pink" },
  { id: "vendor_id", name: "vendor_id", type: "string", value: "V-1182", mono: true, origin: "external", originLabel: "Books", originIcon: <BooksIcon /> },
  { id: "po_number", name: "po_number", type: "string", origin: "missing", originLabel: "Not in input" },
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
    autoPlay: true,
    startDelayMs: 900,
    stepMs: 600,
    readingLabel: "Reading...",
    onPausedChange: fn(),
  },
  argTypes: {
    revealed: { control: { type: "range", min: 0, max: fields.length, step: 1 } },
    source: { control: false },
    document: { control: false },
    fields: { control: false },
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
