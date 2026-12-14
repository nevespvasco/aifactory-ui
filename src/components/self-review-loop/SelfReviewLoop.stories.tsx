import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SelfReviewLoop } from "./SelfReviewLoop";

const meta = {
  title: "Agents/Self Review Loop",
  component: SelfReviewLoop,
  tags: ["autodocs"],
  args: {
    title: "Self-review",
    subject: "Launch email for Pricing v2",
    writer: { name: "Writer" },
    critic: { name: "Critic" },
    rounds: [
      { critique: "Too long, no price in the subject", score: 58, summary: "wrote the first draft, 182 words" },
      { critique: "Tone too formal for our list", score: 74 },
      { critique: "Clear, on brand, one call to action", score: 91 },
    ],
    passScore: 85,
    autoPlay: true,
    loop: true,
    holdMs: 2400,
    startDelayMs: 1400,
    slots: 5,
    onComplete: fn(),
  },
} satisfies Meta<typeof SelfReviewLoop>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/self-review-loop-dark.mp4`): laps play, then the passed state holds and the loop restarts. */
export const Overview: Story = {};

/** Finished state (first frames of the recording). */
export const Passed: Story = { args: { autoPlay: false } };

export const NotPassed: Story = {
  args: {
    autoPlay: false,
    rounds: [
      { critique: "Too long, no price in the subject", score: 58 },
      { critique: "Tone too formal for our list", score: 74 },
    ],
  },
};

/** Every UI text replaced through `labels` and the text props. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    title: "Autorrevisão",
    subject: "E-mail de lançamento do Pricing v2",
    writer: { name: "Redator" },
    critic: { name: "Crítico" },
    labels: {
      phases: { writing: "A escrever", reviewing: "A rever", revising: "A rever" },
      round: (round, phase) => `Ronda ${round} · ${phase}`,
      passedIn: (n) => `Aprovado em ${n} ${n === 1 ? "ronda" : "rondas"}`,
      below: (passScore, n) => `Abaixo de ${passScore} após ${n} ${n === 1 ? "ronda" : "rondas"}`,
      passed: "Aprovado",
      pass: (passScore) => `Mínimo ${passScore}`,
      writingDraft: (n) => `A escrever o rascunho ${n}`,
      reviewingDraft: (n) => `A rever o rascunho ${n}`,
    },
  },
};

/** The same card mid-run, driven by the labels while playing. */
export const TranslatedRunning: Story = {
  args: {
    ...Translated.args,
    autoPlay: true,
    loop: true,
  },
};
