import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { GmailIcon, StripeIcon, SlackIcon, GitHubIcon, CalendarIcon, DriveIcon } from "@/components/autonomy-dial/brandIcons";
import { AgentActivityScreen, type ActivityRow } from "./AgentActivityScreen";

const r = (id: string, time: string, icon: React.ReactNode, title: string, mode: "own" | "approved", context: string, state: ActivityRow["state"], group: string): ActivityRow => ({ id, time, icon, title, mode, context, state, group });

const meta = {
  title: "Screens/Agent Activity",
  component: AgentActivityScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    tabs: [
      { id: "all", label: "All", count: 9 },
      { id: "own", label: "On its own", count: 4 },
      { id: "approved", label: "You approved", count: 5 },
      { id: "undone", label: "Undone", count: 1 },
    ],
    groups: [
      { id: "Today", count: 2 },
      { id: "Yesterday", count: 4 },
      { id: "Tuesday, Dec 30", count: 3 },
    ],
    rows: [
      r("weekly", "00:48", <GmailIcon />, "Sent the weekly update to Priya Shah", "approved", "Weekly update", "undo", "Today"),
      r("refund", "00:22", <StripeIcon />, "Refunded 38 € to Hannah Kim", "own", "Billing webhooks", "final", "Today"),
      r("staging", "23:56", <SlackIcon />, "Posted the staging link in #platform", "own", "Billing webhooks", "undo", "Yesterday"),
      r("pr", "23:25", <GitHubIcon />, "Opened pull request #482 – Retry failed billing webhooks", "own", "Billing webhooks", "undo", "Yesterday"),
      r("call", "22:00", <CalendarIcon />, "Booked a review call with Tom Becker for Thursday 10:30", "approved", "Onboarding emails", "undo", "Yesterday"),
      r("doc", "21:00", <DriveIcon />, "Created “Northwind – ingest design” in Clients", "own", "Ingest pipeline", "undo", "Yesterday"),
      r("merge", "23:00", <GitHubIcon />, "Merged #479 – Move our apps to API v2", "approved", "API migration", "final", "Tuesday, Dec 30"),
      r("invoice", "20:00", <GmailIcon />, "Sent an invoice reminder to Lumen Studio", "approved", "Billing webhooks", "undone", "Tuesday, Dec 30"),
      r("ask", "18:00", <SlackIcon />, "Asked Tom Becker for the staging keys", "approved", "Billing webhooks", "final", "Tuesday, Dec 30"),
    ],
    selectedId: "weekly",
    detail: {
      app: "Gmail",
      account: "alex@fieldwork.co",
      when: "Today 00:48",
      whenAgo: "12 minutes ago",
      task: "Weekly update",
      cost: "€0.04",
      fields: [
        { label: "To", value: "priya.shah@northwind.com" },
        { label: "Subject", value: "Northwind – week 46" },
      ],
      quote: "Hi Priya – three things shipped this week, and one needs your answer: the v1 end date. Details below.",
      approvedLabel: "You approved",
      approvedText: "You approved it 14 minutes ago",
      permission: { label: "Send email to clients", link: "Permissions" },
      undo: { title: "Recalls the email – it's still unread", hint: "Possible for 18 more minutes", action: "Undo" },
    },
    labels: {
      title: "Activity",
      search: "Search activity",
      approved: "You approved",
      own: "On its own",
      undo: "Undo",
      final: "Final",
      undone: "Undone",
      whatHappened: "What happened",
      whyCould: "Why it could",
      takingBack: "Taking it back",
      inboxBadge: "5",
    },
    onUndo: fn(),
    onSelect: fn(),
    onOpenPermissions: fn(),
    onCloseDetail: fn(),
    onTogglePanel: fn(),
    onOpenTask: fn(),
    onFilterChange: fn(),
    onSearchChange: fn(),
  },
  argTypes: { rows: { control: false }, detail: { control: false }, tabs: { control: false }, groups: { control: false } },
} satisfies Meta<typeof AgentActivityScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-activity-dark.mp4`): static log with the first action open. */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Activity: "Atividade", Permissions: "Permissões" },
      sectionLabels: { w: "Espaço de trabalho" },
    },
  },
};

/** The app owns the selected row, the filter and the search text. */
export const Controlled: Story = {
  render: (args) => {
    const [selected, setSelected] = useState("refund");
    const [filter, setFilter] = useState("own");
    const [search, setSearch] = useState("");
    return (
      <AgentActivityScreen
        {...args}
        selected={selected}
        onSelect={(id, row) => {
          setSelected(id);
          args.onSelect?.(id, row);
        }}
        filter={filter}
        onFilterChange={setFilter}
        search={search}
        onSearchChange={setSearch}
      />
    );
  },
};

/** Every fixed text replaced through `labels`. */
export const Translated: Story = {
  args: {
    labels: {
      title: "Atividade",
      search: "Pesquisar atividade",
      approved: "Aprovou",
      own: "Por conta própria",
      undo: "Anular",
      final: "Definitivo",
      undone: "Anulado",
      whatHappened: "O que aconteceu",
      whyCould: "Porque pôde",
      takingBack: "Reverter",
      inboxBadge: "5",
      when: "Quando",
      task: "Tarefa",
      cost: "Custo",
      empty: "Sem atividade",
      closeTab: "Fechar separador",
      togglePanel: "Alternar painel",
    },
  },
};
