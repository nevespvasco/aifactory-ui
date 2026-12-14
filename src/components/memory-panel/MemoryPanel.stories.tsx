import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { MemoryPanel, type MemoryItem } from "./MemoryPanel";

const memories: MemoryItem[] = [
  { id: "ts", category: "preferences", text: "Prefers TypeScript examples over plain JavaScript", source: "From chat", date: "Oct 12" },
  { id: "short", category: "preferences", text: "Likes short answers first, details only when asked", source: "You added", date: "Oct 2" },
  { id: "inter", category: "preferences", text: "Designs with Inter and a 4px spacing grid", source: "From Figma", date: "Oct 7" },
  { id: "role", category: "work", text: "Product designer and front-end developer at a small studio", source: "From chat", date: "Sep 28" },
  { id: "stack", category: "work", text: "Ships with React, Vite and Tailwind; deploys on Vercel", source: "From chat", date: "Oct 3" },
  { id: "hours", category: "work", text: "Works Monday to Thursday, reviews on Friday", source: "You added", date: "Sep 30" },
  { id: "lumen", category: "projects", text: "Lumen redesign ships on December 4", source: "From chat", date: "Oct 10" },
  { id: "docs", category: "projects", text: "Docs site moves to the new component library", source: "From Notion", date: "Oct 1" },
];

const meta = {
  title: "AI/Memory Panel",
  component: MemoryPanel,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="flex h-[562px] w-full items-start justify-center">
        <Story />
      </div>
    ),
  ],
  args: {
    title: "Memory",
    categories: [
      { id: "preferences", label: "Preferences" },
      { id: "work", label: "Work" },
      { id: "projects", label: "Projects" },
    ],
    defaultMemories: memories,
    defaultEnabled: true,
    onEnabledChange: fn(),
    onPausedChange: fn(),
    onForget: fn(),
    onEdit: fn(),
    onUndo: fn(),
    onCreate: fn(),
    onMemoriesChange: fn(),
    onCategoryChange: fn(),
  },
} satisfies Meta<typeof MemoryPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: one memory is paused. */
export const Overview: Story = {
  args: {
    intro: true,
    script: [
      { delay: 700, action: "pause", id: "short" },
    ],
  },
};

export const Static: Story = {};

export const Paused: Story = {
  args: { defaultMemories: memories.map((m) => (m.id === "short" ? { ...m, paused: true } : m)) },
};

export const MemoryOff: Story = { args: { defaultEnabled: false } };

/** The app owns the list, the master switch and the selected tab; the script does not run. */
export const Controlled: Story = {
  render: (args) => {
    const [list, setList] = useState(memories);
    const [enabled, setEnabled] = useState(true);
    const [category, setCategory] = useState<string | null>("work");
    return (
      <MemoryPanel
        {...args}
        defaultMemories={undefined}
        memories={list}
        onMemoriesChange={setList}
        enabled={enabled}
        onEnabledChange={setEnabled}
        category={category}
        onCategoryChange={setCategory}
      />
    );
  },
};

export const Translated: Story = {
  args: {
    title: "Memória",
    categories: [
      { id: "preferences", label: "Preferências" },
      { id: "work", label: "Trabalho" },
      { id: "projects", label: "Projetos" },
    ],
    defaultMemories: memories.map((m) => (m.id === "short" ? { ...m, paused: true } : m)),
    labels: {
      enabled: "Usar memória",
      newMemory: "Nova memória",
      searchMemories: "Pesquisar memórias",
      searchPlaceholder: "Pesquisar memórias",
      closeSearch: "Fechar pesquisa",
      filterByCategory: "Categoria",
      all: "Todas",
      noMemories: "Sem memórias",
      somethingToRemember: "Algo para lembrar",
      paused: "Em pausa",
      edit: (text) => `Editar “${text}”`,
      cancel: "Cancelar",
      save: "Guardar",
      editHint: "Enter para guardar · Esc para cancelar",
      memoryOff: "A memória está desligada",
      memoryOffHint: "As memórias guardadas ficam, mas não são usadas nas respostas.",
      pausedHint: "em pausa, não usada nas respostas",
      pause: (text) => `Pausar “${text}”`,
      resume: (text) => `Retomar “${text}”`,
      forget: (text) => `Esquecer “${text}”`,
      forgotPrefix: "Esqueci “",
      forgotSuffix: "”",
      undo: "Anular",
      memories: "memórias",
      pausedCount: (n) => `${n} em pausa`,
      youAdded: "Adicionado por si",
      today: "Hoje",
    },
  },
};
