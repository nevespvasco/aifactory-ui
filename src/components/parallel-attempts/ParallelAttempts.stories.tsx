import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ParallelAttempts, type ParallelAttempt } from "./ParallelAttempts";
import { ClaudeGlyph, GeminiGlyph, OpenAIGlyph } from "./story-icons";

const attempts: ParallelAttempt[] = [
  {
    id: "opus",
    model: "Opus 5.5",
    icon: <ClaudeGlyph />,
    approach: "Add a retry with backoff",
    progress: 4,
    cost: 0.0125,
    speed: 10.55,
    costPerPercent: 0.003125,
    steps: [
      { from: 0, label: "Reading checkout.spec.ts" },
      { from: 20, label: "Writing the retry" },
      { from: 45, label: "Running tests", total: 20, until: 103 },
    ],
    outcome: { at: 100, status: "succeeded", label: "Passed", message: "20 of 20 runs passed", elapsed: "2m 31s" },
  },
  {
    id: "gpt",
    model: "GPT-6 Sol",
    icon: <OpenAIGlyph className="text-white" />,
    approach: "Mock the payment API",
    progress: 5,
    cost: 0.013,
    speed: 13.1,
    costPerPercent: 0.0027,
    steps: [
      { from: 0, label: "Reading payment.ts" },
      { from: 25, label: "Writing the mock" },
      { from: 48.5, label: "Running tests", total: 20, until: 99.3 },
    ],
    outcome: { at: 100, status: "succeeded", label: "Passed", message: "20 of 20 runs passed", elapsed: "2m 02s" },
  },
  {
    id: "gemini",
    model: "Gemini 3.8 Pro",
    icon: <GeminiGlyph />,
    approach: "Wait for the network to settle",
    progress: 3,
    cost: 0.0095,
    speed: 10.1,
    costPerPercent: 0.00293,
    steps: [
      { from: 0, label: "Reading checkout.spec.ts" },
      { from: 20, label: "Adding the waits" },
      { from: 33.9, label: "Running tests", total: 20, until: 60.9 },
    ],
    outcome: { at: 61, status: "failed", label: "Failed", message: "Still flaky – 3 of 20 runs failed", elapsed: "1m 44s" },
  },
];

const meta = {
  title: "Agents/Parallel Attempts",
  component: ParallelAttempts,
  tags: ["autodocs"],
  args: {
    title: "Best of 3",
    task: "Fix the flaky checkout test",
    attempts,
    autoPlay: true,
    animateIn: true,
    onSelectedIdChange: fn(),
    onAttemptSettle: fn(),
  },
  argTypes: { icon: { control: false }, attempts: { control: "object" } },
} satisfies Meta<typeof ParallelAttempts>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/parallel-attempts-dark.mp4`). */
export const Overview: Story = {};

/** A frozen mid-run snapshot (no auto-play). */
export const Running: Story = {
  args: {
    autoPlay: false,
    attempts: attempts.map((a, i) => ({ ...a, progress: [41, 51, 38][i], cost: [0.13, 0.14, 0.11][i] })),
  },
};

/** One attempt has failed while the others keep going. */
export const OneFailed: Story = {
  args: {
    autoPlay: false,
    attempts: attempts.map((a, i) => ({ ...a, progress: [68, 84, 61][i], cost: [0.21, 0.23, 0.18][i] })),
  },
};

/** All attempts settled. */
export const Settled: Story = {
  args: {
    autoPlay: false,
    attempts: attempts.map((a, i) => ({ ...a, progress: [100, 100, 61][i], cost: [0.31, 0.27, 0.18][i] })),
  },
};

/** Portuguese copy and euro spend with Portuguese number formats. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    title: "Melhor de 3",
    task: "Corrigir o teste instável do checkout",
    attempts: attempts.map((a, i) => ({ ...a, progress: [100, 100, 61][i], cost: [0.31, 0.27, 0.18][i] })),
    currency: "EUR",
    locale: "pt-PT",
    labels: {
      attemptProgress: "Progresso da tentativa",
      doneOf: (done, total) => (
        <>
          {done} de {total} concluídas
        </>
      ),
    },
  },
};
