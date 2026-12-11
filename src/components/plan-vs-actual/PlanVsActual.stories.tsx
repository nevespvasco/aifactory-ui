import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { PlanVsActual, type PlanStep } from "./PlanVsActual";

/** The run in the recording: the brief finishes 3.5s early, the copy runs 5s over. */
const steps: PlanStep[] = [
  { id: "brief", label: "Read the brief", planned: 20, startedAt: 0, finishedAt: 16.5, costRate: 0.0015 },
  { id: "copy", label: "Draft the copy", planned: 40, after: ["brief"], startedAt: 16.5, finishedAt: 61.5, costRate: 0.005 },
  { id: "layout", label: "Build the layout", planned: 60, after: ["brief"], startedAt: 16.5, finishedAt: 74, costRate: 0.005 },
  { id: "tests", label: "Write the tests", planned: 30, after: ["copy"], startedAt: 61.5, finishedAt: 90, costRate: 0.004 },
  { id: "stripe", label: "Wire up Stripe", planned: 45, after: ["layout"], startedAt: 74, finishedAt: 121, costRate: 0.004 },
  { id: "run", label: "Run tests and fix", planned: 35, after: ["tests", "stripe"], startedAt: 121, finishedAt: 154, costRate: 0.003 },
  { id: "pr", label: "Open the pull request", planned: 15, after: ["run"], startedAt: 154, finishedAt: 168, costRate: 0.002 },
];

const meta = {
  title: "Charts/Plan Vs Actual",
  component: PlanVsActual,
  tags: ["autodocs"],
  args: { title: "Plan vs actual", subtitle: "Ship the pricing page", steps, budget: 1.03, autoPlay: true, speed: 10, onTimeChange: fn() },
  argTypes: {
    time: { control: { type: "range", min: 0, max: 180, step: 1 } },
    speed: { control: { type: "number", min: 1, max: 60 } },
    steps: { control: false },
  },
} satisfies Meta<typeof PlanVsActual>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/plan-vs-actual-dark.mp4`). */
export const Overview: Story = {};

/** Frozen at the moment the recording ends: the copy has just gone over plan. */
export const OverPlan: Story = { args: { time: 60 } };

/** Before any step has drifted from the plan. */
export const OnPlan: Story = { args: { time: 8 } };

/** Every step finished. */
export const Finished: Story = { args: { autoPlay: false } };

/** A run that has fallen behind its plan. */
export const Behind: Story = {
  args: {
    time: 70,
    steps: steps.map((s) =>
      s.id === "brief" ? { ...s, finishedAt: 26 } : s.id === "copy" || s.id === "layout" ? { ...s, startedAt: 26, finishedAt: undefined } : s.startedAt && s.startedAt > 60 ? { ...s, startedAt: undefined, finishedAt: undefined } : s,
    ),
  },
};

/** The app owns the run clock (here a slider) and receives every change. */
export const Controlled: Story = {
  render: (args) => {
    const [time, setTime] = useState(60);
    return (
      <div className="w-full max-w-[47.3125rem]">
        <PlanVsActual {...args} time={time} onTimeChange={setTime} />
        <input type="range" min={0} max={180} value={time} onChange={(e) => setTime(Number(e.target.value))} aria-label="Run time" className="mt-3 w-full" />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`, the cost through `locale` and `currency`. */
export const Translated: Story = {
  args: {
    time: 70,
    title: "Plano vs real",
    subtitle: "Publicar a página de preços",
    locale: "pt-PT",
    currency: "EUR",
    labels: {
      step: "Passo",
      time: "Tempo",
      cost: "Custo",
      onPlan: "Dentro do plano",
      ahead: (n) => `${n}s adiantado`,
      behind: (n) => `${n}s atrasado`,
      eta: (t) => `Previsão ${t}`,
      planAt: (t) => `Plano ${t}`,
      plan: "Plano",
      actual: "Real",
      overPlan: "Acima do plano",
      delta: (d) => (d < 0 ? `−${-Math.floor(d)}s` : `+${Math.floor(d)}s`),
      status: { done: "concluído", running: "em curso", pending: "pendente" },
      row: (label, status, detail) => `${label}: ${status}, ${detail}`,
      plannedDetail: (p) => `previsto ${p}`,
      tookDetail: (e, p) => `demorou ${e} de ${p} previstos`,
      runningDetail: (e, p) => `a decorrer há ${e} de ${p} previstos`,
    },
  },
};
