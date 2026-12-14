import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { JudgeBracket, type JudgeEntrant, type JudgeMatchResult } from "./JudgeBracket";
import { ClaudeGlyph, GeminiGlyph, GrokGlyph, OpenAIGlyph } from "./story-icons";

const entrants: JudgeEntrant[] = [
  {
    id: "idempotency",
    name: "Idempotency key",
    icon: <ClaudeGlyph />,
    meta: "Sonnet · +18 −4 · 3 files · 42/42 tests",
    summary:
      "Sends one idempotency key per checkout, so Stripe returns the first charge on a retry instead of making a second.",
    snippet: "stripe.paymentIntents.create(params, { idempotencyKey: checkout.id })",
  },
  {
    id: "retry-guard",
    name: "Retry guard",
    icon: <OpenAIGlyph />,
    meta: "GPT-5 · +9 −1 · 1 file · 41/42 tests",
    summary: "Skips the retry when the first request is still pending.",
    snippet: "if (pending.has(checkout.id)) return pending.get(checkout.id)",
    fails: "webhook arrives before the client retry",
  },
  {
    id: "row-lock",
    name: "Row lock",
    icon: <GeminiGlyph />,
    meta: "Gemini · +31 −6 · 4 files · 42/42 tests",
    summary: "Takes a row lock on the order before charging, so two requests can't charge the same order.",
    snippet: "SELECT … FROM orders WHERE id = $1 FOR UPDATE",
  },
  {
    id: "no-retries",
    name: "No retries",
    icon: <GrokGlyph />,
    meta: "Grok · +2 −14 · 2 files · 39/42 tests",
    summary: "Turns off automatic retries for payment requests.",
    snippet: "maxNetworkRetries: 0",
    fails: "3 tests for flaky networks",
  },
  {
    id: "webhook-dedupe",
    name: "Webhook dedupe",
    icon: <ClaudeGlyph />,
    meta: "Sonnet · +24 −3 · 2 files · 42/42 tests",
    summary:
      "Stores every Stripe event id it has handled and ignores repeats, so a replayed webhook can't fulfil an order twice.",
    snippet: "if (await seen(event.id)) return 200",
  },
  {
    id: "state-machine",
    name: "State machine",
    icon: <OpenAIGlyph />,
    meta: "GPT-5 · +112 −40 · 7 files · 42/42 tests",
    summary:
      "Rewrites checkout as a state machine – pending, charged, fulfilled – and only charges from pending. Thorough, but touches seven files and the order model.",
  },
  {
    id: "button-debounce",
    name: "Button debounce",
    icon: <GeminiGlyph />,
    meta: "Gemini · +6 −0 · 1 file · 40/42 tests",
    summary: "Disables the Pay button for 3 seconds after a click.",
    fails: "server-side retries still charge twice",
  },
  {
    id: "refund-later",
    name: "Refund later",
    icon: <GrokGlyph />,
    meta: "Grok · +38 −0 · 2 files · 42/42 tests",
    summary: "A nightly job finds double charges and refunds the second one.",
    snippet: "Customers still see two charges until the next morning.",
  },
];

const results: JudgeMatchResult[] = [
  { scores: [9.1, 6.2] },
  { scores: [8.3, 4.1] },
  { scores: [7.4, 8.0] },
  { scores: [5.2, 3.6] },
  { scores: [8.8, 7.9] },
  { scores: [8.1, 5.4] },
  { scores: [9.0, 8.4] },
];

const meta = {
  title: "Agents/Judge Bracket",
  component: JudgeBracket,
  tags: ["autodocs"],
  args: {
    title: "Judge",
    task: "Fix: customers charged twice when a payment is retried",
    judge: "Claude Opus",
    entrants,
    results,
    autoPlay: true,
    initialDecided: 0,
    startDelay: 1800,
    matchDuration: 1820,
    onDecide: fn(),
    onSelectMatch: fn(),
    onDecidedChange: fn(),
    onJudgingChange: fn(),
    onSelectedMatchChange: fn(),
  },
  argTypes: {
    entrants: { control: false },
    results: { control: false },
    initialDecided: { control: { type: "range", min: 0, max: 7, step: 1 } },
  },
} satisfies Meta<typeof JudgeBracket>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/judge-bracket-dark.mp4`). */
export const Overview: Story = {};

/** Two quarterfinals decided, the third being compared (paused). */
export const Judging: Story = { args: { initialDecided: 2, autoPlay: false } };

/** Bracket before the judge starts. */
export const NotJudged: Story = { args: { autoPlay: false } };

/** Every match decided. */
export const Done: Story = { args: { initialDecided: 7, autoPlay: false } };

/** The app owns the number of decided matches and the open match; `autoPlay` does not advance it. */
export const Controlled: Story = {
  render: (args) => {
    const [decided, setDecided] = useState(3);
    const [selected, setSelected] = useState<number | null>(null);
    return (
      <div className="flex flex-col gap-3">
        <button type="button" className="w-fit rounded-md border border-line px-2 py-1 text-xs text-fg" onClick={() => setDecided((d) => Math.min(7, d + 1))}>
          Decide next match ({decided}/7)
        </button>
        <JudgeBracket {...args} decided={decided} onDecidedChange={setDecided} selectedMatch={selected} onSelectedMatchChange={setSelected} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels` and the label props. */
export const Translated: Story = {
  args: {
    title: "Juiz",
    judge: "Claude Opus",
    initialDecided: 6,
    autoPlay: false,
    roundLabels: ["Quartos de final", "Meias-finais", "Final"],
    idleLabel: "Ainda não avaliado",
    judgingLabel: "A avaliar",
    labels: {
      bracket: (title, task) => `${title}: ${task}`,
      done: "Concluído",
      matchTitle: (round, number) => `${round} ${number}`,
      entrant: (name, score, match) => `${name}${score !== undefined ? ` ${score}` : ""}, ${match}`,
      advances: (winner, scores) => `${winner} avança · ${scores}`,
      wins: (winner, scores) => `${winner} vence · ${scores}`,
      comparing: (judge) => `${judge} está a comparar…`,
      group: (count, judge) => `${count} tentativas, avaliadas por ${judge}`,
      match: (title, top, bottom, note) => `${title}: ${top ?? "por decidir"} contra ${bottom ?? "por decidir"}${note ? `, ${note}` : ""}`,
      beingJudged: "a ser avaliada",
      toBeDecided: "por decidir",
      panel: "Jogo",
      answer: (name) => `Resposta de ${name}`,
      progress: (round, decided, total) => (
        <>
          {round} · {decided}/{total}
        </>
      ),
    },
    formatScore: (n) => n.toFixed(1).replace(".", ","),
  },
};
