import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { FlaskConical, Search, SquareTerminal } from "lucide-react";
import { ContextCompaction, type ContextItem } from "./ContextCompaction";

/* Simplified stand-ins for the integration marks in the recording. */
const markClass = "[box-shadow:0_0_0_1.5px_var(--color-surface),inset_0_0_0_0.5px_rgb(255_255_255/0.14)] light:[box-shadow:0_0_0_1.5px_var(--color-surface),inset_0_0_0_0.5px_rgb(0_0_0/0.1)] grid size-[18px] place-items-center rounded-[5px] bg-surface text-fg";
const Marks = () => (
  <>
    <span className="ml-3 flex items-center">
      <span className={markClass}>
        <svg viewBox="0 0 11 11" className="size-[11px]"><circle cx="5.5" cy="5.5" r="3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeDasharray="16 6" /></svg>
      </span>
      <span className={`${markClass} -ml-1`}>
        <svg viewBox="0 0 11 11" className="size-[11px]"><circle cx="5.5" cy="5.5" r="4" fill="currentColor" /></svg>
      </span>
      <span className={`${markClass} -ml-1 !bg-[#fff]`}>
        <svg viewBox="0 0 11 11" className="size-[11px]"><path d="M5.5 1.5 10 9.5H1z" fill="#111" /></svg>
      </span>
    </span>
    <span className="tabular-nums">+11</span>
  </>
);
const TsFile = () => (
  <svg viewBox="0 0 16 16" className="!size-4">
    <path d="M3 2.5A1.5 1.5 0 0 1 4.5 1H9l4 4v8.5A1.5 1.5 0 0 1 11.5 15h-7A1.5 1.5 0 0 1 3 13.5z" fill="#3a3a3e" />
    <text x="4.3" y="12.6" fontSize="5" fontWeight="700" fill="#4fb0fe" fontFamily="Inter, sans-serif">TS</text>
  </svg>
);
const teal = "text-[#4fc3b4] light:text-[#13b3a0]";

const items: ContextItem[] = [
  { id: "sys", kind: "system", label: "System prompt", tokens: 3200 },
  { id: "tools", kind: "definitions", label: "14 tools", tokens: 9800, trailing: <Marks /> },
  { id: "u1", kind: "you", label: "The cart total is off by a cent – can you fix it?", tokens: 400, at: 900 },
  { id: "a1", kind: "agent", label: "Looking at how the cart adds up", tokens: 600, at: 1520 },
  { id: "t1", kind: "tool", label: "search_code · cart total", tokens: 6200, at: 2140, icon: <Search className={teal} /> },
  { id: "f1", kind: "file", label: "src/cart/cart.ts", tokens: 18400, at: 2800, icon: <TsFile /> },
  { id: "t2", kind: "tool", label: "read_file · pricing.ts", tokens: 14100, at: 3400, icon: <SquareTerminal className={teal} /> },
  { id: "a2", kind: "agent", label: "Rounding happens per line, not on the total", tokens: 1200, at: 4100 },
  { id: "f2", kind: "file", label: "src/cart/cart.test.ts", tokens: 22600, at: 4700, icon: <TsFile /> },
  { id: "t3", kind: "tool", label: "run_tests · 48 tests, 2 failed", tokens: 26300, at: 5200, icon: <FlaskConical className={teal} /> },
];

const meta = {
  title: "AI/Context Compaction",
  component: ContextCompaction,
  tags: ["autodocs"],
  args: {
    title: "Fix the cart total",
    model: "Claude Sonnet",
    items,
    limit: 200_000,
    compactAt: 160_000,
    autoPlay: true,
    summary: { label: "Summary of the conversation so far", tokens: 4800 },
    onCompact: fn(),
    onCompactedChange: fn(),
  },
} satisfies Meta<typeof ContextCompaction>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/context-compaction-dark.mp4`). The app keeps the window uncompacted: "Compact now" reports through `onCompact` and `onCompactedChange`. */
export const Overview: Story = { args: { compacted: false } };
export const Filled: Story = { args: { autoPlay: false } };
export const Start: Story = { args: { autoPlay: false, items: items.slice(0, 2) } };
export const Compacted: Story = { args: { autoPlay: false, compacted: true } };

/** The app owns the compacted state and learns about it through `onCompactedChange`. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [compacted, setCompacted] = useState(false);
    return <ContextCompaction {...args} compacted={compacted} onCompactedChange={setCompacted} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    title: "Corrigir o total do carrinho",
    summary: { label: "Resumo da conversa até agora", tokens: 4800 },
    labels: {
      contextUsed: "Contexto usado",
      contextItems: "Itens do contexto",
      usageText: (used, limit) => `${used} de ${limit}`,
      usage: (used, limit) => (
        <>
          {used} de {limit}
        </>
      ),
      left: (left, compactsAt) => `${left} livres${compactsAt !== undefined ? ` · compacta aos ${compactsAt}` : ""}`,
      compactNow: "Compactar agora",
      legend: { you: "Você", agent: "Agente", tool: "Ferramentas", file: "Ficheiros", summary: "Resumo" },
    },
  },
};
