import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { InlineDiff, type DiffDecision, type DiffSegment } from "./InlineDiff";

const segments: DiffSegment[] = [
  "Hi everyone, ",
  { id: "intro", del: "we are very excited to announce that " },
  "the new dashboard is now ",
  { id: "live", del: "available", ins: "live" },
  " for all users. It loads ",
  { id: "speed", del: "a lot faster than before", ins: "twice as fast" },
  ", and you can now export any report to CSV ",
  { id: "click", del: "with just a single", ins: "in one" },
  " click. Let us know what you think!",
];

const meta = {
  title: "AI/Inline Diff",
  component: InlineDiff,
  tags: ["autodocs"],
  args: {
    segments,
    title: "Suggested by AI · Make it shorter",
    onResolve: fn(),
    onAcceptAll: fn(),
    onRejectAll: fn(),
    onDecisionsChange: fn(),
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof InlineDiff>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/inline-diff-dark.mp4`): the first suggestion is reviewed and accepted, the rest wait for you. */
export const Overview: Story = { args: { autoPlay: ["accept"], autoPlayDelay: [900, 270], autoPlayHold: 1212 } };

/** No script: hover, click or tab to a suggestion, then press Y / N. */
export const Interactive: Story = {};

/** The app owns the decisions: it applies each one itself and `autoPlay` stays off. */
export const Controlled: Story = {
  render: (args) => {
    const [decisions, setDecisions] = useState<Record<string, DiffDecision>>({ live: "accept" });
    return <InlineDiff {...args} decisions={decisions} onDecisionsChange={setDecisions} />;
  },
};

export const Translated: Story = {
  args: {
    segments: [
      "Olá a todos, ",
      { id: "intro", del: "temos muito gosto em anunciar que " },
      "o novo painel já está ",
      { id: "live", del: "disponível", ins: "ativo" },
      " para todos os utilizadores.",
    ],
    title: "Sugerido pela IA · Torne mais curto",
    labels: {
      suggestionHint: "Sugestão. Prima Y para aceitar, N para rejeitar.",
      suggestionActions: "Rever sugestão",
      accept: "Aceitar",
      reject: "Rejeitar",
      noun: ["sugestão", "sugestões"],
      previous: "Sugestão anterior",
      next: "Sugestão seguinte",
      rejectAll: "Rejeitar tudo",
      acceptAll: "Aceitar tudo",
    },
  },
};
