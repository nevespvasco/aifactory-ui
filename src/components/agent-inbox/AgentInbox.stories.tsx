import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentInbox, type AgentInboxItem } from "./AgentInbox";

const items: AgentInboxItem[] = [
  {
    id: "migrate",
    title: "Migrate users table",
    description: "Split users into accounts and profiles on Postgres 17. The dry run on staging passed.",
    status: "waiting",
    elapsedSeconds: 356,
    waitingSeconds: 372,
    searches: 9,
    toolCalls: 14,
    model: "Opus 5.5",
    log: [
      { id: "l1", text: "Read schema and 14 migrations", time: "6m ago" },
      { id: "l2", text: "Wrote migration 0042_split_users", time: "4m ago" },
      { id: "l3", text: "Dry run on staging – no errors", time: "2m ago" },
      { id: "l4", text: "Wants to run it on production", time: "1m ago" },
    ],
    approval: {
      approveLabel: "Approve",
      rejectLabel: "Reject",
      approvedText: "Approved by you – running on production",
      rejectedText: "Rejected by you – run stopped",
    },
  },
  {
    id: "crm",
    title: "Clean up CRM contacts",
    description: "Matched 1,312 likely duplicates, then the merge hit the API rate limit.",
    status: "failed",
    searches: 2,
    toolCalls: 6,
  },
  {
    id: "review",
    title: "Review PR #482",
    description: "Billing webhooks: reading the diff and the test run, writing review comments.",
    status: "running",
    elapsedSeconds: 220,
    searches: 12,
    toolCalls: 21,
  },
  {
    id: "notes",
    title: "Release notes v2.4",
    description: "Grouping 23 merged pull requests into features and fixes.",
    status: "running",
    elapsedSeconds: 78,
    searches: 23,
    toolCalls: 5,
  },
  {
    id: "digest",
    title: "Weekly metrics digest",
    description: "Pulled numbers from three dashboards and posted the summary.",
    status: "done",
    elapsedSeconds: 252,
    searches: 3,
    toolCalls: 8,
  },
];

const meta = {
  title: "Agents/Agent Inbox",
  component: AgentInbox,
  tags: ["autodocs"],
  args: {
    section: "Agents",
    title: "Agent inbox",
    items,
    live: true,
    autoPlay: false,
    onViewChange: fn(),
    onItemToggle: fn(),
    onApprove: fn(),
    onReject: fn(),
    onOpen: fn(),
    onExpandedIdChange: fn(),
  },
  argTypes: {
    view: { control: "inline-radio", options: ["board", "list"] },
    defaultView: { control: "inline-radio", options: ["board", "list"] },
  },
  // The recording's board is top-anchored and grows downwards past the stage.
  decorators: [
    (Story) => (
      <div className="flex h-[424px] w-full flex-col items-center pt-[30px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AgentInbox>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-inbox-dark.mp4`): the card opens, is approved, then moves to Running. */
export const Overview: Story = { args: { autoPlay: true } };

/** Resting board, nothing expanded. */
export const Board: Story = {};

/** A run awaiting a decision, expanded with its activity log. */
export const Expanded: Story = { args: { defaultExpandedId: "migrate", live: false } };

/** Single-column list view. */
export const List: Story = { args: { defaultView: "list", live: false } };

export const Disabled: Story = { args: { disabled: true, live: false } };

/** The app owns the list and the expanded card: a decision arrives through `onItemsChange`, the app applies it. */
export const Controlled: Story = {
  args: { live: false },
  render: (args) => {
    const [list, setList] = useState(args.items);
    const [expandedId, setExpandedId] = useState<string | null>("migrate");
    return <AgentInbox {...args} items={list} onItemsChange={setList} expandedId={expandedId} onExpandedIdChange={setExpandedId} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    section: undefined,
    title: undefined,
    defaultExpandedId: "migrate",
    live: false,
    labels: {
      section: "Agentes",
      title: "Caixa de entrada de agentes",
      breadcrumb: "Navegação",
      view: "Vista",
      views: { board: "quadro", list: "lista" },
      columns: { needsYou: "Precisa de si", running: "Em curso", done: "Concluído" },
      runs: (count) => `${count} execuções`,
      details: (title) => `Detalhes de ${title}`,
      activity: "Atividade",
      waitingForYou: "À espera de si",
      failed: "Falhou",
      done: "Concluído",
      running: "Em curso",
      searches: (count) => `${count} pesquisas`,
      searchesPrefix: "Pesquisas: ",
      toolCalls: (count) => `${count} chamadas de ferramentas`,
      toolCallsPrefix: "Chamadas de ferramentas: ",
      reject: "Rejeitar",
      approve: "Aprovar",
      open: "Abrir",
      now: "agora",
    },
  },
};
