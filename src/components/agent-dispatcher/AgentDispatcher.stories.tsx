import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState, type ReactNode } from "react";
import { fn } from "storybook/test";
import { AgentDispatcher, type DispatcherItem } from "./AgentDispatcher";
import { GmailGlyph, LinearGlyph, SlackGlyph, StripeGlyph } from "@/components/agent-lanes/story-icons";

// Story-only brand marks (not exported from the package). Wrapped in a span so the component does not squeeze them into its 14px
// icon box: these glyphs carry padding in their 16px grid, so they are drawn larger to show 14px of artwork.
const Big = ({ children }: { children: ReactNode }) => <span className="flex">{children}</span>;
const IntercomGlyph = () => (
  <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
    <rect x="1.500" y="1.500" width="13" height="13" rx="3" fill="#2b8cf0" />
    <path d="M5 5.300v3.200M8 4.800v4.200M11 5.300v3.200M4.800 10.700c1.900 1.100 4.500 1.100 6.400 0" stroke="#fff" strokeWidth="1.100" strokeLinecap="round" />
  </svg>
);

const BILLING = "#cf4281";
const SUPPORT = "#3b82f6";
const SALES = "#5ab881"; // synthetic: not in recording (third team colour, also used by the router stories)

const teams = [
  {
    id: "billing", name: "Billing", color: BILLING, earlier: 4, // synthetic: not in recording
    agents: [
      { id: "refunds", name: "Refunds", pattern: ["111", "010", "111"] },
      { id: "invoices", name: "Invoices", pattern: ["000", "101", "111"] },
    ],
  },
  {
    id: "support", name: "Support", color: SUPPORT, earlier: 0, // synthetic: not in recording
    agents: [
      { id: "bug", name: "Bug triage", pattern: ["111", "111", "111"] },
      { id: "access", name: "Account access", pattern: ["111", "000", "101"] },
    ],
  },
  {
    // synthetic: not in recording (the column is hidden behind the details card; only its count 7, one card and "35m" show)
    id: "sales", name: "Sales", color: SALES, earlier: 6,
    agents: [{ id: "plans", name: "Plans", pattern: ["010", "111", "010"] }],
  },
];

const nodes = {
  inbox: { name: "Inbox", description: "Mail, chat and tickets" },
  dispatcher: { name: "Dispatcher", description: "Sorts every request", pattern: ["101", "111", "010"], color: SUPPORT },
  human: { name: "You", description: "When it isn't sure", color: "#e0609a" },
};

// Requests the dispatcher has not placed yet carry the team they will be given.
const inbox: DispatcherItem[] = [
  { id: "export", title: "Export crashes on large files", from: "#support", source: "Slack", sourceIcon: <Big><SlackGlyph size={17} /></Big>, age: "6m", team: "support", agent: "bug", why: "bug report", sortedBy: "dispatcher", status: "inbox" },
  // synthetic: not in recording (the rows below are cut off by the details card)
  { id: "pay", title: "Can we pay by invoice instead?", from: "Ola Berg", source: "Gmail", sourceIcon: <Big><GmailGlyph size={19} /></Big>, age: "9m", team: "billing", agent: "invoices", why: "payment question", sortedBy: "dispatcher", status: "inbox" },
  { id: "reset", title: "Reset link not working", from: "Chat", source: "Intercom", sourceIcon: <Big><IntercomGlyph /></Big>, age: "4m", team: "support", agent: "access", why: "login problem", sortedBy: "dispatcher", status: "inbox" },
];

// synthetic: not in recording (only the first characters of the title are visible)
const reading: DispatcherItem = { id: "vat", title: "Need a VAT invoice for March", from: "Noor Hassan", source: "Gmail", sourceIcon: <Big><GmailGlyph size={19} /></Big>, age: "1m", team: "billing", agent: "invoices", why: "invoice request", sortedBy: "dispatcher", status: "inbox" };

const sorted: DispatcherItem[] = [
  // synthetic: not in recording (age of "Charged twice" is covered by the details card)
  { id: "twice", title: "Charged twice", from: "Lena Park", source: "Stripe", sourceIcon: <Big><StripeGlyph size={16} /></Big>, age: "9m", team: "billing", agent: "refunds", why: "duplicate charge", sortedBy: "dispatcher" },
  { id: "invoice", title: "Invoice should show our VAT ID", from: "#billing-ops", source: "Slack", sourceIcon: <Big><SlackGlyph size={17} /></Big>, age: "20m", team: "billing", agent: "invoices", why: "invoice change", sortedBy: "dispatcher" },
  { id: "seat", title: "Refund for a cancelled seat", from: "Mia Lindqvist", source: "Gmail", sourceIcon: <Big><GmailGlyph size={19} /></Big>, age: "31m", team: "billing", agent: "refunds", why: "refund request", sortedBy: "dispatcher" },
  {
    id: "eng-2171", title: "CSV import drops rows", body: "Importing a 20k-row CSV silently drops about 300 rows at the end.", from: "ENG-2171", source: "Linear", sourceIcon: <Big><LinearGlyph size={16} /></Big>,
    age: "12m", team: "support", agent: "bug", why: "bug report", sortedBy: "dispatcher",
  },
  { id: "locked", title: "Locked out after changing email", from: "Sam Okoro", source: "Gmail", sourceIcon: <Big><GmailGlyph size={19} /></Big>, age: "40m", team: "support", agent: "access", why: "login problem", sortedBy: "dispatcher" },
  { id: "annual", title: "Can I pause a plan?", from: "Ines Duarte", source: "Gmail", sourceIcon: <Big><GmailGlyph size={19} /></Big>, age: "35m", team: "sales", agent: "plans", why: "pricing question", sortedBy: "dispatcher" },
];

const all = [...inbox, ...sorted];
// The reading request stays in the list; `sortingId` says which one the dispatcher has open.
const everything = [reading, ...all];

const meta = {
  title: "Agents/Agent Dispatcher",
  component: AgentDispatcher,
  tags: ["autodocs"],
  args: {
    ...nodes,
    teams,
    defaultItems: everything,
    defaultSortingId: "vat",
    autoPlay: true,
    loop: true,
    sortSeconds: 2.2,
    onItemsChange: fn(),
    onSortingIdChange: fn(),
    onOpenIdChange: fn(),
    onItemSelect: fn(),
    onSorted: fn(),
  },
} satisfies Meta<typeof AgentDispatcher>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The dispatcher reads one request at a time and places it in a team column; the inbox shrinks, the column grows. Click a row to see why it went there. */
export const Overview: Story = {};

/** Nothing moves: the dispatcher is reading "Need a VAT invoice…" and the inbox has three more waiting. */
export const Idle: Story = { args: { autoPlay: false } };

/**
 * The details of a sorted request, open over the map (reference screenshot): where it came from, where it went, which agent took it
 * and why. Click a row or card to open one, × / Esc / click outside to close.
 */
export const DetailOpen: Story = {
  args: { autoPlay: false, items: everything, sortingId: "vat", defaultItems: undefined, defaultSortingId: undefined },
  // `openId` is controlled and starts open; the card closes (and opens another) through `onOpenIdChange`.
  render: (args) => {
    const [openId, setOpenId] = useState<string | null>("eng-2171");
    return <AgentDispatcher {...args} openId={openId} onOpenIdChange={setOpenId} />;
  },
};

/** The app owns the list, the request being read and the open card. Nothing plays by itself; the buttons drive the flow. */
export const Controlled: Story = {
  args: { items: undefined, defaultItems: undefined, defaultSortingId: undefined },
  render: (args) => {
    const [items, setItems] = useState<DispatcherItem[]>(everything);
    const [sortingId, setSortingId] = useState<string | null>("vat");
    const [openId, setOpenId] = useState<string | null>(null);
    const next = items.find((it) => it.id !== sortingId && (it.status ?? (it.team ? "sorted" : "inbox")) === "inbox");
    return (
      <div className="flex w-full max-w-[758px] flex-col gap-3">
        <div className="flex gap-3 text-[0.8125rem] text-fg-soft">
          <button
            type="button"
            disabled={!sortingId}
            onClick={() => {
              const cur = items.find((it) => it.id === sortingId);
              if (!cur) return;
              setItems([{ ...cur, status: "sorted" }, ...items.filter((it) => it.id !== cur.id)]);
              setSortingId(null);
            }}
          >
            Sort the request being read
          </button>
          <button type="button" disabled={!!sortingId || !next} onClick={() => next && setSortingId(next.id)}>
            Read the next one
          </button>
          <button type="button" onClick={() => setOpenId(openId ? null : "eng-2171")}>
            {openId ? "Close the details" : "Open the details"}
          </button>
        </div>
        <AgentDispatcher {...args} items={items} onItemsChange={setItems} sortingId={sortingId} onSortingIdChange={setSortingId} openId={openId} onOpenIdChange={setOpenId} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`, with the details card open. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    items: everything,
    sortingId: "vat",
    defaultItems: undefined,
    defaultSortingId: undefined,
    defaultOpenId: "eng-2171",
    inbox: { name: "Entrada", description: "Correio, chat e tickets" },
    dispatcher: { ...nodes.dispatcher, name: "Distribuidor", description: "Ordena cada pedido" },
    human: { ...nodes.human, name: "Tu", description: "Quando não tem certeza" },
    labels: {
      region: "Distribuidor de pedidos",
      sorting: "A ordenar",
      idle: "Livre",
      reading: "A ler…",
      nothingToSort: "Nada para ordenar",
      nothingForYou: "Nada para ti",
      inboxEmpty: "Entrada vazia",
      teamEmpty: "Ainda nada ordenado",
      waiting: (n) => `${n} à espera`,
      teamColumn: (team) => `Pedidos de ${team}`,
      teamCount: (team, n) => `${team}: ${n} ordenados`,
      ago: (age) => `há ${age}`,
      fields: { from: "De", source: "Origem", received: "Recebido", status: "Estado", team: "Equipa", agent: "Agente", why: "Porquê", sortedBy: "Ordenado por" },
      statuses: { inbox: "Na entrada", sorting: "A ordenar", sorted: "Ordenado" },
      none: "–",
      closeDetails: "Fechar detalhes",
    },
  },
};

/** Nothing in the inbox, nothing with you, no column filled yet. */
export const Empty: Story = {
  args: { autoPlay: false, items: [], defaultItems: undefined, defaultSortingId: undefined, sortingId: null },
};

// synthetic: not in recording (the human node is empty in the recording; this request is escalated to you)
const escalated: DispatcherItem = {
  id: "refund-doubt", title: "Refund on a split invoice", from: "Priya Raman", source: "Gmail", sourceIcon: <Big><GmailGlyph size={19} /></Big>,
  age: "3m", team: "human", why: "not sure who owns it", sortedBy: "dispatcher",
};

/** A request the dispatcher was not sure about lands with you (items with `team: "human"`), and the link to your node lights up. */
export const ForYou: Story = {
  args: { autoPlay: false, items: [{ ...escalated, status: "sorted" }, ...everything], sortingId: "vat", defaultItems: undefined, defaultSortingId: undefined, defaultOpenId: "refund-doubt" },
};
