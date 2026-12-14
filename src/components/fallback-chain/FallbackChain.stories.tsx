import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { FallbackChain, type FallbackTarget } from "./FallbackChain";
import {
  AwsMark,
  AzureMark,
  ClaudeMark,
  GeminiMark,
  GoogleCloudMark,
  GrokMark,
  HubSpotMark,
  OpenAIMark,
  SlackMark,
  XaiMark,
} from "./story-icons";

/** The reference's chain: Claude is rate limited after 1.6s, GPT-6 is still running at the end. */
const targets: FallbackTarget[] = [
  {
    id: "claude",
    model: "Claude Opus 5.5",
    provider: "AWS Bedrock",
    region: "us-east-1",
    price: "$15 / $75 per 1M",
    icon: <ClaudeMark size={14} />,
    providerIcon: <AwsMark size={16} />,
    durationMs: 1600,
    outcome: "fail",
    error: "Rate limited · 429",
    costPerSecond: 0,
  },
  {
    id: "gpt",
    model: "GPT-6",
    provider: "Azure OpenAI",
    region: "eastus2",
    price: "$2 / $8 per 1M",
    icon: <OpenAIMark size={14} />,
    providerIcon: <AzureMark size={16} />,
    durationMs: 4400,
    costPerSecond: 0.00013,
  },
  {
    id: "gemini",
    model: "Gemini 3.8 Pro",
    provider: "Google Vertex",
    region: "europe-west4",
    price: "$1.25 / $5 per 1M",
    icon: <GeminiMark size={14} />,
    providerIcon: <GoogleCloudMark size={16} />,
    durationMs: 2200,
    costPerSecond: 0.0001,
  },
  {
    id: "grok",
    model: "Grok 4",
    provider: "xAI",
    region: "us-west",
    price: "$3 / $15 per 1M",
    icon: <GrokMark size={14} />,
    providerIcon: <XaiMark size={16} />,
    durationMs: 1800,
    costPerSecond: 0.00008,
  },
];

const requestDetails = {
  icon: <HubSpotMark size={16} />,
  title: "HubSpot · Ticket #4821",
  subtitle: "openrouter/auto",
  prompt: "Summarize this ticket for the on-call engineer: what broke, who's affected and what the customer already tried.",
  details: [
    { label: "Input", value: "1,284 tokens" },
    { label: "Order", value: "Cheapest first, 5s each" },
  ],
};

const responseDetails = { icon: <SlackMark size={16} />, title: "Slack · #support-escalations" };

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
    requestDetails,
    responseDetails,
    autoPlay: true,
    startDelay: 500,
    tickMs: 100,
    timeoutMs: 5000,
    onOpenNodeChange: fn(),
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

/** Mirrors the reference: attempt 1 starts 500 ms after mount, the clock ticks every 100 ms. Hover, focus or click a node for its details. */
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
          Falharam todas as <b className="mx-[2.75px] font-medium text-white/90">{total}</b>
        </>
      ),
      attempt: (current, total, answered) => (
        <>
          {answered ? "Respondeu na tentativa" : "Tentativa"} <b className="mx-[2.75px] font-medium text-white/90">{current}</b> de {total}
        </>
      ),
      elapsed: "Tempo até agora",
      cost: "Custo até agora",
      seconds: "s",
      trying: "A tentar…",
      answered: "Respondeu",
      next: "A seguir",
      skipped: "Desnecessário",
      failed: "Falhou",
      timeUsed: (model) => `${model}: tempo usado`,
      attemptStatus: (attempt, status) => `Tentativa ${attempt}: ${status}`,
      via: (model) => `via ${model}`,
      noResponse: "Sem resposta",
      responseWaiting: "A aguardar…",
      pill: (status) =>
        status === "trying" ? "A tentar" : status === "failed" ? "Falhou" : status === "answered" ? "Respondeu" : status === "skipped" ? "Ignorado" : "A aguardar",
      responsePill: (phase) => (phase === "answered" ? "Entregue" : phase === "exhausted" ? "Falhou" : "Pendente"),
      delivery: (phase, model) =>
        phase === "answered" ? `Respondido por ${model}` : phase === "exhausted" ? "Todos os destinos falharam" : "À espera de resposta",
      model: "Modelo",
      time: "Tempo",
      upTo: (d) => `até ${d}`,
      price: "Preço",
      triedSoFar: "Tentados até agora",
      totalTime: "Tempo total",
      totalCost: "Custo total",
      attempts: "Tentativas",
      ofTotal: (count, total) => `${count} de ${total}`,
    },
  },
};
