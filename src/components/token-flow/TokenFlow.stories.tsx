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
  { id: "system", label: "System prompt", icon: <Settings />, color: "#9d76c5", bar: 0.55 },
  { id: "you", label: "You", icon: <AvatarMark />, color: "#c56298", bar: 0.3 },
  { id: "agent", label: "Agent turns", icon: <DotsMark />, color: "#4f93d8" },
  {
    id: "tools",
    label: "Tool results",
    icon: <Wrench />,
    color: "#4fb39c",
    badges: [<GitHubMark key="gh" />, <LinearMark key="li" />, <NotionMark key="no" />],
    moreBadges: 6,
  },
  { id: "files", label: "Files", icon: <PdfMark />, color: "#c4ad4c" },
  { id: "memory", label: "Memory", icon: <Brain />, color: "#53a3be", bar: 0.14 },
];

const models: TokenFlowModel[] = [
  { id: "claude", label: "Claude Sonnet 5.5", icon: <ClaudeMark />, pricePer1K: 0.006, bar: 0.97, barRamp: [0.55, 0.62] },
  { id: "gpt", label: "GPT-5.5", icon: <OpenAIMark />, pricePer1K: 0.005, bar: 0.97, barRamp: [0.3, 0.5] },
  { id: "gemini", label: "Gemini 3 Flash", icon: <GeminiMark />, pricePer1K: 0.0006 },
];

const outcomes: TokenFlowNode[] = [
  { id: "answer", label: "Answer delivered", icon: <CircleCheck />, color: "#7fcf9b" },
  { id: "retried", label: "Retried", icon: <Repeat />, color: "#e2a15c" },
  { id: "cancelled", label: "Cancelled", icon: <CircleX />, color: "#e6918a" },
];

// Values are tuned within display rounding so the recording's headline figures (90.5K / $0.19 / 116K) all hold.
const k = (n: number) => Math.round(n * 1000);
const links: TokenFlowLink[] = [
  { from: "system", to: "claude", tokens: k(10.399), start: 400, end: 3000 },
  { from: "system", to: "gpt", tokens: k(2.0), start: 2700, end: 5750 },
  { from: "system", to: "gemini", tokens: k(0.95), start: 3700, end: 5750 },
  { from: "you", to: "claude", tokens: k(4.449), start: 400, end: 2600 },
  { from: "you", to: "gpt", tokens: k(1.0), start: 2700, end: 5600 },
  { from: "you", to: "gemini", tokens: k(0.4), start: 3800, end: 5750 },
  { from: "agent", to: "claude", tokens: k(2.249), start: 2600, end: 5750 },
  { from: "agent", to: "gpt", tokens: k(0.5), start: 2900, end: 5750 },
  { from: "tools", to: "claude", tokens: k(31.099), start: 1700, end: 5750 },
  { from: "tools", to: "gpt", tokens: k(6.6), start: 2800, end: 5750 },
  { from: "tools", to: "gemini", tokens: k(3.25), start: 3800, end: 5750 },
  { from: "files", to: "claude", tokens: k(27.85), start: 1600, end: 5750 },
  { from: "files", to: "gpt", tokens: k(5.2), start: 2800, end: 5750 },
  { from: "files", to: "gemini", tokens: k(2.699), start: 3800, end: 5750 },
  { from: "memory", to: "claude", tokens: k(14.499), start: 1000, end: 5000 },
  { from: "memory", to: "gpt", tokens: k(2.3), start: 2800, end: 5750 },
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
    icon: <DotsMark />,
    sources,
    models,
    outcomes,
    links,
    lastRunTokens: 381000,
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
      unit: "Unidade",
      tokens: "tokens",
      tokensCount: (count) => `${count} tokens`,
      lastRun: "Última execução",
      cardSummary: (name, tokens, cost) => `${name}: ${tokens} tokens, ${cost}`,
      shareOfAll: (percent) => `${percent} do total`,
      pricePer1K: (price) => `${price} / 1K`,
    },
  },
};
