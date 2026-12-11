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

const k = (text: string): ReviewToken => ({ text, tone: "keyword" });
const f = (text: string): ReviewToken => ({ text, tone: "fn" });
const t = (text: string): ReviewToken => ({ text });

const items: ReviewItem[] = [
  {
    id: "merge-511",
    title: "Merge #511 – retries for webhook delivery",
    kind: "Code change",
    ageMinutes: 28,
    icon: <Coder />,
    agent: { name: "Coder", model: "GPT-6 Sol" },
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
            { kind: "context", number: 38, tokens: [k("const"), t(" endpoint = "), k("await"), t(" "), f("getEndpoint"), t("(event.accountId);")] },
            { kind: "del", number: 39, tokens: [{ text: "if (!endpoint) return;", highlight: true, noteId: "null-check" }] },
            { kind: "add", number: 39, tokens: [{ text: "// endpoint is always set for active accounts", tone: "comment" }] },
            { kind: "context", number: 40, tokens: [k("const"), t(" body = "), k("JSON"), t("."), f("stringify"), t("(event.payload);")] },
            { kind: "del", number: 41, tokens: [k("for"), t(" ("), k("let"), t(" i = 0; i < 3; i++) {")] },
            { kind: "add", number: 41, tokens: [k("for"), t(" ("), k("let"), t(" i = 0; "), { text: "i < 10", highlight: true, noteId: "retries" }, t("; i++) {")] },
            { kind: "context", number: 42, tokens: [t("  "), k("const"), t(" res = "), k("await"), t(" "), f("post"), t("(endpoint.url, body);")] },
            { kind: "add", number: 43, tokens: [t("  "), k("await"), t(" "), f("sleep"), t("(250 * 2 ** i);")] },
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
    risks: ["high"],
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
    title: "Split customers.name into first and last",
    kind: "Migration",
    ageMinutes: 14,
    icon: <Claude />,
    agent: { name: "Data agent", model: "Opus 5.5" },
    risks: ["unsure"],
    why: "Marketing wants first names in emails. I split on the last space; 312 names have no space.",
    content: { type: "diff", files: [{ dir: "db/migrations/", name: "0043_split_name.sql", added: 18, removed: 0 }] },
    editable: true,
  },
  {
    id: "rotate-stripe",
    title: "Rotate the Stripe API keys",
    kind: "Plan",
    ageMinutes: 11,
    icon: <Claude />,
    agent: { name: "Ops agent", model: "Opus 5.5" },
    risks: ["unsure"],
    why: "The current key leaked into a CI log. The plan rolls the key, then redeploys three services.",
    content: { type: "quote", tokens: [t("Roll the secret key, update the vault, redeploy api, worker and billing, then revoke the old key.")] },
    editable: true,
  },
  {
    id: "refund-4821",
    title: "Refund order #4821 for a damaged item",
    kind: "Refund",
    ageMinutes: 9,
    icon: <Claude />,
    agent: { name: "Support agent", model: "Sonnet 5" },
    risks: ["unsure"],
    why: "The customer sent photos of the broken lamp. The order is inside the 30-day window.",
    content: { type: "quote", tokens: [t("Refund $84.00 to the original card and close the ticket.")] },
  },
  {
    id: "tag-billing",
    title: "Tag 14 tickets as Billing",
    kind: "Triage",
    ageMinutes: 6,
    icon: <Claude />,
    agent: { name: "Support agent", model: "Sonnet 5" },
    why: "All 14 mention invoices or charges.",
    content: { type: "quote", tokens: [t("Add the Billing tag to 14 open tickets from the last 24 hours.")] },
  },
  {
    id: "bump-stripe",
    title: "Bump @stripe/stripe-js to 5.2.0",
    kind: "Code change",
    ageMinutes: 4,
    icon: <Coder />,
    agent: { name: "Coder", model: "GPT-6 Sol" },
    why: "Minor release with a fix for 3DS redirects. Tests pass.",
    content: { type: "diff", files: [{ dir: "", name: "package.json", added: 1, removed: 1 }] },
  },
  {
    id: "release-notes",
    title: "Post release notes to #announcements",
    kind: "Slack message",
    ageMinutes: 2,
    icon: <Coder />,
    agent: { name: "Coder", model: "GPT-6 Sol" },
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
  // The recording's stage is 643px tall and the 599px card sits 43px below its top, so the card
  // fills the stage instead of growing it (a stock 520px stage would crop the action bar).
  parameters: { stage: false },
  decorators: [
    (Story) => (
      <div className="ui-stage" style={{ minHeight: 643, justifyContent: "flex-start", padding: "43px 24px 0" }}>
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

/** Mirrors the reference recording: inspect both agent notes, then reject as "Too risky". */
export const Overview: Story = {
  args: { autoPlay: true },
  render: (args) => (
    <div className="flex min-h-[637px] max-w-full items-center">
      <ReviewCenter {...args} />
    </div>
  ),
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
      filter: "Filtro",
      all: "Todos",
      highRisk: "Risco alto",
      unsure: "Incerto",
      queue: "Fila",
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
