import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { FallbackChain, type FallbackTarget } from "./FallbackChain";
import { ClaudeMark, GeminiMark, GrokMark, OpenAIMark } from "./story-icons";

/** The recording's chain: Claude is rate limited after 1.6s, GPT-6 is still running at the end. */
const targets: FallbackTarget[] = [
  {
    id: "claude",
    model: "Claude Opus 5.5",
    provider: "AWS Bedrock",
    icon: <ClaudeMark size={15} />,
    durationMs: 1600,
    outcome: "fail",
    error: "Rate limited · 429",
    costPerSecond: 0,
  },
  { id: "gpt", model: "GPT-6", provider: "Azure OpenAI", icon: <OpenAIMark size={15} />, durationMs: 4400, costPerSecond: 0.00013 },
  { id: "gemini", model: "Gemini 3.8 Pro", provider: "Google Vertex", icon: <GeminiMark size={13} />, durationMs: 2200, costPerSecond: 0.0001 },
  { id: "grok", model: "Grok 4", provider: "xAI", icon: <GrokMark size={14} />, durationMs: 1800, costPerSecond: 0.00008 },
];

const meta = {
  title: "Agents/Fallback Chain",
  component: FallbackChain,
  tags: ["autodocs"],
  args: {
    title: "Summarize support ticket",
    targets,
    route: "openrouter/auto",
    requestLabel: "Request",
    responseLabel: "Response",
    autoPlay: true,
    startDelay: 800,
    timeoutMs: 5200,
    onAttemptChange: fn(),
    onComplete: fn(),
  },
  argTypes: {
    targets: { control: false },
    timeMs: { control: { type: "number", step: 100 } },
  },
} satisfies Meta<typeof FallbackChain>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/fallback-chain-dark.mp4`). */
export const Overview: Story = {};

/** Before the first attempt starts. */
export const Idle: Story = { args: { autoPlay: false } };

/** Frozen mid-failover: the primary was rate limited, the second target is in flight. */
export const FailingOver: Story = { args: { timeMs: 2500 } };

/** The second target answered; the rest were not needed. */
export const Answered: Story = { args: { timeMs: 7000 } };

/** Every target failed or timed out. */
export const Exhausted: Story = {
  args: {
    timeMs: 20000,
    targets: targets.map((t, i) =>
      i === 0 ? t : { ...t, outcome: "fail" as const, error: i === 2 ? "Overloaded · 529" : "Server error · 500" },
    ),
  },
};

/** The app owns the clock (here a plain state; wire it to a slider or a live run). */
export const Controlled: Story = {
  render: (args) => {
    const [timeMs, setTimeMs] = useState(2500);
    return (
      <div className="flex flex-col gap-3">
        <input
          type="range"
          min={0}
          max={9000}
          step={100}
          value={timeMs}
          aria-label="Clock"
          onChange={(e) => setTimeMs(Number(e.target.value))}
          className="w-64"
        />
        <FallbackChain {...args} timeMs={timeMs} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`, the label props and the money through `locale` / `currency`. */
export const Translated: Story = {
  args: {
    title: "Resumir pedido de suporte",
    timeMs: 7000,
    requestLabel: "Pedido",
    responseLabel: "Resposta",
    timeoutError: "Tempo esgotado",
    locale: "pt-PT",
    currency: "EUR",
    labels: {
      chain: (title) => `${title}: cadeia de recurso`,
      fallbackOrder: "Ordem de recurso",
      waiting: "A aguardar",
      allFailed: (total) => (
        <>
          Falharam todas as <span className="font-medium text-fg">{total}</span>
        </>
      ),
      attempt: (current, total, answered) => (
        <>
          {answered ? "Respondeu na tentativa" : "Tentativa"}{" "}
          <span className="mx-[0.125rem] font-medium text-fg">{current}</span> de {total}
        </>
      ),
      elapsed: "Decorrido",
      cost: "Custo ",
      seconds: "s",
      trying: "A tentar...",
      answered: "Respondeu",
      next: "A seguir",
      skipped: "Desnecessário",
      failed: "Falhou",
      timeUsed: (model) => `${model}: tempo usado`,
      attemptStatus: (attempt, status) => `Tentativa ${attempt}: ${status}`,
      via: (model) => `via ${model}`,
      noResponse: "Sem resposta",
      responseWaiting: "A aguardar...",
    },
  },
};
