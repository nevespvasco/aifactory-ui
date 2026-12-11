import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Eye, Globe, Hand, Scale } from "lucide-react";
import { CalendarIcon, DriveIcon, GitHubIcon, GmailIcon, SlackIcon, StripeIcon } from "@/components/autonomy-dial/brandIcons";
import { AgentPermissionsScreen, type AppAction } from "./AgentPermissionsScreen";

const meta = {
  title: "Screens/Agent Permissions",
  component: AgentPermissionsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    title: "Permissions",
    intro: "What your agent – and every agent it starts – may do without asking you first",
    levelsTitle: "How much it does on its own",
    levels: [
      { id: "careful", label: "Careful", hint: "Reads on its own, asks before it changes anything", icon: <Eye /> },
      { id: "balanced", label: "Balanced", hint: "Works on its own, asks before anything that needs care", icon: <Scale /> },
      { id: "hands-off", label: "Hands-off", hint: "Does everything on its own – except the red lines", icon: <Hand /> },
    ],
    levelId: "balanced",
    summary: {
      own: 14, ask: 6, never: 6,
      template: (o: number, a: number, n: number) => (
        <>Does <b className="font-medium text-fg">{o}</b> things on its own · asks before <b className="font-medium text-fg">{a}</b> · never does <b className="font-medium text-fg">{n}</b></>
      ),
    },
    appsTitle: "Apps",
    apps: [
      { id: "gmail", name: "Gmail", sub: "alex@fieldwork.co", icon: <GmailIcon />, own: 3, ask: 1, never: 1 },
      { id: "slack", name: "Slack", sub: "Fieldwork workspace", icon: <SlackIcon />, own: 2, ask: 1, never: 1 },
      { id: "github", name: "GitHub", sub: "fieldwork-labs", icon: <GitHubIcon style={{ color: "#111" }} />, own: 2, ask: 1, never: 1 },
      { id: "drive", name: "Google Drive", sub: "Shared drive · Clients", icon: <DriveIcon />, own: 2, ask: 1, never: 1 },
      { id: "stripe", name: "Stripe", sub: "Fieldwork GmbH", icon: <StripeIcon />, own: 2, ask: 0, never: 1 },
      { id: "calendar", name: "Google Calendar", sub: "alex@fieldwork.co", icon: <CalendarIcon />, own: 2, ask: 1, never: 0 },
      { id: "web", name: "Web", sub: "Browser", icon: <Globe className="text-[#222]" />, own: 1, ask: 1, never: 1 },
    ],
    selectedAppId: "stripe",
    summaryLabels: { own: "on its own", ask: "asks before", never: "never" },
    redLines: {
      title: "Red lines",
      hint: "These always ask – or never happen – whatever you pick above",
      items: [
        { id: "del", label: "Delete email", app: "Gmail", icon: <GmailIcon />, level: "Never" },
        { id: "post", label: "Post in #general", app: "Slack", icon: <SlackIcon />, level: "Never" },
      ],
    },
    detail: {
      vendor: "Fieldwork GmbH",
      levelLabels: { own: "On its own", ask: "Asks first", never: "Never" },
      groups: [
        { id: "reads", title: "Reads", count: 1, actions: [{ id: "read", label: "Read payments", level: "own" }] },
        {
          id: "care", title: "Needs care", count: 2, summary: "Mixed",
          actions: [
            { id: "refund", label: "Issue refunds", level: "own", limit: { before: "On its own up to", amount: "50", unit: "€", after: "asks above" } },
            { id: "prices", label: "Change prices", level: "never" },
          ],
        },
      ],
      latelyTitle: "Lately",
      recent: [
        { id: "1", title: "Refund 38 € to Hannah Kim – charged twice", meta: "Issue refunds · 2 hours ago", outcome: "Done" },
        { id: "2", title: "Refund 240 € to Lumen Studio", meta: "Issue refunds · yesterday", outcome: "Approved" },
        { id: "3", title: "Refund 12 € to Jo Park", meta: "Issue refunds · 3 days ago", outcome: "Done" },
      ],
    },
    inboxBadge: "5",
    onLevelChange: fn(),
    onSelectApp: fn(),
    onSelectedAppChange: fn(),
    onActionLevelChange: fn(),
    onActionLevelsChange: fn(),
    onLimitChange: fn(),
    onLimitsChange: fn(),
    onCloseDetail: fn(),
    onToggleDetail: fn(),
  },
  argTypes: { levels: { control: false }, apps: { control: false }, detail: { control: false }, summary: { control: false }, redLines: { control: false } },
} satisfies Meta<typeof AgentPermissionsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-permissions-dark.mp4`): static, Stripe selected. */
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
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Permissions: "Permissões" },
      sectionLabels: { w: "Espaço de trabalho" },
    },
  },
};

/** Portuguese screen and frame text (partial `labels` merge over English) plus every new callback. */
export const Translated: Story = {
  args: {
    shell: {
      labels: { sidebar: "Barra lateral", toggleSidebar: "Mostrar ou ocultar a barra lateral" },
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Permissions: "Permissões" },
      sectionLabels: { w: "Espaço de trabalho" },
    },
    labels: { closeTab: "Fechar separador", togglePanel: "Mostrar ou ocultar o painel", noApp: "Sem aplicação", noAppHint: "Nenhuma aplicação selecionada" },
  },
};

/** The level, the selected app, the per-action levels and the limits owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [level, setLevel] = useState("careful");
    const [app, setApp] = useState("gmail");
    const [actionLevels, setActionLevels] = useState<Record<string, AppAction["level"]>>({ read: "own", refund: "ask", prices: "never" });
    const [limits, setLimits] = useState<Record<string, string>>({ refund: "80" });
    return (
      <AgentPermissionsScreen
        {...args}
        level={level}
        onLevelChange={setLevel}
        selectedApp={app}
        onSelectedAppChange={setApp}
        actionLevels={actionLevels}
        onActionLevelsChange={setActionLevels}
        limits={limits}
        onLimitsChange={setLimits}
      />
    );
  },
};
