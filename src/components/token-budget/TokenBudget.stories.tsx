import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Database } from "lucide-react";
import { TokenBudget, type TokenBudgetModel, type TokenBudgetRun } from "./TokenBudget";

const models: TokenBudgetModel[] = [
  { id: "opus", label: "Opus 5.5", color: "#6fd398", lightColor: "#5fc88a" },
  { id: "gpt", label: "GPT-5", color: "#3cc2f4", lightColor: "#14b3f0" },
  { id: "gemini", label: "Gemini Pro", color: "#b77cf5", lightColor: "#a651f0" },
  { id: "haiku", label: "Haiku 5.5", color: "#f0c23a", lightColor: "#e8b000" },
];

const seq: [string, number][] = [
  ["gemini", 160], ["opus", 153], ["opus", 172], ["opus", 150], ["gpt", 186], ["haiku", 64], ["haiku", 94], ["opus", 181],
  ["opus", 144], ["haiku", 58], ["haiku", 114], ["opus", 211], ["opus", 217], ["opus", 308], ["gpt", 168], ["opus", 200],
  ["haiku", 131], ["gpt", 161], ["gpt", 136], ["gpt", 119], ["opus", 197], ["opus", 158], ["opus", 153], ["haiku", 100],
  ["opus", 211], ["opus", 164],
];
const runs: TokenBudgetRun[] = seq.map(([model, k], i) => ({ id: `r${i}`, model, tokens: Math.round(k * 1045), label: `Run #${1186 + i}` }));
const incoming: TokenBudgetRun[] = (
  [["opus", 212.4], ["opus", 172], ["gpt", 150], ["opus", 190], ["haiku", 88], ["opus", 228], ["gemini", 142], ["opus", 176]] as [string, number][]
).map(([model, k], i) => ({ id: `n${i}`, model, tokens: Math.round(k * 1045), label: `Run #${1212 + i}` }));

const meta = {
  title: "Charts/Token Budget",
  component: TokenBudget,
  tags: ["autodocs"],
  args: {
    title: "Research agent tokens",
    icon: <Database />,
    limit: 250_000,
    models,
    runs,
    incoming,
    live: true,
    interval: 2200,
    maxBars: 26,
    actionLabel: "Open",
    onAction: fn(),
  },
  argTypes: { icon: { control: false }, models: { control: false }, runs: { control: false }, incoming: { control: false } },
} satisfies Meta<typeof TokenBudget>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/token-budget-dark.mp4`). */
export const Overview: Story = {};

export const Static: Story = { args: { live: false } };

export const WithinBudget: Story = {
  args: { live: false, runs: runs.map((r) => ({ ...r, tokens: Math.min(r.tokens, 230_000) })) },
};

export const Disabled: Story = { args: { live: false, disabled: true } };

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    live: false,
    title: "Tokens do agente de pesquisa",
    actionLabel: "Abrir",
    labels: {
      avgPerRun: "média / execução",
      limit: "Limite",
      withinBudget: "Dentro do orçamento",
      overBudget: (count) => `${count} acima do orçamento`,
      summary: ({ runs, over }) => `Tokens por execução, ${runs} execuções, ${over} acima do limite – as setas mostram cada uma`,
      run: (position) => `Execução n.º ${position}`,
      tokens: "Tokens",
    },
  },
};
