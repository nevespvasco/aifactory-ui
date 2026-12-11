import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { MemoryGraph, type MemoryGraphActivity, type MemoryGraphMemory, type MemoryGraphTool } from "./MemoryGraph";

/* Simplified stand-in glyphs for third-party marks. */
const FileTile = ({ color, letter }: { color: string; letter: string }) => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect x="1" y="2" width="14" height="12" rx="2.5" fill={color} />
    <text x="5.5" y="11.2" fontSize="7" fontWeight="700" textAnchor="middle" fill="#fff" fontFamily="Inter, sans-serif">
      {letter}
    </text>
  </svg>
);
const ChatGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M3.5 2.5h9a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7l-3 2.5v-2.5h-.5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2Z" fill="#38a8f5" />
  </svg>
);
const VercelGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M8 2 15 14H1z" fill="currentColor" />
  </svg>
);
const NotionGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.4">
    <rect x="2" y="2" width="12" height="12" rx="2" />
    <path d="M5.8 11V5.2l4.4 5.6V5" strokeLinejoin="round" strokeLinecap="round" />
  </svg>
);
const GitHubGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path
      fill="currentColor"
      d="M8 1a7 7 0 0 0-2.2 13.6c.35.07.48-.15.48-.33v-1.2c-1.95.42-2.36-.94-2.36-.94-.32-.8-.78-1.02-.78-1.02-.64-.44.05-.43.05-.43.7.05 1.07.72 1.07.72.63 1.07 1.64.76 2.04.58.06-.45.24-.76.44-.94-1.56-.18-3.2-.78-3.2-3.47 0-.77.28-1.4.72-1.89-.07-.18-.31-.9.07-1.86 0 0 .59-.19 1.93.72a6.7 6.7 0 0 1 3.5 0c1.34-.91 1.93-.72 1.93-.72.38.97.14 1.68.07 1.86.45.49.72 1.12.72 1.89 0 2.7-1.64 3.29-3.2 3.46.25.22.47.65.47 1.3v1.94c0 .18.13.4.48.33A7 7 0 0 0 8 1Z"
    />
  </svg>
);
const LinearGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <circle cx="8" cy="8" r="7" fill="#5e6ad2" />
    <path d="M2.2 9.6 6.4 13.8M1.6 6.6l7.8 7.8M3 3.9l9.1 9.1M5.4 2 14 10.6" stroke="#1f1f21" strokeWidth=".9" opacity=".55" />
  </svg>
);
const FigmaGlyph = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M5.5 1H8v4.67H5.5a2.33 2.33 0 0 1 0-4.67Z" fill="#f24e1e" />
    <path d="M8 1h2.5a2.33 2.33 0 0 1 0 4.67H8Z" fill="#ff7262" />
    <path d="M5.5 5.67H8v4.66H5.5a2.33 2.33 0 0 1 0-4.66Z" fill="#a259ff" />
    <circle cx="10.4" cy="8" r="2.33" fill="#1abcfe" />
    <path d="M5.5 10.33H8v2.34a2.33 2.33 0 1 1-2.5-2.34Z" fill="#0acf83" />
  </svg>
);

const memories: MemoryGraphMemory[] = [
  { id: "redesign", title: "Redesign ships Dec 4", origin: "From the kickoff notes", source: "kickoff-notes.docx", sourceIcon: <FileTile color="#2b6fd6" letter="W" /> },
  { id: "short", title: "Prefers short answers", origin: "You asked for it twice", source: "Chat · Feedback", sourceIcon: <ChatGlyph /> },
  { id: "role", title: "Product designer at Lumen", origin: "From your profile", source: "maya-cv.pdf", sourceIcon: <FileTile color="#d93a2b" letter="A" /> },
  { id: "budget", title: "Q4 design budget €48k", origin: "From the budget sheet", source: "budget-q4.xlsx", sourceIcon: <FileTile color="#1f9d57" letter="X" /> },
  { id: "drafts", title: "Reviews drafts on Fridays", origin: "From the latest drafts", source: "Lumen files", sourceIcon: <FigmaGlyph /> },
];

const tools: MemoryGraphTool[] = [
  { id: "vercel", name: "Vercel", icon: <VercelGlyph />, scope: "Deploy · Previews", lastAction: "Deployed a preview", lastUsed: "2d ago" },
  { id: "notion", name: "Notion", icon: <NotionGlyph />, scope: "Read · Design wiki", lastAction: "Read the standup notes", lastUsed: "1d ago" },
  { id: "github", name: "GitHub", icon: <GitHubGlyph />, scope: "Read & write · lumen/web", lastAction: "Opened PR #482", lastUsed: "42m ago" },
  { id: "linear", name: "Linear", icon: <LinearGlyph />, scope: "Read · Redesign", lastAction: "Listed the redesign issues", lastUsed: "3h ago" },
  { id: "figma", name: "Figma", icon: <FigmaGlyph />, scope: "Read · Lumen files", lastAction: "Looked at the latest drafts", lastUsed: "5h ago" },
];

const meta = {
  title: "Agents/Memory Graph",
  component: MemoryGraph,
  tags: ["autodocs"],
  args: {
    title: "What Assistant knows and can reach",
    assistantName: "Assistant",
    idleLabel: "Personal assistant",
    memories,
    tools,
    hubToolOrder: ["github", "linear", "notion", "figma", "vercel"],
    autoPlay: true,
    onSelect: fn(),
  },
  argTypes: { assistantIcon: { control: false } },
} satisfies Meta<typeof MemoryGraph>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: Linear is used with one memory, then Figma, then a new memory is learned. */
export const Overview: Story = {
  args: {
    sequence: [
      { duration: 800 },
      { duration: 2200, label: "Using Linear", toolId: "linear", memoryIds: ["short"] },
      { duration: 900 },
      { duration: 800, label: "Using Figma", toolId: "figma" },
      { duration: 800, label: "Using Figma", toolId: "figma", learnId: "drafts" },
      { duration: 1300, label: "Learning...", learnId: "drafts" },
      { duration: 2000 },
    ],
  },
};

export const Idle: Story = { args: { memories: memories.slice(0, 4), autoPlay: false } };

export const ToolInUse: Story = {
  args: {
    memories: memories.slice(0, 4),
    autoPlay: false,
    activity: { label: "Using Linear", toolId: "linear", memoryIds: ["short"] },
  },
};

export const FiveMemories: Story = { args: { autoPlay: false } };

/** The app owns the activity: selecting a card marks it as in use. */
export const Controlled: Story = {
  args: { memories: memories.slice(0, 4), autoPlay: false },
  render: function ControlledStory(args) {
    const [activity, setActivity] = useState<MemoryGraphActivity | null>(null);
    return (
      <MemoryGraph
        {...args}
        activity={activity}
        onSelect={(kind, id) => {
          args.onSelect?.(kind, id);
          setActivity(kind === "tool" ? { label: `Using ${tools.find((t) => t.id === id)?.name}`, toolId: id } : { memoryIds: [id] });
        }}
      />
    );
  },
};

/** Portuguese copy. */
export const Translated: Story = {
  args: {
    memories: memories.slice(0, 4),
    autoPlay: false,
    title: "O que o Assistente sabe e alcança",
    idleLabel: "Assistente pessoal",
    inUseLabel: "Em uso",
    labels: {
      memories: (n) => <>{n} memórias</>,
      tools: (n) => <>{n} ferramentas</>,
      toolsList: "Ferramentas",
    },
  },
};
