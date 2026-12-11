import type { Meta, StoryObj } from "@storybook/react-vite";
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
    onUndo: fn(),
    onCreate: fn(),
  },
} satisfies Meta<typeof MemoryPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: one memory is paused, then another is forgotten and can be undone. */
export const Overview: Story = {
  args: {
    script: [
      { delay: 900, action: "pause", id: "short" },
      { delay: 2200, action: "forget", id: "ts" },
    ],
  },
};

export const Static: Story = {};

export const Paused: Story = {
  args: { defaultMemories: memories.map((m) => (m.id === "short" ? { ...m, paused: true } : m)) },
};

export const MemoryOff: Story = { args: { defaultEnabled: false } };
