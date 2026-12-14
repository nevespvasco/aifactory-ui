import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ArrowLeftRight, ArrowUpRight, ChartColumn, ChevronRight, CircleHelp, CreditCard, FileText, Gauge, Search, Settings, Sparkles, UserPlus, Users } from "lucide-react";
import type { CommandMenuGroup } from "@/components/command-menu";
import { AppShellScreen, shellNav, shellTools, type WorkspaceMenuItem } from "./AppShellScreen";

/** Brand tile drawn without text nodes: a coloured square with a simple glyph. */
const tile = (bg: string, glyph: "m" | "c" | "h" | "cal" | "s" | "n", fg = "#fff") => {
  const d = {
    m: "M4 11V5l4 3.5L12 5v6",
    c: "M11 6.2A3.2 3.2 0 1 0 11 9.8",
    h: "M5 4.5v7M11 4.5v7M5 8h6",
    cal: "M4.5 6h7M5.5 4v1.5M10.5 4v1.5M4.5 5h7v6.5h-7z",
    s: "M10.5 5.5c-.6-.8-3.8-1.1-4.2.5-.5 2 4.6 1.3 4.2 3.6-.4 1.7-3.8 1.4-4.5.4",
    n: "M5 11.5v-7l6 7v-7",
  }[glyph];
  return (
    <svg viewBox="0 0 16 16" aria-hidden>
      <rect width="16" height="16" rx="3" fill={bg} />
      <path d={d} fill="none" stroke={fg} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
};

const commandGroups: CommandMenuGroup[] = [
  {
    id: "suggestions",
    heading: "Suggestions",
    items: [
      { id: "email", label: "Write an email", hint: "Gmail", icon: tile("#ea4335", "m"), shortcut: ["⌘", "1"] },
      { id: "ask", label: "Ask assistant", hint: "Summaries, drafts, answers", icon: <Sparkles className="text-accent" />, shortcut: ["⌘", "2"] },
      { id: "task", label: "Create a task", hint: "ClickUp", icon: tile("#7b68ee", "c"), shortcut: ["⌘", "3"] },
      { id: "crm", label: "Add contact to CRM", hint: "HubSpot", icon: tile("#ff7a59", "h"), shortcut: ["⌘", "4"] },
      { id: "meeting", label: "Schedule a meeting", hint: "Google Calendar", icon: tile("#4285f4", "cal"), shortcut: ["⌘", "5"] },
    ],
  },
  {
    id: "share",
    heading: "Share",
    items: [
      { id: "post", label: "Post an update", hint: "#team-updates", icon: tile("#4a154b", "s") },
      { id: "page", label: "Save as page", hint: "Notion · Meeting notes", icon: tile("#fff", "n", "#000") },
    ],
  },
  {
    id: "general",
    heading: "General",
    items: [
      { id: "doc", label: "New document", icon: <FileText />, plainIcon: true, shortcut: ["N"] },
      { id: "invite", label: "Invite teammates", icon: <UserPlus />, plainIcon: true, shortcut: ["I"] },
      { id: "search", label: "Search workspace", icon: <Search />, plainIcon: true, shortcut: ["/"] },
      { id: "settings", label: "Open settings", icon: <Settings />, plainIcon: true, shortcut: [","] },
    ],
  },
];

const workspaceMenu: WorkspaceMenuItem[][] = [
  [{ id: "invite", label: "Invite people", icon: <UserPlus /> }],
  [
    { id: "settings", label: "Workspace settings", icon: <Settings /> },
    { id: "analytics", label: "Analytics", icon: <ChartColumn /> },
    { id: "billing", label: "Billing", icon: <CreditCard /> },
    { id: "usage", label: "Usage & limits", icon: <Gauge /> },
    { id: "members", label: "Members", icon: <Users /> },
  ],
  [{ id: "learn", label: "Learn more", icon: <CircleHelp />, trailing: <ArrowUpRight /> }],
  [{ id: "switch", label: "Switch workspace", icon: <ArrowLeftRight />, trailing: <ChevronRight /> }],
];

const meta = {
  title: "Screens/App Shell",
  component: AppShellScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen", layout: "fullscreen" },
  args: {
    workspace: "Acme",
    userName: "Alex Morgan",
    nav: shellNav,
    activeId: "chat",
    promo: { tab: "New in Acme", eyebrow: "New in Acme", title: "Shared folders", link: "Full changelog" },
    progress: { title: "Getting started", percent: 13, status: "13% done", cta: "Great start!" },
    emptyTitle: "Your page goes here",
    emptyText: "The shell brings both sidebars and the scroll container – put any screen inside.",
    tabLabel: "New tab",
    urlPlaceholder: "Search or enter URL",
    toolsLabel: "Tools",
    tools: shellTools,
    suggestedLabel: "Suggested",
    suggestions: [
      { id: "1", letter: "A", title: "GEO: Generative Engine Optimization", host: "arxiv.org" },
      { id: "2", letter: "N", title: "Design tokens – naming guide", host: "notion.so" },
      { id: "3", letter: "L", title: "Q3 launch checklist", host: "linear.app" },
      { id: "4", letter: "S", title: "Q3 launch budget", host: "sheets.google.com" },
    ],
  },
} satisfies Meta<typeof AppShellScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/app-shell-dark.mp4`). */
export const Overview: Story = { args: { resizable: true, animateProgress: true, workspaceMenu, commandGroups } };

/** The workspace switcher's menu open. */
export const WorkspaceMenuOpen: Story = { args: { workspaceMenu, defaultWorkspaceMenuOpen: true } };

/** The search field's command palette open. */
export const SearchOpen: Story = { args: { commandGroups, defaultSearchOpen: true } };

/** The sidebar collapsed to its icon rail (controlled with `sidebarCollapsed`). */
export const CollapsedSidebar: Story = { args: { defaultSidebarCollapsed: true } };

/** Every control wired and translated: shell callbacks, promo/progress cards, panel buttons and rows. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      onPromoClick: fn(),
      onPromoDismiss: fn(),
      onProgressClick: fn(),
      promoLabels: { dismiss: "Fechar" },
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { chat: "Nova conversa", folders: "Pastas", integrations: "Integrações" },
      sectionLabels: { projects: "Projetos" },
    },
    labels: {
      newTab: "Novo separador",
      closeTab: "Fechar {tab}",
      togglePanel: "Fechar espaço de trabalho",
      workspace: "Espaço de trabalho",
      resizeSidebar: "Redimensionar barra lateral",
      resizeWorkspace: "Redimensionar espaço de trabalho",
      share: "Partilhar",
      more: "Mais",
    },
    resizable: true,
    workspaceMenu,
    commandGroups,
    onWorkspaceAction: fn(),
    onWorkspaceMenuOpenChange: fn(),
    onSearchOpenChange: fn(),
    onCommandSelect: fn(),
    commandMenu: {
      placeholder: "Escreva um comando ou pesquise...",
      emptyLabel: "Sem resultados.",
      labels: { command: "Comando", commands: "Comandos", tab: "Tab", jumpBetweenSections: "para saltar entre secções", toOpen: "para abrir" },
    },
    onSidebarCollapsedChange: fn(),
    onUrlChange: fn(),
    onUrlSubmit: fn(),
    onNewTab: fn(),
    onCloseTab: fn(),
    onTogglePanel: fn(),
    onToolSelect: fn(),
    onSuggestionSelect: fn(),
  },
};
