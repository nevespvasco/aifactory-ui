import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { FoldVertical } from "lucide-react";
import { ContextWindow, type ContextWindowCategory } from "./ContextWindow";

/* Simplified stand-in for the model vendor mark in the recording. */
const Burst = () => (
  <svg viewBox="0 0 12 12" stroke="#d97757" strokeWidth="1.3" strokeLinecap="round">
    {[0, 30, 60, 90, 120, 150].map((r) => (
      <path key={r} d="M6 1v10" transform={`rotate(${r} 6 6)`} />
    ))}
  </svg>
);

const categories: ContextWindowCategory[] = [
  { id: "system", label: "System prompt", color: "#4eaffe", tokens: 4200 },
  { id: "tools", label: "Tools", color: "#3d6ec8", tokens: 12800 },
  {
    id: "files",
    label: "Files",
    color: "#33508c",
    items: [
      { id: "schema", label: "schema.prisma", tokens: 9400 },
      { id: "billing", label: "billing.ts", tokens: 21300 },
      { id: "notes", label: "meeting-notes.md", tokens: 15400 },
    ],
  },
  { id: "conversation", label: "Conversation", color: "#bc8cf2", tokens: 108600, action: { label: "Compact", icon: <FoldVertical /> } },
  { id: "memory", label: "Memory", color: "#5fc98a", tokens: 3900 },
];

const meta = {
  title: "AI/Context Window",
  component: ContextWindow,
  tags: ["autodocs"],
  args: {
    title: "Context window",
    model: { name: "claude-sonnet-5-5", icon: <Burst /> },
    categories,
    limit: 200_000,
    onRemoveItem: fn(),
    onAction: fn(),
    onNewChat: fn(),
    onExpandedChange: fn(),
  },
} satisfies Meta<typeof ContextWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/context-window-dark.mp4`): expand Files, then remove an entry. */
export const Overview: Story = {};
export const FilesExpanded: Story = { args: { defaultExpanded: ["files"] } };
export const PlentyOfRoom: Story = {
  args: { categories: categories.map((c) => (c.id === "conversation" ? { ...c, tokens: 21400 } : c)) },
};

/** `freeLabel` changes the footer wording and `showAction={false}` drops the footer button. */
export const FreeLabelNoAction: Story = { args: { freeLabel: "free", showAction: false } };

/** The app owns which rows are open. */
export const Controlled: Story = {
  render: (args) => {
    const [expanded, setExpanded] = useState<string[]>(["files"]);
    return <ContextWindow {...args} expanded={expanded} onExpandedChange={setExpanded} />;
  },
};

export const Translated: Story = {
  args: {
    title: "Janela de contexto",
    newChatLabel: "Nova conversa",
    freeLabel: "livres",
    unit: "tokens",
    defaultExpanded: ["files"],
    labels: { of: "de", remove: (label) => `Remover ${label}` },
  },
};
