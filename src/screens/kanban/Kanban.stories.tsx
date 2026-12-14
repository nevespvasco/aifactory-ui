import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Activity, Bell, Bug, CreditCard, Inbox, Layers, Mail, User, Settings2 } from "lucide-react";
import { defaultFooter } from "../_shared/product-app";
import { KanbanScreen, type KanbanTask } from "./KanbanScreen";

const t = (id: string, title: string, description: string, status: KanbanTask["status"], comments: number, attachments?: number): KanbanTask => ({
  id, title, description, status, comments, attachments,
  statusLabel: { review: "Ready for review", progress: "In progress", attention: "Needs attention", fixed: "Fixed" }[status],
});

const meta = {
  title: "Screens/Kanban",
  component: KanbanScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    active: "Board",
    footer: defaultFooter("Acme"),
    nav: [
      { items: [{ label: "Inbox", icon: Inbox, count: 3 }, { label: "Activity", icon: Bell, count: 2 }, { label: "My issues", icon: User }, { label: "Board", icon: Layers }, { label: "Projects", icon: Layers }] },
      { label: "Problems", items: [{ label: "Password reset emails failing", icon: Mail }, { label: "Payments failing for some users", icon: CreditCard }, { label: "Dashboard loads slowly", icon: Bug }] },
    ],
    crumbs: ["Inbox", "Overview"],
    labels: { filter: "Filter", sort: "Sort by", board: "Board", list: "List", newTask: "New task", favourite: "Add to favorites", tasks: "Issues" },
    tabs: [{ id: "all", label: "All tasks", count: 11 }, { id: "open", label: "Open", count: 9 }, { id: "done", label: "Completed", count: 2 }],
    activeTab: "all",
    columns: [
      {
        id: "low", label: "Low priority", tasks: [
          t("l1", "Reset password flow issue", "Users who signed up with Google but later added a password can't reset it.", "review", 32, 1),
          t("l2", "Avatar upload ignores crop", "The cropped area is shown in the editor, but the full image is saved.", "progress", 8, 2),
          t("l3", "Export settings to CSV", "Admins want to download the workspace settings as a CSV for their audits.", "progress", 6, 1),
        ],
      },
      {
        id: "medium", label: "Medium priority", tasks: [
          t("m1", "Session tokens expire too early", "Sessions end after 20 minutes instead of the expected 24 hours, so people sign in again and again.", "attention", 32, 1),
          t("m2", "Broken password reset link", "Reset emails go out, but the magic link opens a 404 page.", "review", 32, 1),
          t("m3", "Slow dashboard load", "The analytics dashboard takes 6–8 seconds to render.", "review", 14, 1),
        ],
      },
      {
        id: "high", label: "High priority", tasks: [
          t("h1", "Checkout fails on Safari", "Customers on Safari 17 can't complete a purchase in the checkout flow.", "attention", 32, 1),
          t("h2", "Video calls drop after 10 minutes", "Calls with more than four people end without a warning after about ten minutes.", "attention", 18, 2),
          t("h3", "Webhook retries pile up", "Failed deliveries retry every second instead of backing off, and the queue keeps growing.", "review", 9, 1),
        ],
      },
      {
        id: "done", label: "Completed", tasks: [
          t("c1", "WebSocket disconnects", "Live updates stopped after the connection idled for a minute.", "fixed", 32),
          t("c2", "Mobile app crash on login", "Order creation failed now and then, leaving people with lost carts.", "fixed", 32),
        ],
      },
    ],
    onSelectTab: fn(),
    onTabChange: fn(),
    onViewChange: fn(),
    onSelectTask: fn(),
    onFavourite: fn(),
    onFilter: fn(),
    onSort: fn(),
    onNewTask: fn(),
  },
  argTypes: { nav: { control: false }, columns: { control: false }, tabs: { control: false }, footer: { control: false } },
} satisfies Meta<typeof KanbanScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/kanban-dark.mp4`). */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    onCrumbSelect: fn(),
    crumbs: [{ id: "inbox", label: "Entrada" }, { id: "overview", label: "Resumo" }],
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Inbox: "Entrada", Activity: "Atividade", "My issues": "As minhas tarefas", Board: "Quadro", Projects: "Projetos" },
      sectionLabels: { g1: "Problemas" },
    },
    labels: {
      filter: "Filtrar", sort: "Ordenar por", board: "Quadro", list: "Lista", newTask: "Nova tarefa", favourite: "Favorito", view: "Vista", tasks: "Tarefas",
      completed: "Concluída", priority: (p) => ({ low: "prioridade baixa", medium: "prioridade média", high: "prioridade alta" })[p],
    },
  },
};

/** The app owns the active tab and the board / list view. */
export const Controlled: Story = {
  render: (args) => {
    const [tab, setTab] = useState("open");
    const [view, setView] = useState<"board" | "list">("list");
    return <KanbanScreen {...args} tab={tab} onTabChange={setTab} view={view} onViewChange={setView} />;
  },
};
