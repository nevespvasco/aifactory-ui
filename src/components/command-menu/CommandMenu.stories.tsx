import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { FileText, Search, Settings, Sparkles, UserPlus } from "lucide-react";
import { CommandMenu, type CommandMenuGroup } from "./CommandMenu";

const tile = (bg: string, glyph: string, fg = "#fff") => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect width="16" height="16" rx="3" fill={bg} />
    <text
      x="8"
      y="12"
      textAnchor="middle"
      fontSize="11"
      fontWeight="700"
      fill={fg}
      fontFamily="Inter, sans-serif"
    >
      {glyph}
    </text>
  </svg>
);

const groups: CommandMenuGroup[] = [
  {
    id: "suggestions",
    heading: "Suggestions",
    items: [
      {
        id: "email",
        label: "Write an email",
        hint: "Gmail",
        icon: tile("#ea4335", "M"),
        shortcut: ["⌘", "1"],
      },
      {
        id: "ask",
        label: "Ask assistant",
        hint: "Summaries, drafts, answers",
        icon: <Sparkles className="text-accent" />,
        shortcut: ["⌘", "2"],
      },
      {
        id: "task",
        label: "Create a task",
        hint: "ClickUp",
        icon: tile("#7b68ee", "C"),
        shortcut: ["⌘", "3"],
      },
      {
        id: "crm",
        label: "Add contact to CRM",
        hint: "HubSpot",
        icon: tile("#ff7a59", "H"),
        shortcut: ["⌘", "4"],
      },
      {
        id: "meeting",
        label: "Schedule a meeting",
        hint: "Google Calendar",
        icon: tile("#4285f4", "31"),
        shortcut: ["⌘", "5"],
      },
    ],
  },
  {
    id: "share",
    heading: "Share",
    items: [
      {
        id: "post",
        label: "Post an update",
        hint: "#team-updates",
        icon: tile("#4a154b", "S"),
      },
      {
        id: "page",
        label: "Save as page",
        hint: "Notion · Meeting notes",
        icon: tile("#fff", "N", "#000"),
      },
    ],
  },
  {
    id: "general",
    heading: "General",
    items: [
      {
        id: "doc",
        label: "New document",
        icon: <FileText />,
        plainIcon: true,
        shortcut: ["N"],
      },
      {
        id: "invite",
        label: "Invite teammates",
        icon: <UserPlus />,
        plainIcon: true,
        shortcut: ["I"],
      },
      {
        id: "search",
        label: "Search workspace",
        icon: <Search />,
        plainIcon: true,
        shortcut: ["/"],
      },
      {
        id: "settings",
        label: "Open settings",
        icon: <Settings />,
        plainIcon: true,
        shortcut: [","],
      },
    ],
  },
];

const meta = {
  title: "Overlays/Command Menu",
  component: CommandMenu,
  tags: ["autodocs"],
  args: {
    groups,
    inline: true,
    runFeedback: true,
    onSelect: fn(),
    onOpenChange: fn(),
    onQueryChange: fn(),
  },
  argTypes: { groups: { control: false } },
} satisfies Meta<typeof CommandMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/command-menu-dark.mp4`). */
export const Overview: Story = {};

/** Opens as a dialog; press Cmd/Ctrl+K to toggle. */
export const Overlay: Story = { args: { inline: false, defaultOpen: true } };

export const NoResults: Story = { args: { emptyLabel: "No results found." } };

/** Overlay and search text owned by the app. */
export const Controlled: Story = {
  args: { inline: false },
  render: (args) => {
    const [open, setOpen] = useState(true);
    const [query, setQuery] = useState("");
    return (
      <CommandMenu
        {...args}
        open={open}
        onOpenChange={(v) => {
          setOpen(v);
          args.onOpenChange?.(v);
        }}
        query={query}
        onQueryChange={(q) => {
          setQuery(q);
          args.onQueryChange?.(q);
        }}
      />
    );
  },
};

/** Every built-in text replaced through `labels` and the text props. */
export const Translated: Story = {
  args: {
    placeholder: "Escreva um comando ou pesquise...",
    emptyLabel: "Nenhum resultado.",
    labels: {
      tab: "Tab",
      jumpBetweenSections: "para saltar entre secções",
      toOpen: "para abrir",
    },
  },
};
