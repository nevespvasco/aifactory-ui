import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ContextMap, type ContextMapItem } from "./ContextMap";

/* Simplified stand-in glyphs for vendor marks in the recording. */
const Burst = () => (
  <svg viewBox="0 0 12 12" stroke="#d97757" strokeWidth="1.3" strokeLinecap="round">
    {[0, 30, 60, 90, 120, 150].map((r) => (
      <path key={r} d="M6 1v10" transform={`rotate(${r} 6 6)`} />
    ))}
  </svg>
);
const SMark = () => (
  <svg viewBox="0 0 12 12">
    <rect width="12" height="12" rx="3" fill="#6b5cf0" />
    <text x="6" y="9.2" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#fff" fontFamily="Inter, sans-serif">S</text>
  </svg>
);

const items: ContextMapItem[] = [
  { id: "sys", label: "System prompt", kind: "system", tokens: 6200 },
  { id: "tools", label: "Tool definitions", kind: "tools", tokens: 14800 },
  { id: "mem", label: "Project memory", kind: "memory", tokens: 9400 },
  { id: "spec", label: "checkout.spec.ts", kind: "file", tokens: 8200, at: 600 },
  { id: "pay", label: "payment.ts", kind: "file", tokens: 17600, at: 1400 },
  {
    id: "chat", label: "Chat", kind: "chat", tokens: 7500, at: 2000,
    updates: [{ at: 2800, tokens: 9700 }, { at: 3500, tokens: 12000 }, { at: 4200, tokens: 14400 }, { at: 5000, tokens: 16800 }, { at: 5600, tokens: 17700 }],
  },
  { id: "test", label: "Test run · 20×", kind: "tool-result", tokens: 22400, at: 4200 },
  { id: "stripe", label: "stripe.ts (mock)", kind: "file", tokens: 11000, at: 5200, icon: <SMark /> },
];

const meta = {
  title: "AI/Context Map",
  component: ContextMap,
  tags: ["autodocs"],
  args: {
    title: "Context",
    agent: { name: "Checkout fixer", icon: <Burst /> },
    items,
    limit: 200_000,
    autoPlay: true,
    note: "Not compacted yet – once it is, compare before and after here.",
    onAgentClick: fn(),
  },
  argTypes: { icon: { control: false }, note: { control: "text" } },
} satisfies Meta<typeof ContextMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/context-map-dark.mp4`). */
export const Overview: Story = {};
export const Filled: Story = { args: { autoPlay: false } };
export const Start: Story = { args: { autoPlay: false, items: items.slice(0, 3) } };
export const Clickable: Story = { args: { autoPlay: false, onItemClick: fn() } };

/** Every UI text replaced through `labels`, `kindLabels` and `freeLabel`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    onItemClick: fn(),
    title: "Contexto",
    note: "Ainda não compactado – depois de compactar, compare antes e depois aqui.",
    freeLabel: "Livre",
    kindLabels: { system: "Prompt de sistema", tools: "Ferramentas", memory: "Memória", file: "Ficheiro", chat: "Conversa", "tool-result": "Resultado" },
    labels: {
      map: (title, used, limit) => `${title}: ${used} de ${limit} usados`,
      item: (label, size, kind) => `${label}, ${size}, ${kind}`,
      freeItem: (free, size) => `${free}, ${size}`,
    },
  },
};
