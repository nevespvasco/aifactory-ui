import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ModelRouter, type ModelRoute, type ModelRouterFallback } from "./ModelRouter";

/* Simplified stand-in glyphs for vendor marks. */
const Burst = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <g stroke="#d97757" strokeWidth="1.5" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <path key={a} d="M8 1.5v13" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </svg>
);
const Knot = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.2">
    {[0, 60, 120].map((a) => (
      <rect key={a} x="4.4" y="1.6" width="7.2" height="12.8" rx="3.6" transform={`rotate(${a} 8 8)`} />
    ))}
  </svg>
);
const Spark = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M8 1c.5 3.6 3.4 6.5 7 7-3.6.5-6.5 3.400-7 7-.5-3.600-3.400-6.500-7-7 3.600-.5 6.500-3.400 7-7Z" fill="#3b7bff" />
  </svg>
);
const Slash = () => (
  <svg viewBox="0 0 16 16" aria-hidden fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
    <circle cx="8" cy="8" r="4.6" />
    <path d="M3 13 13 3" />
  </svg>
);

const routes: ModelRoute[] = [
  { id: "opus", name: "Claude Opus 5.5", icon: <Burst />, color: "#f04438" },
  { id: "gpt", name: "GPT-5.5", icon: <Knot />, color: "#e8b000" },
  { id: "gemini", name: "Gemini 3 Flash", icon: <Spark />, color: "#5fc88a" },
  { id: "grok", name: "Grok 5 Fast", icon: <Slash />, color: "#0190fe" },
];

const meta = {
  title: "AI/Model Router",
  component: ModelRouter,
  tags: ["autodocs"],
  args: {
    title: "Model router",
    environment: "chat-prod",
    routes,
    strategies: [
      {
        id: "cost",
        label: "Cost",
        blendedCost: "$0.0026",
        vsLive: "−44%",
        stats: {
          opus: { share: 6, p95: "2.16 s", price: "$0.0126" },
          gpt: { share: 21, p95: "1.34 s", price: "$0.0048" },
          gemini: { share: 49, p95: "0.64 s", price: "$0.0007" },
          grok: { share: 24, p95: "1.09 s", price: "$0.0019" },
        },
      },
      {
        id: "balanced",
        label: "Balanced",
        blendedCost: "$0.0046",
        stats: {
          opus: { share: 17, p95: "2.16 s", price: "$0.0126" },
          gpt: { share: 42, p95: "1.34 s", price: "$0.0048" },
          gemini: { share: 27, p95: "0.64 s", price: "$0.0007" },
          grok: { share: 14, p95: "1.09 s", price: "$0.0019" },
        },
      },
      {
        id: "quality",
        label: "Quality",
        blendedCost: "$0.0089",
        vsLive: "+92%",
        stats: {
          opus: { share: 58, p95: "2.16 s", price: "$0.0126" },
          gpt: { share: 30, p95: "1.34 s", price: "$0.0048" },
          gemini: { share: 8, p95: "0.64 s", price: "$0.0007" },
          grok: { share: 4, p95: "1.09 s", price: "$0.0019" },
        },
      },
    ],
    defaultStrategy: "balanced",
    defaultFallback: { enabled: true, from: "opus", to: "gpt" },
    status: "Policy v14 · Live on chat-prod",
    animated: true,
    onStrategyChange: fn(),
    onFallbackChange: fn(),
    onDeploy: fn(),
  },
  argTypes: { routes: { control: false } },
} satisfies Meta<typeof ModelRouter>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: the live balanced policy with traffic pulsing along each route. */
export const Overview: Story = {};

export const QualityFirst: Story = { args: { defaultStrategy: "quality" } };

export const FallbackOff: Story = { args: { defaultFallback: { enabled: false, from: "opus", to: "gpt" } } };

export const Still: Story = { args: { animated: false } };

/** The app owns the selected strategy and the fallback rule. */
export const Controlled: Story = {
  render: (args) => {
    const [strategy, setStrategy] = useState("quality");
    const [fallback, setFallback] = useState<ModelRouterFallback>({ enabled: true, from: "gpt", to: "gemini" });
    return <ModelRouter {...args} strategy={strategy} onStrategyChange={setStrategy} fallback={fallback} onFallbackChange={setFallback} />;
  },
};

/** Every UI text replaced through `labels` and the text props. */
export const Translated: Story = {
  args: {
    title: "Roteador de modelos",
    costCaption: "Custo médio",
    costUnit: "/ 1K tokens",
    deployLabel: "Publicar política",
    status: "Política v14 · Ativa em chat-prod",
    labels: {
      routingStrategy: "Estratégia",
      livePolicy: "Política ativa",
      sameAsLive: "Igual à ativa",
      vsLive: "vs ativa",
      revert: "Repor",
      routes: "Rotas",
      share: "Quota",
      p95: "p95",
      pricePer1k: "€ / 1K",
      fallback: "Alternativa",
      fallBackFrom: "Se este modelo falhar",
      fallBackTo: "Tentar de novo em",
      unsavedChanges: "Alterações por guardar",
    },
  },
};
