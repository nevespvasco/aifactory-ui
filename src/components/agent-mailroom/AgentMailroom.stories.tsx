import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentMailroom, type MailroomMessage, type MailroomState, type MailroomTeam } from "./AgentMailroom";
import { GmailIcon, HubSpotIcon, IntercomIcon, LinearIcon, SlackIcon, StripeIcon } from "./story-icons";

const gmail = { label: "Gmail", icon: <GmailIcon /> };
const intercom = { label: "Intercom", icon: <IntercomIcon /> };
const slack = { label: "Slack", icon: <SlackIcon /> };
const linear = { label: "Linear", icon: <LinearIcon /> };
const stripe = { label: "Stripe", icon: <StripeIcon /> };
const hubspot = { label: "HubSpot", icon: <HubSpotIcon /> };

const teams: MailroomTeam[] = [
  {
    id: "billing",
    label: "Billing",
    categories: [
      { id: "refunds", label: "Refunds", glyph: "111010111", color: "#e5488e" },
      { id: "invoices", label: "Invoices", glyph: "000101111", color: "#e5488e" },
    ],
  },
  {
    id: "support",
    label: "Support",
    categories: [
      { id: "access", label: "Account access", glyph: "111000101", color: "#2f7ff0" },
      { id: "bugs", label: "Bug triage", glyph: "111111111", color: "#2f7ff0" },
    ],
  },
  {
    id: "sales",
    label: "Sales",
    categories: [
      { id: "leads", label: "New leads", glyph: "111101101", color: "#14a39a" },
      // placeholder: not shown in recording (only its mark is)
      { id: "renewals", label: "Renewals", glyph: "111010111", color: "#14a39a" },
    ],
  },
];

const msg = {
  pricing: {
    id: "pricing",
    title: "Pricing for 40 seats?",
    received: "now",
    source: hubspot, // placeholder: not shown in recording
    from: "Ravi Menon", // placeholder: not shown in recording
    body: "We're 40 people. Is there a volume price for the Pro plan?", // placeholder: not shown in recording
  },
  export: {
    id: "export",
    title: "Export crashes on large files",
    received: "6m",
    source: intercom, // placeholder: not shown in recording
    from: "Theo Brandt", // placeholder: not shown in recording
    body: "Exporting a 2 GB project fails halfway every time.", // placeholder: not shown in recording
  },
  pause: {
    id: "pause",
    title: "Can we pause instead of cancel?",
    received: "5m",
    source: gmail,
    from: "Dana Okafor",
    body: "We'd like to pause our plan for two months instead of cancelling. Is that possible?",
  },
  reset: {
    id: "reset",
    title: "Reset link never arrives",
    received: "4m",
    source: intercom,
    from: "Kai Fischer", // placeholder: not shown in recording
    body: "I asked for a password reset three times and no email came.", // placeholder: not shown in recording
  },
  vat: {
    id: "vat",
    title: "Need a VAT invoice for Q1",
    received: "3m",
    source: gmail,
    from: "Northwind Ops",
    body: "Our finance team needs a VAT invoice covering January to March.",
    categoryId: "invoices",
  },
  charged: {
    id: "charged",
    title: "Charged twice for March",
    received: "1m",
    source: stripe,
    from: "Lena Park",
    subtitle: "Lena Park",
    body: "My card was charged twice on March 3rd for the same Pro plan.",
    categoryId: "refunds",
  },
  address: {
    id: "address",
    title: "Invoice shows wrong address",
    received: "20m",
    source: slack,
    from: "#billing-ops", // estimated from recording
    subtitle: "#billing-ops",
    body: "The address on invoice INV-2041 is our old office. Can you reissue it?",
    categoryId: "invoices",
  },
  seat: {
    id: "seat",
    title: "Refund for a cancelled seat",
    received: "1h",
    source: gmail,
    from: "Mia Lindqvist",
    subtitle: "Mia Lindqvist",
    body: "I cancelled one of our five seats on the 2nd but was still billed for it this month.",
    categoryId: "refunds",
  },
  csv: {
    id: "csv",
    title: "CSV import drops rows",
    received: "12m",
    source: linear,
    from: "ENG-2171", // estimated from recording
    subtitle: "ENG-2171",
    body: "Importing a 20k-row CSV silently drops about 300 rows at the end.",
    categoryId: "bugs",
  },
  sso: {
    id: "sso",
    title: "SSO login loops back",
    received: "40m",
    source: intercom,
    from: "Kai Fischer",
    subtitle: "Kai Fischer",
    body: "After signing in with Okta I land on the login page again.", // placeholder: not shown in recording
    categoryId: "access",
  },
  demo: {
    id: "demo",
    title: "Demo for our team?",
    received: "35m",
    source: hubspot,
    from: "Helio Labs",
    subtitle: "Helio Labs",
    body: "Could you walk our ops team through the product next week?", // placeholder: not shown in recording
    categoryId: "leads",
  },
} satisfies Record<string, MailroomMessage>;

const support = { count: 16, cards: [msg.csv, msg.sso] };
const sales = { count: 7, cards: [msg.demo] };

/** The demo the reference plays: a request sorted to Billing, the next one pulled in, then sorted again. */
const steps: MailroomState[] = [
  {
    inbox: [msg.pricing, msg.export, msg.pause],
    inboxCount: 4, // estimated: the recording's count changes to 3 on the next step
    reading: msg.vat,
    readingCategoryId: "invoices",
    recent: [msg.charged, msg.csv],
    columns: { billing: { count: 12, cards: [msg.charged, msg.address, msg.seat] }, support, sales },
    active: "billing",
  },
  {
    inbox: [msg.pause, msg.reset, msg.vat],
    reading: msg.charged,
    recent: [msg.csv, msg.address],
    columns: { billing: { count: 11, cards: [msg.address, msg.seat] }, support, sales },
    active: "inbox",
  },
  {
    inbox: [msg.pricing, msg.pause, msg.reset, msg.vat],
    reading: msg.charged,
    readingCategoryId: "refunds",
    recent: [msg.csv, msg.address],
    columns: { billing: { count: 12, cards: [msg.charged, msg.address, msg.seat] }, support, sales },
    active: "billing",
  },
];

const meta = {
  title: "Agents/Agent Mailroom",
  component: AgentMailroom,
  tags: ["autodocs"],
  args: {
    teams,
    steps,
    autoPlay: true,
    stepMs: 1300,
    onStepChange: fn(),
    onOpen: fn(),
    onOpenIdChange: fn(),
  },
  argTypes: {
    autoPlay: { control: "boolean" },
    stepMs: { control: { type: "number", min: 400, step: 100 } },
    teams: { control: false },
    steps: { control: false },
  },
} satisfies Meta<typeof AgentMailroom>;
export default meta;
type Story = StoryObj<typeof meta>;

/** The reference composition: the dispatcher sorts the inbox into Billing, Support and Sales. */
export const Overview: Story = {};

/** One snapshot, no timer: the dispatcher reading "Charged twice for March". */
export const Reading: Story = { args: { autoPlay: false, defaultStep: 1 } };

/** The details of a request, opened from the inbox. */
export const Details: Story = { args: { autoPlay: false, defaultStep: 1, defaultOpenId: "pause" } };

/** A request the dispatcher was not sure about lands with you. */
export const HandedToYou: Story = {
  args: {
    autoPlay: false,
    steps: [
      {
        inbox: [msg.reset, msg.vat],
        reading: null,
        recent: [msg.address, msg.pause],
        columns: { billing: { count: 11, cards: [msg.address, msg.seat] }, support, sales },
        you: [msg.pause],
        active: "you",
      },
    ],
  },
};
