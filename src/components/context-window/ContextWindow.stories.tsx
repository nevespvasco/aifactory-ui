import type { Meta, StoryObj } from "@storybook/react-vite";
import { useEffect, useRef, useState } from "react";
import { fn } from "storybook/test";
import { ContextWindow, type ContextWindowCategory, type ContextWindowProps } from "./ContextWindow";

/* Simplified stand-in for the model vendor mark in the recording. */
const Burst = () => (
  <svg viewBox="0 0 12 12" fill="none" stroke="#d97757" strokeWidth="1.3" strokeLinecap="round">
    <path d="M7.39 6.19L11.15 6.72M7.10 6.86L9.47 8.71M6.52 7.30L7.95 10.82M5.81 7.39L5.39 10.36M5.14 7.10L2.80 10.10M4.70 6.52L1.92 7.65M4.61 5.81L0.85 5.28M4.90 5.14L2.53 3.29M5.48 4.70L4.05 1.18M6.19 4.61L6.61 1.64M6.86 4.90L9.20 1.90M7.30 5.48L10.08 4.35" />
  </svg>
);

const CompactIcon = () => (
  <svg viewBox="0 0 12 12" fill="none">
    <path d="M6 1.5v3M4.5 3 6 4.5 7.5 3M2 6h8M6 10.5v-3M4.5 9 6 7.5 7.5 9" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

/* Each colour is `light-dark(light, dark)`, so the grid follows the theme. */
const categories: ContextWindowCategory[] = [
  { id: "system", label: "System prompt", color: "light-dark(#3c85e9, #4fb0fe)", tokens: 4200 },
  { id: "tools", label: "Tools", color: "light-dark(rgb(60 133 233 / 0.65), rgb(77 141 255 / 0.7))", tokens: 12800 },
  {
    id: "files",
    label: "Files",
    color: "light-dark(rgb(60 133 233 / 0.34), rgb(77 141 255 / 0.46))",
    items: [
      { id: "schema", label: "schema.prisma", tokens: 9400 },
      { id: "billing", label: "billing.ts", tokens: 21300 },
      { id: "notes", label: "meeting-notes.md", tokens: 15400 },
    ],
  },
  {
    id: "conversation",
    label: "Conversation",
    color: "light-dark(#b874f3, #b98af0)",
    tokens: 108600,
    action: { label: "Compact", icon: <CompactIcon />, busyLabel: "Compacting…" },
  },
  { id: "memory", label: "Memory", color: "light-dark(#8cd7ab, #5fc88a)", tokens: 3900 },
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
    onBusyChange: fn(),
  },
} satisfies Meta<typeof ContextWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The app side of Compact: it owns the running actions and lowers the conversation once the work is done. */
function CompactingDemo(args: ContextWindowProps) {
  const [cats, setCats] = useState(args.categories);
  const [busy, setBusy] = useState<string[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ContextWindow
      {...args}
      categories={cats}
      busy={busy}
      onBusyChange={(next) => {
        setBusy(next);
        args.onBusyChange?.(next);
      }}
      onAction={(id, category) => {
        args.onAction?.(id, category);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          setCats((cs) => cs.map((c) => (c.id === id ? { ...c, tokens: 18400 } : c)));
          setBusy((b) => b.filter((x) => x !== id));
        }, 3200);
      }}
      onNewChat={() => {
        args.onNewChat?.();
        clearTimeout(timer.current);
        setCats(args.categories);
      }}
    />
  );
}

/** Mirrors the reference: hover a row to focus it, expand Files and remove entries, Compact the conversation. */
export const Overview: Story = {
  args: { animateIn: true },
  render: (args) => <CompactingDemo {...args} />,
};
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
