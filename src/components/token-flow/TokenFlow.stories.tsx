import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Brain, CircleCheck, CircleX, Repeat, Settings, Wrench } from "lucide-react";
import { TokenFlow, type TokenFlowLink, type TokenFlowUnit, type TokenFlowModel, type TokenFlowNode } from "./TokenFlow";
import {
  AvatarMark,
  ClaudeMark,
  DotsMark,
  GeminiMark,
  GitHubMark,
  LinearMark,
  NotionMark,
  OpenAIMark,
  PdfMark,
} from "./story-icons";

const sources: TokenFlowNode[] = [
  { id: "system", label: "System prompt", icon: <Settings />, color: "#b98af0", colorLight: "#a651f1" },
  { id: "you", label: "You", icon: <AvatarMark />, color: "#f06db5", colorLight: "#ee3e9e" },
  { id: "agent", label: "Agent turns", icon: <DotsMark color="#4fb0fe" colorLight="#0190fe" alpha={1} pulse />, color: "#4fb0fe", colorLight: "#0190fe" },
  {
    id: "tools",
    label: "Tool results",
    icon: <Wrench />,
    color: "#4fc3b4",
    colorLight: "#13b3a1",
    badges: [<GitHubMark key="gh" />, <LinearMark key="li" />, <NotionMark key="no" />],
    moreBadges: 6,
  },
  { id: "files", label: "Files", icon: <PdfMark />, color: "#e6c24d", colorLight: "#e9b100" },
  { id: "memory", label: "Memory", icon: <Brain />, color: "#5cc6ee", colorLight: "#15b3f1" },
];

const models: TokenFlowModel[] = [
  { id: "claude", label: "Claude Sonnet 5.5", icon: <ClaudeMark />, pricePer1K: 0.006 },
  { id: "gpt", label: "GPT-5.5", icon: <OpenAIMark />, pricePer1K: 0.005 },
  { id: "gemini", label: "Gemini 3 Flash", icon: <GeminiMark />, pricePer1K: 0.0006 },
];

const outcomes: TokenFlowNode[] = [
  { id: "answer", label: "Answer delivered", icon: <CircleCheck />, color: "#7dcf9f" },
  { id: "retried", label: "Retried", icon: <Repeat />, color: "#f2a15c" },
  { id: "cancelled", label: "Cancelled", icon: <CircleX />, color: "#ff8a7a" },
];

// Source -> Claude ramps are the recording's counting rates (tokens per ms) from the time each starts to the end of the run.
const k = (n: number) => Math.round(n * 1000);
const links: TokenFlowLink[] = [
  { from: "system", to: "claude", tokens: k(25.075), start: 749, end: 5750 },
  { from: "system", to: "gpt", tokens: k(2.0), start: 2900, end: 5750 },
  { from: "system", to: "gemini", tokens: k(0.95), start: 3700, end: 5750 },
  { from: "you", to: "claude", tokens: k(9.005), start: 766, end: 5750, ease: 0.74 },
  { from: "you", to: "gpt", tokens: k(1.0), start: 2900, end: 5600 },
  { from: "you", to: "gemini", tokens: k(0.4), start: 3800, end: 5750 },
  { from: "agent", to: "claude", tokens: k(2.5), start: 2800, end: 5750 },
  { from: "agent", to: "gemini", tokens: k(0.3), start: 3900, end: 5750 },
  { from: "tools", to: "claude", tokens: k(17.072), start: 1834, end: 5750, ease: 1.08 },
  { from: "tools", to: "gpt", tokens: k(3.0), start: 2900, end: 5750 },
  { from: "tools", to: "gemini", tokens: k(1.25), start: 3800, end: 5750 },
  { from: "files", to: "claude", tokens: k(67.269), start: 1802, end: 5750, ease: 1.21 },
  { from: "files", to: "gpt", tokens: k(5.2), start: 2900, end: 5750 },
  { from: "files", to: "gemini", tokens: k(2.7), start: 3800, end: 5750 },
  { from: "memory", to: "claude", tokens: k(56.8), start: 797, end: 5750, ease: 2.12 },
  { from: "memory", to: "gpt", tokens: k(2.3), start: 2900, end: 5750 },
  { from: "memory", to: "gemini", tokens: k(0.65), start: 3800, end: 5750 },
  { from: "claude", to: "retried", tokens: k(8.0), start: 3850, end: 5750 },
  { from: "gpt", to: "retried", tokens: k(4.1), start: 4300, end: 5750 },
];

const meta = {
  title: "Charts/Token Flow",
  component: TokenFlow,
  tags: ["autodocs"],
  args: {
    title: "Answer a refund question",
    icon: <DotsMark color="#4d8dff" colorLight="#146ce3" pulse />,
    sources,
    models,
    outcomes,
    links,
    lastRunTokens: 381000,
    lastRunCost: 1.82,
    autoPlay: true,
    defaultUnit: "tokens",
    onUnitChange: fn(),
  },
  argTypes: {
    progress: { control: { type: "range", min: 0, max: 1, step: 0.01 } },
    defaultUnit: { control: "inline-radio", options: ["tokens", "cost"] },
    unit: { control: "inline-radio", options: ["tokens", "cost"] },
    icon: { control: false },
    sources: { control: false },
    models: { control: false },
    outcomes: { control: false },
    links: { control: false },
  },
} satisfies Meta<typeof TokenFlow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/token-flow-dark.mp4`): the run fills from zero. */
export const Overview: Story = {};

/** The finished run. */
export const Completed: Story = { args: { progress: 1 } };

/** Half-way through the run, before any retries. */
export const InProgress: Story = { args: { progress: 0.5 } };

/** Headline and ribbon weights in dollars. */
export const CostView: Story = { args: { progress: 1, defaultUnit: "cost" } };

/** The app owns the unit. */
export const Controlled: Story = {
  args: { progress: 1 },
  render: function Render(args) {
    const [unit, setUnit] = useState<TokenFlowUnit>("tokens");
    return (
      <div className="flex max-w-full flex-col items-start gap-3">
        <TokenFlow {...args} unit={unit} onUnitChange={(u) => { setUnit(u); args.onUnitChange?.(u); }} />
        <button type="button" className="rounded-md bg-[#2a2a2c] px-3 py-1 text-[13px] text-fg" onClick={() => setUnit(unit === "tokens" ? "cost" : "tokens")}>
          Switch to {unit === "tokens" ? "cost" : "tokens"}
        </button>
      </div>
    );
  },
};

/** Every UI text replaced through `labels`, money in euros formatted for Portuguese. */
export const Translated: Story = {
  args: {
    progress: 1,
    title: "Responder a uma pergunta de reembolso",
    currency: "EUR",
    locale: "pt-PT",
    tokensLabel: "Tokens",
    labels: {
      unit: "Mostrar",
      costToggle: "Custo em euros",
      spent: "gastos",
      tokens: "tokens",
      tokensCount: (count) => `${count} tokens`,
      lastRun: "Última execução",
      cardSummary: (name, tokens, cost, _share, _suffix, shown) => (shown ? `${name} ${shown.join(" ")}` : `${name}: ${tokens} tokens, ${cost}`),
      shareOfAll: (percent) => `${percent} do total`,
      pricePer1K: (price) => `${price} / 1K`,
    },
  },
};
