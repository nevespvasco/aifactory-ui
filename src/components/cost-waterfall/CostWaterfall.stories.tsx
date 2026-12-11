import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Globe, Search } from "lucide-react";
import { CostWaterfall, type CostStep, type CostWaterfallMode } from "./CostWaterfall";

/* Simplified stand-ins for the model vendor marks in the recording. */
const Burst = () => (
  <svg viewBox="0 0 12 12" stroke="#d97757" strokeWidth="1.3" strokeLinecap="round">
    {[0, 30, 60, 90, 120, 150].map((r) => (
      <path key={r} d="M6 1v10" transform={`rotate(${r} 6 6)`} />
    ))}
  </svg>
);
const Star4 = () => (
  <svg viewBox="0 0 12 12">
    <path d="M6 .5C6.4 3.6 8.4 5.6 11.5 6 8.4 6.4 6.4 8.4 6 11.5 5.6 8.4 3.6 6.4.5 6 3.6 5.6 5.6 3.6 6 .5z" fill="#3b7df5" />
  </svg>
);
const teal = "text-[#4dc4b0]";

const steps: CostStep[] = [
  { id: "plan", name: "Plan the report", detail: "Opus 5.5", kind: "llm", icon: <Burst />, tokensIn: 4100, tokensOut: 960, cost: 0.04, duration: 3000 },
  {
    id: "research", name: "Researcher", detail: "Gemini 3.8 Flash", kind: "agent", icon: <Star4 />, duration: 8500,
    children: [
      { id: "s1", name: "web_search", detail: "API prices 2026", kind: "tool", icon: <Search className={teal} />, cost: 0.01, duration: 1300 },
      { id: "s2", name: "web_search", detail: "cache discounts", kind: "tool", icon: <Search className={teal} />, cost: 0.01, duration: 1100 },
      { id: "f1", name: "fetch_pages", detail: "9 pages", kind: "tool", icon: <Globe className="text-[#4c8df5]" />, duration: 2100 },
      { id: "sum", name: "Summarize sources", detail: "Gemini 3.8 Flash", kind: "llm", icon: <Star4 />, tokensIn: 38400, tokensOut: 1300, cost: 0.01, duration: 3600 },
    ],
  },
  { id: "write", name: "Write the report", detail: "Opus 5.5", kind: "llm", icon: <Burst />, tokensIn: 21800, tokensOut: 4400, cost: 0.24, duration: 6200 },
];

const meta = {
  title: "Agents/Cost Waterfall",
  component: CostWaterfall,
  tags: ["autodocs"],
  args: { title: "Run cost", subtitle: "Report on LLM API prices in 2026", steps, autoPlay: true, onModeChange: fn(), onToggleStep: fn() },
  argTypes: { mode: { control: "inline-radio", options: [undefined, "cost", "tokens"] }, icon: { control: false } },
} satisfies Meta<typeof CostWaterfall>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/cost-waterfall-dark.mp4`). */
export const Overview: Story = {};
export const Finished: Story = { args: { autoPlay: false } };
export const Tokens: Story = { args: { autoPlay: false, defaultMode: "tokens" } };
export const Waiting: Story = { args: { steps: [], autoPlay: false, live: true } };

/** The app owns the metric and can switch it from outside. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [mode, setMode] = useState<CostWaterfallMode>("tokens");
    return (
      <div className="flex flex-col gap-3">
        <button type="button" className="w-fit rounded-md bg-raised px-3 py-1 text-[0.8125rem] text-fg" onClick={() => setMode("cost")}>
          Show cost
        </button>
        <CostWaterfall {...args} mode={mode} onModeChange={setMode} />
      </div>
    );
  },
};

/** Every UI text, money, tokens and time replaced. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    title: "Custo da execução",
    subtitle: "Relatório sobre preços de APIs de LLM em 2026",
    emptyLabel: "A aguardar o primeiro passo…",
    currency: "EUR",
    locale: "pt-PT",
    formatTokens: (n) => (n < 1000 ? String(Math.round(n)) : `${(n / 1000).toFixed(1).replace(".", ",")} mil`),
    formatDuration: (ms) => `${(ms / 1000).toFixed(1).replace(".", ",")} s`,
    labels: {
      running: "A executar",
      metric: "Métrica",
      modes: { cost: "custo", tokens: "tokens" },
      live: "Em direto",
      done: "Concluído",
      top: "TOP",
      expand: (name) => `Expandir ${name}`,
      collapse: (name) => `Recolher ${name}`,
      totalCost: "Custo total",
      totalTokens: "Total de tokens",
      mostExpensive: "Mais caro",
      tokensIn: "ent.",
      tokensOut: "saída",
      columns: { step: "Passo", in: "Ent.", out: "Saída", cost: "Custo", time: "Tempo" },
    },
  },
};
