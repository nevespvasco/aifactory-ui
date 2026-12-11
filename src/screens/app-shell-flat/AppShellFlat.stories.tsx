import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AppShellScreen, shellNav, shellTools } from "../app-shell";

const meta = {
  title: "Screens/App Shell Flat",
  component: AppShellScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen", layout: "fullscreen" },
  args: {
    flat: true,
    headerTitle: "New chat",
    workspace: "Acme",
    userName: "Alex Morgan",
    nav: shellNav,
    activeId: "chat",
    promo: { tab: "New in Acme", eyebrow: "New in Acme", title: "Shared folders", link: "Full changelog" },
    progress: { title: "Getting started", percent: 13, status: "13% done", cta: "Great start!" },
    emptyTitle: "Your page goes here",
    emptyText: "The flat shell brings both sidebars and the scroll container – put any screen inside.",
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

/** Mirrors the reference recording (`videos/screens/app-shell-flat-dark.mp4`). */
export const Overview: Story = {};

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
    labels: { newTab: "Novo separador", closeTab: "Fechar separador", togglePanel: "Alternar painel", share: "Partilhar", more: "Mais" },
    onNewTab: fn(),
    onCloseTab: fn(),
    onTogglePanel: fn(),
    onToolSelect: fn(),
    onSuggestionSelect: fn(),
    onHeaderClick: fn(),
    onShare: fn(),
    onMore: fn(),
  },
};
