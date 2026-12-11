import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentPlan, type AgentPlanStep } from "./AgentPlan";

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
  args: {
    title: "Prepare the Q3 board update",
    steps,
    estimate: "~2 min",
    onStepsChange: fn(),
    onRun: fn(),
    onCancel: fn(),
    onComplete: fn(),
  },
} satisfies Meta<typeof AgentPlan>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/components/agent-plan-dark.mp4`): the memo is moved above
 * the slides, then the plan is run.
 */
export const Overview: Story = {
  args: {
    script: [
      { at: 1.1, type: "move", from: 3, to: 2 },
      { at: 2.6, type: "run" },
    ],
  },
};

/** Editable: drag rows (or Alt+↑/↓), double-click (or Enter) to rename, add steps. */
export const Editing: Story = {};

export const Running: Story = { args: { steps: reordered, defaultPhase: "running" } };

export const Done: Story = { args: { steps: reordered, defaultPhase: "done" } };
