import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Aperture } from "lucide-react";
import { ReviewCenter, type ReviewItem, type ReviewToken } from "./ReviewCenter";

/* Brand-ish glyphs supplied by the story, not the component. */
const Coder = () => <Aperture className="text-fg" strokeWidth={1.5} />;
const Claude = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#d97757" strokeWidth={2.2} strokeLinecap="round">
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i * Math.PI) / 6;
      const r1 = 2.2;
      const r2 = i % 2 ? 8.5 : 10;
      return (
        <line key={i} x1={12 + r1 * Math.cos(a)} y1={12 + r1 * Math.sin(a)} x2={12 + r2 * Math.cos(a)} y2={12 + r2 * Math.sin(a)} />
      );
    })}
  </svg>
);
const GitHub = () => (
  <svg viewBox="0 0 24 24" fill="currentColor">
    <path d="M12 1.5a10.5 10.5 0 0 0-3.32 20.46c.53.1.72-.23.72-.5v-1.8c-2.92.63-3.54-1.4-3.54-1.4-.48-1.22-1.17-1.54-1.17-1.54-.95-.65.07-.64.07-.64 1.06.07 1.61 1.09 1.61 1.09.94 1.6 2.46 1.14 3.06.87.1-.68.37-1.14.66-1.4-2.33-.27-4.78-1.17-4.78-5.18 0-1.15.41-2.08 1.08-2.82-.1-.26-.47-1.33.1-2.78 0 0 .88-.28 2.89 1.08a10 10 0 0 1 5.26 0c2-1.36 2.88-1.08 2.88-1.08.58 1.45.21 2.52.1 2.78.68.74 1.08 1.67 1.08 2.82 0 4.02-2.45 4.9-4.79 5.16.38.33.71.97.71 1.95v2.9c0 .28.19.61.73.5A10.5 10.5 0 0 0 12 1.5Z" />
  </svg>
);
const NotionMark = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinejoin="round">
    <rect x="3.5" y="3.5" width="17" height="17" rx="2.5" />
    <path d="M8.5 16.5v-9l7 9v-9" />
  </svg>
);
const HubSpot = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="#ff7a59" strokeWidth={2.2} strokeLinecap="round">
    <circle cx="15" cy="14" r="3.5" />
    <path d="M15 10.5V5M12.4 16.6 6 21M5 4l7.5 7.5" />
  </svg>
);

const SlackMark = () => (
  <svg viewBox="0 0 24 24">
    <rect x="9.5" y="2" width="4" height="9" rx="2" fill="#36c5f0" />
    <rect x="2" y="10.5" width="9" height="4" rx="2" fill="#2eb67d" />
    <rect x="10.5" y="13" width="4" height="9" rx="2" fill="#ecb22e" />
    <rect x="13" y="9.5" width="9" height="4" rx="2" fill="#e01e5a" />
  </svg>
);
const StripeMark = () => (
  <svg viewBox="0 0 24 24">
    <rect width="24" height="24" rx="6" fill="#635bff" />
    <path d="M15.2 8.4a5.6 5.6 0 0 0-2.9-.7c-1.6 0-2.7.8-2.7 2 0 2.6 5 1.8 5 4.4 0 1.3-1.2 2.2-3 2.2a6 6 0 0 1-3.1-.9" fill="none" stroke="#fff" strokeWidth={2} strokeLinecap="round" />
  </svg>
);
const TicketMark = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 7.5a4 4 0 0 1 5.7-.1l1 1a4 4 0 0 1 0 5.6l-4.2 4.2a4 4 0 0 1-5.6 0" />
    <path d="M15 16.5a4 4 0 0 1-5.7.1l-1-1a4 4 0 0 1 0-5.6l4.2-4.2a4 4 0 0 1 5.6 0" />
  </svg>
);

const k = (text: string): ReviewToken => ({ text, tone: "keyword" });
const f = (text: string): ReviewToken => ({ text, tone: "fn" });
const s = (text: string): ReviewToken => ({ text, tone: "string" });
const t = (text: string): ReviewToken => ({ text });

const items: ReviewItem[] = [
  {
    id: "merge-511",
    title: "Merge #511 – retries for webhook delivery",
    kind: "Code change",
    ageMinutes: 28,
    icon: <Coder />,
    agent: { name: "Coder", model: "GPT-6 Sol" },
    risk: "high",
    confidence: 41,
    risks: ["high", "unsure"],
    why: "Deliveries time out under load – I added retries with backoff. Tests pass.",
    content: {
      type: "diff",
      files: [
        {
          dir: "src/webhooks/",
          name: "deliver.ts",
          added: 3,
          removed: 2,
          lines: [
            { kind: "context", number: 38, tokens: [t("  "), k("const"), t(" endpoint = "), k("await"), t(" "), f("getEndpoint"), t("(event.accountId);")] },
            { kind: "del", number: 39, tokens: [t("  "), { text: "if (!endpoint) return;", highlight: true, noteId: "null-check" }] },
            { kind: "add", number: 39, tokens: [t("  "), { text: "// endpoint is always set for active accounts", tone: "comment" }] },
            { kind: "context", number: 40, tokens: [t("  "), k("const"), t(" body = "), k("JSON"), t("."), f("stringify"), t("(event.payload);")] },
            { kind: "del", number: 41, tokens: [t("  "), k("for"), t(" ("), k("let"), t(" i = 0; i < 3; i++) {")] },
            { kind: "add", number: 41, tokens: [t("  "), k("for"), t(" ("), k("let"), t(" i = 0; "), { text: "i < 10", highlight: true, noteId: "retries" }, t("; i++) {")] },
            { kind: "context", number: 42, tokens: [t("    "), k("const"), t(" res = "), k("await"), t(" "), f("post"), t("(endpoint.url, body);")] },
            { kind: "add", number: 43, tokens: [t("    "), k("await"), t(" "), f("sleep"), t("(250 * 2 ** i);")] },
          ],
        },
        { dir: "src/webhooks/", name: "deliver.test.ts", added: 14, removed: 0 },
        { dir: "src/queue/", name: "config.ts", added: 1, removed: 1 },
      ],
    },
    notes: [
      {
        id: "null-check",
        text: "Removed the null check – paused accounts have no endpoint, so this now throws for them.",
        chip: "accounts.paused · 214 rows",
      },
      {
        id: "retries",
        text: "Retries went from 3 to 10 with backoff – the last wait is over 2 minutes, longer than the worker's 60s timeout.",
        chip: "queue/worker.ts",
      },
    ],
    links: [
      { icon: <GitHub />, label: "PR #511" },
      { icon: <GitHub />, label: "CI run 1204" },
    ],
  },
  {
    id: "redline-7-2",
    title: "Redline §7.2 Limitation of liability",
    kind: "Contract clause",
    ageMinutes: 18,
    icon: <Claude />,
    agent: { name: "Legal agent", model: "Opus 5.5" },
    risk: "high",
    confidence: 58,
    risks: ["high", "unsure"],
    why: "Northwind asked for unlimited liability. The playbook caps it at 12 months of fees, so I kept the cap and added the carve-outs they usually accept.",
    content: {
      type: "quote",
      tokens: [
        t("Each party's total liability under this Agreement is limited to the fees paid in the "),
        { text: "12 months", highlight: true },
        t(" before the claim, except for breaches of confidentiality, "),
        { text: "gross negligence", highlight: true },
        t(" and indemnity obligations."),
      ],
    },
    links: [
      { icon: <NotionMark />, label: "Northwind MSA v3" },
      { icon: <NotionMark />, label: "Legal playbook" },
      { icon: <HubSpot />, label: "Deal · $240k" },
    ],
    editable: true,
  },
  {
    id: "split-name",
    title: "Split customers.name into first and last name",
    kind: "Migration",
    ageMinutes: 14,
    icon: <Claude />,
    agent: { name: "Data agent", model: "Opus 5.5" },
    risk: "medium",
    confidence: 64,
    risks: ["unsure"],
    why: "Billing needs first names for invoices. 48,210 rows; the split takes about 40 seconds.",
    content: {
      type: "diff",
      files: [
        {
          dir: "migrations/",
          name: "0042_split_customer_name.sql",
          added: 5,
          removed: 0,
          lines: [
            { kind: "hunk", tokens: [t("@@ -0,0 +1,5 @@")] },
            { kind: "add", number: 1, tokens: [k("ALTER"), t(" "), k("TABLE"), t(" customers "), k("ADD"), t(" "), k("COLUMN"), t(" first_name text;")] },
            { kind: "add", number: 2, tokens: [k("ALTER"), t(" "), k("TABLE"), t(" customers "), k("ADD"), t(" "), k("COLUMN"), t(" last_name text;")] },
            { kind: "add", number: 3, tokens: [k("UPDATE"), t(" customers "), k("SET"), t(" first_name = "), f("split_part"), t("(name, "), s("' '"), t(", 1),")] },
            { kind: "add", number: 4, tokens: [t("  last_name = "), f("split_part"), t("(name, "), s("' '"), t(", 2);")] },
            { kind: "add", number: 5, tokens: [k("ALTER"), t(" "), k("TABLE"), t(" customers "), { text: "DROP COLUMN name", highlight: true }, t(";")] },
          ],
        },
      ],
    },
    links: [{ icon: <NotionMark />, label: "Ticket BILL-88" }],
  },
  {
    id: "rotate-stripe",
    title: "Rotate the Stripe API keys",
    kind: "Plan",
    ageMinutes: 11,
    icon: <Claude />,
    agent: { name: "Ops agent", model: "Sonnet 5.5" },
    risk: "medium",
    confidence: 72,
    why: "The current key is 13 months old; the security policy asks for a rotation every 12.",
    content: {
      type: "steps",
      steps: [
        { text: "Create a new restricted key", tool: { icon: <StripeMark />, label: "Stripe" } },
        { text: "Store it in the vault as STRIPE_KEY_NEXT", tool: { label: "Vault" } },
        { text: "Deploy api and workers with the new key", tool: { icon: <GitHub />, label: "GitHub Actions" } },
        { text: "Revoke the old key right away", highlight: true, tool: { icon: <StripeMark />, label: "Stripe" } },
        { text: "Post a summary in #ops", tool: { icon: <SlackMark />, label: "Slack" } },
      ],
    },
    links: [{ icon: <NotionMark />, label: "Security policy" }],
  },
  {
    id: "refund-4821",
    title: "Refund order #4821 for Maya Chen",
    kind: "Refund",
    ageMinutes: 9,
    icon: <Claude />,
    agent: { name: "Support agent", model: "Sonnet 5.5" },
    risk: "medium",
    confidence: 62,
    risks: ["unsure"],
    why: "Her blender arrived cracked – two photos in the ticket. Damaged items are covered within 30 days.",
    content: {
      type: "facts",
      facts: [
        { label: "Amount", value: "$184.00", highlight: true },
        { label: "Order", value: "#4821" },
        { label: "Card", value: "Visa •••• 4242" },
      ],
      quote: [t("Hi Maya, I'm so sorry your blender arrived cracked. I've refunded the full $184.00 to your Visa – no need to send it back.\n– Ava, Support")],
    },
    links: [
      { icon: <StripeMark />, label: "Charge ch_3P8x…" },
      { icon: <TicketMark />, label: "Ticket #10293" },
    ],
    editable: true,
  },
  {
    id: "tag-billing",
    title: "Tag 14 tickets as Billing",
    kind: "Triage",
    ageMinutes: 6,
    icon: <Claude />,
    agent: { name: "Ops agent", model: "Haiku 5" },
    risk: "low",
    confidence: 97,
    why: "All 14 mention an invoice, a charge or a refund in the first message.",
    content: {
      type: "facts",
      facts: [
        { label: "Tickets", value: "14" },
        { label: "Tag", value: "Billing" },
      ],
    },
    editable: true,
  },
  {
    id: "bump-stripe",
    title: "Bump @stripe/stripe-js to 4.2.1",
    kind: "Code change",
    ageMinutes: 4,
    icon: <Coder />,
    agent: { name: "Coder", model: "GPT-6 Mini" },
    risk: "low",
    confidence: 95,
    content: {
      type: "diff",
      files: [
        {
          dir: "",
          name: "package.json",
          added: 1,
          removed: 1,
          lines: [
            { kind: "hunk", tokens: [t("@@ -24,4 +24,4 @@")] },
            { kind: "context", number: 24, tokens: [t("  "), s('"dependencies"'), t(": {")] },
            { kind: "del", number: 25, tokens: [t("    "), s('"@stripe/stripe-js"'), t(": "), s('"4.1.0"'), t(",")] },
            { kind: "add", number: 25, tokens: [t("    "), s('"@stripe/stripe-js"'), t(": "), s('"4.2.1"'), t(",")] },
            { kind: "context", number: 26, tokens: [t("    "), s('"react"'), t(": "), s('"19.1.0"'), t(",")] },
            { kind: "context", number: 27, tokens: [t("    "), s('"zod"'), t(": "), s('"3.24.1"')] },
          ],
        },
      ],
    },
  },
  {
    id: "release-notes",
    title: "Post release notes to #announcements",
    kind: "Slack message",
    ageMinutes: 2,
    icon: <Coder />,
    agent: { name: "Coder", model: "GPT-6 Sol" },
    risk: "low",
    confidence: 91,
    why: "v2.4 shipped this morning. The notes group 23 merged pull requests.",
    content: { type: "quote", tokens: [t("v2.4 is out: webhook retries, faster search and 18 fixes.")] },
    editable: true,
  },
];

const meta = {
  title: "Agents/Review Center",
  component: ReviewCenter,
  tags: ["autodocs"],
  args: {
    items,
    reviewed: 24,
    total: 32,
    title: "Review center",
    rejectReasons: ["Incorrect", "Too risky", "Not allowed", "Other"],
    autoPlay: false,
    shortcuts: true,
    onApprove: fn(),
    onEdit: fn(),
    onReject: fn(),
    onSkip: fn(),
    onUndo: fn(),
  },
  // The reference stage is 670px tall and the 600px card sits 45px below its top, so the card
  // fills the stage instead of growing it (a stock 520px stage would crop the action bar).
  parameters: { stage: false },
  decorators: [
    (Story) => (
      <div className="ui-stage" style={{ minHeight: 670, justifyContent: "flex-start", padding: "45px 24px 0" }}>
        <Story />
      </div>
    ),
  ],
  argTypes: {
    items: { control: false },
    reviewed: { control: { type: "number", min: 0 } },
    total: { control: { type: "number", min: 1 } },
  },
} satisfies Meta<typeof ReviewCenter>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference: the queue loads and the agent's note on the removed null check opens. */
export const Overview: Story = {
  args: { autoPlay: true },
};

/** Static queue with the first item open. */
export const Queue: Story = {};

/** Reject pressed: the reason prompt replaces the action bar. */
export const RejectReason: Story = { args: { defaultReasonOpen: true } };

/** A contract clause with highlighted terms and editable output. */
export const ContractClause: Story = { args: { defaultSelectedId: "redline-7-2" } };

/** The app owns the list, the selection, the filter and the counter, and removes items itself. */
export const Controlled: Story = {
  render: (args) => {
    const [items, setItems] = useState(args.items);
    const [reviewed, setReviewed] = useState(args.reviewed);
    const [selectedId, setSelectedId] = useState<string | undefined>(args.items[0]?.id);
    const [filter, setFilter] = useState<"all" | "high" | "unsure">("all");
    return (
      <ReviewCenter
        {...args}
        items={items}
        onItemsChange={setItems}
        reviewed={reviewed}
        onReviewedChange={setReviewed}
        selectedId={selectedId}
        onSelectedIdChange={setSelectedId}
        filter={filter}
        onFilterChange={setFilter}
      />
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    title: "Centro de revisão",
    rejectReasons: ["Incorreto", "Demasiado arriscado", "Não permitido", "Outro"],
    labels: {
      reviewed: "Revistos",
      reviewedOf: (total) => `de ${total} revistos`,
      oldest: "mais antigo",
      undo: "Anular",
      filter: "Filtrar a fila",
      all: "Todos",
      highRisk: "Risco alto",
      mediumRisk: "Risco médio",
      unsure: "Incerto",
      queue: "Fila",
      row: (item, age) => `${item.title}. ${item.kind}, à espera há ${age}`,
      unsureMark: (text) => `${text} – o agente não tem a certeza`,
      why: "Porquê",
      agentsNote: "Nota do agente",
      rejectPrompt: "Porquê rejeitar?",
      rejectQuestion: "Porquê?",
      escape: "Esc",
      approve: "Aprovar",
      edit: "Editar",
      reject: "Rejeitar",
      skip: "Saltar",
      approved: "Aprovado",
      rejectedWith: (reason) => `Rejeitado · ${reason}`,
    },
  },
};
