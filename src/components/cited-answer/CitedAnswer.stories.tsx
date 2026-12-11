import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CitedAnswer, type CitedSource } from "./CitedAnswer";

const sources: CitedSource[] = [
  {
    id: "tokenwise",
    name: "Tokenwise",
    tone: "neutral",
    domain: "tokenwise.dev",
    date: "Jun 14, 2026",
    title: "Prompt caching, explained: what gets reused and when",
    quote: [
      { text: "The provider stores the " },
      { text: "processed prefix of your prompt", highlight: true },
      { text: " and reuses it on the next call, which on long prompts can " },
      { text: "cut time to first token by up to 80%", highlight: true },
      { text: "." },
    ],
  },
  {
    id: "latency",
    name: "Latency Notes",
    tone: "green",
    domain: "latencynotes.io",
    date: "Aug 2, 2026",
    title: "Designing cache-friendly prompts",
    quote: [
      { text: "Keep the stable part – system prompt, tool definitions, long documents – " },
      { text: "at the very start", highlight: true },
      { text: ", and put " },
      { text: "anything that changes per request after it", highlight: true },
      { text: ". A single changed character early on " },
      { text: "invalidates everything behind it", highlight: true },
      { text: "." },
    ],
  },
  {
    id: "weekly",
    name: "Inference Weekly",
    tone: "green",
    domain: "inferenceweekly.com",
    date: "Jul 21, 2026",
    title: "Semantic caches in production",
    quote: [
      { text: "Close matches were " },
      { text: "served from the cache in about 40 ms", highlight: true },
      { text: ", covering nearly a third of FAQ-style traffic." },
    ],
  },
];

const meta = {
  title: "AI/Cited Answer",
  component: CitedAnswer,
  tags: ["autodocs"],
  args: {
    summary: "3 sources · 12 pages read",
    sources,
    paragraphs: [
      [
        { text: "The biggest win is prompt caching: the provider reuses the processed start of your prompt, so a long system prompt isn't recomputed on every call.", sources: ["tokenwise"] },
        { text: "On prompts over 10K tokens that can cut time to first token by up to 80%.", sources: ["tokenwise"] },
        { text: "It only works while that start stays identical, so put the system prompt, tools and long documents first and anything that changes per request last.", sources: ["latency", "tokenwise"] },
      ],
      [
        { text: "For repeated questions, add a semantic cache in front of the model: close matches get a stored answer in about 40 ms,", sources: ["weekly"] },
        { text: "which covered nearly a third of FAQ-style traffic in one production setup.", sources: ["weekly"] },
        { text: "Stream the rest, so people see the first words while the answer is still being written." },
      ],
    ],
    followUpLabel: "Follow up",
    onSelectedChange: fn(),
    onFollowUp: fn(),
    onCopyQuote: fn(),
    onOpenSource: fn(),
  },
} satisfies Meta<typeof CitedAnswer>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/cited-answer-dark.mp4`): hover a source to trace it, click to open its quote. */
export const Overview: Story = {};

/** The state at the end of the recording: second source opened. */
export const SourceOpen: Story = { args: { defaultSelected: "latency" } };

/** The app owns which source is open. */
export const Controlled: Story = {
  render: (args) => {
    const [selected, setSelected] = useState<string | null>("weekly");
    return (
      <CitedAnswer
        {...args}
        selected={selected}
        onSelectedChange={(id) => {
          setSelected(id);
          args.onSelectedChange?.(id);
        }}
      />
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    summary: "3 fontes · 12 páginas lidas",
    followUpLabel: "Perguntar mais",
    defaultSelected: "latency",
    labels: {
      sources: "Fontes",
      source: (position, name) => `Fonte ${position}: ${name}`,
      sourcePanel: (name, title) => `${name}: ${title}`,
      closeSource: "Fechar fonte",
      openSource: "Abrir fonte",
      copyQuote: "Copiar citação",
      copied: "Copiado",
      quoteFrom: "Citação de ",
      backed: (backed, total) => (
        <>
          {backed} de {total} frases com fonte
        </>
      ),
    },
  },
};
