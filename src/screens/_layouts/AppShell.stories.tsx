import type { Meta, StoryObj } from "@storybook/react-vite";
import { Home, Inbox, Settings } from "lucide-react";
import { AppShell } from "./AppShell";

const meta = {
  title: "Screens/App Shell Layout",
  component: AppShell,
  tags: ["autodocs"],
  parameters: { stage: "screen", layout: "fullscreen" },
  args: {
    brand: { name: "Acme" },
    searchPlaceholder: "Search...",
    searchShortcut: "⌘K",
    user: { name: "Alex Morgan", initials: "AM" },
    nav: [
      {
        id: "main",
        items: [
          { id: "home", label: "Home", icon: <Home /> },
          { id: "inbox", label: "Inbox", icon: <Inbox /> },
        ],
      },
      { id: "more", label: "Workspace", items: [{ id: "settings", label: "Settings", icon: <Settings /> }] },
    ],
    activeId: "home",
    header: <span className="px-2 text-[14px] text-fg">Home</span>,
    children: <div className="p-6 text-muted">Content</div>,
  },
} satisfies Meta<typeof AppShell>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};
/** `sidebarPadding`, `navGap` and `headerHeight` tune the chrome density without className overrides. */
export const TightChrome: Story = { args: { sidebarPadding: "0 10px", navGap: 14, headerHeight: 56 } };
