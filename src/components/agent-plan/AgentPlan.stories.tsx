import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentPlan, type AgentPlanPhase, type AgentPlanStep } from "./AgentPlan";

const steps: AgentPlanStep[] = [
  { id: "s1", title: "Pull Q3 revenue and ARR", description: "Monthly revenue, ARR and net retention", tool: "stripe.query", duration: 1.3 },
  { id: "s2", title: "Summarize product launches", description: "Shipped projects and adoption", tool: "linear.search", duration: 1.1 },
  { id: "s3", title: "Build the KPI slides", description: "Six charts in the board template", tool: "slides.create", duration: 1.6 },
  { id: "s4", title: "Draft the board memo", description: "One page, wins, risks and asks", tool: "docs.write", duration: 1.4 },
  { id: "s5", title: "Send the draft to Maya for review", tool: "gmail.draft", duration: 0.8 },
];
const reordered = [steps[0], steps[1], steps[3], steps[2], steps[4]];

const meta = {
  title: "Agents/Agent Plan",
  component: AgentPlan,
  tags: ["autodocs"],
  decorators: [
    (Story) => (
      <div className="h-[430px] w-full max-w-[27.5rem]">
        <Story />
      </div>
    ),
  ],
  args: {
    title: "Prepare the Q3 board update",
    steps,
    estimate: "~2 min",
    onStepsChange: fn(),
    onPhaseChange: fn(),
    onRun: fn(),
    onCancel: fn(),
    onComplete: fn(),
  },
} satisfies Meta<typeof AgentPlan>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/components/agent-plan-dark.mp4`): the memo is moved above
 * the slides. See Running and Done for the live timeline.
 */
export const Overview: Story = {
  args: {
    intro: true,
    script: [{ at: 1.5, type: "move", from: 3, to: 2 }],
  },
};

/** Editable: drag rows (or Alt+↑/↓), double-click (or Enter) to rename, add steps. */
export const Editing: Story = {};

export const Running: Story = { args: { steps: reordered, defaultPhase: "running" } };

export const Done: Story = { args: { steps: reordered, defaultPhase: "done" } };

/** The app owns the phase: the plan only runs while `phase` is "running", and `script` stays off. */
export const Controlled: Story = {
  args: { script: [{ at: 0.5, type: "run" }] },
  render: (args) => {
    const [phase, setPhase] = useState<AgentPlanPhase>("edit");
    return (
      <div className="flex flex-col gap-3">
        <button type="button" className="self-start text-[0.8125rem] text-fg-soft" onClick={() => setPhase("edit")}>
          Back to editing
        </button>
        <AgentPlan {...args} phase={phase} onPhaseChange={setPhase} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    title: "Preparar a atualização do 3.º trimestre",
    estimate: "~2 min",
    hint: "Arraste para reordenar · duplo clique para renomear",
    steps: steps.slice(0, 3),
    defaultPhase: "running",
    labels: {
      plan: (n) => <>Plano · {n} {n === 1 ? "passo" : "passos"}</>,
      stepsHelp: "Passos. Alt mais setas reordena, Enter renomeia.",
      progress: "Progresso do plano",
      running: "A executar",
      done: "Concluído",
      renameStep: (n) => `Renomear passo ${n}`,
      seconds: (s) => <>{s} s</>,
      status: (state, current, total) => <>{state} · {current} de {total}</>,
      addStep: "Adicionar passo",
      addStepLabel: "Adicionar um passo no fim",
      newStep: "Novo passo",
      removeStep: (n, title) => `Remover passo ${n}: ${title}`,
      removed: (title) => `Removido \u201c${title}\u201d`,
      keyboardHelp: "Prima Enter para renomear, Alt mais setas para mover, Delete para remover.",
      cancel: "Cancelar",
      run: "Executar plano",
    },
  },
};
