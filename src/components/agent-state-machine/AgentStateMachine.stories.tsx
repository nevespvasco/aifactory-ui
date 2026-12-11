import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentStateMachine, type MachineState, type MachineStep, type MachineTransition } from "./AgentStateMachine";
import { ClaudeGlyph, GitHubGlyph, LinearGlyph, NotionGlyph, SlackGlyph } from "@/components/agent-lanes/story-icons";

const gh = <GitHubGlyph size={11} color="#fff" />;
const linear = <LinearGlyph size={11} />;
const notion = <NotionGlyph size={11} />;
const slack = <SlackGlyph size={11} />;
const Grid = () => (
  <svg width="13" height="13" viewBox="0 0 13 13" aria-hidden>
    {[0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => <rect key={`${x}${y}`} x={0.500 + x * 4.500} y={0.500 + y * 4.500} width="3" height="3" rx="0.600" fill="#4f7fe8" />))}
  </svg>
);

const states: MachineState[] = [
  { id: "planning", label: "Planning", col: 0, row: 0, color: "#7a6cf0", tools: [linear, notion] },
  { id: "memory", label: "Recalling memory", col: 0, row: 1, color: "#7a6cf0", tools: [notion] },
  {
    id: "tool",
    label: "Calling tool",
    col: 1,
    row: 0,
    color: "#2f9fe0",
    description: "Runs search_code, read_file or the test suite – retries once on a timeout.",
    tools: [
      { icon: gh, name: "GitHub", detail: "search_code, read_file" },
      { icon: linear, name: "Linear", detail: "related issues" },
      { icon: slack, name: "Slack", detail: "#billing" },
    ],
  },
  { id: "waiting", label: "Waiting for you", col: 1, row: 1, color: "#f0a030", marker: "clock", tools: [slack] },
  { id: "delegating", label: "Delegating", col: 1, row: 2, color: "#f0832e", tools: [<ClaudeGlyph size={11} />, gh] },
  { id: "reading", label: "Reading results", col: 2, row: 0, color: "#2fb89a", tools: [gh, notion] },
  { id: "tests", label: "Running tests", col: 2, row: 1, color: "#a3c93a", tools: [gh] },
  { id: "fixing", label: "Fixing error", col: 2, row: 2, color: "#e5484d", marker: "error", tools: [gh, linear] },
  { id: "writing", label: "Writing answer", col: 3, row: 0, color: "#e8459a", tools: [gh, slack] },
  { id: "done", label: "Done", col: 3, row: 1, color: "#3fbf6f", marker: "final" },
];

const transitions: MachineTransition[] = [
  { from: "planning", to: "tool" },
  { from: "planning", to: "memory" },
  { from: "memory", to: "planning" },
  { from: "planning", to: "waiting" },
  { from: "planning", to: "delegating" },
  { from: "waiting", to: "tool" },
  { from: "tool", to: "tool", label: "timeout, retry" },
  { from: "tool", to: "reading", label: "tool result" },
  { from: "delegating", to: "reading" },
  { from: "reading", to: "planning" },
  { from: "reading", to: "tests" },
  { from: "reading", to: "writing" },
  { from: "tests", to: "fixing" },
  { from: "fixing", to: "tests" },
  { from: "tests", to: "writing" },
  { from: "writing", to: "done" },
];

// The recording covers the first four steps; the rest is a plausible continuation.
const run: MachineStep[] = [
  { state: "planning", seconds: 2, hold: 1.4 },
  { state: "memory", seconds: 3, hold: 1.9 },
  { state: "planning", seconds: 1, hold: 1.1 },
  { state: "tool", seconds: 4, hold: 1.6 },
  { state: "reading", seconds: 2 },
  { state: "tests", seconds: 6 },
  { state: "fixing", seconds: 4 },
  { state: "tests", seconds: 5 },
  { state: "writing", seconds: 3 },
  { state: "done", seconds: 0 },
];

const meta = {
  title: "Agents/Agent State Machine",
  component: AgentStateMachine,
  tags: ["autodocs"],
  args: { name: "Atlas", icon: <Grid />, model: "Claude Opus 5.5", modelIcon: <ClaudeGlyph size={11} />, states, transitions, run, autoPlay: true, onStateSelect: fn(), onStepChange: fn() },
  argTypes: { icon: { control: false }, modelIcon: { control: false } },
} satisfies Meta<typeof AgentStateMachine>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-state-machine-dark.mp4`). */
export const Overview: Story = {};

/** Static: back in Planning after recalling memory (recording at ~4s). */
export const ThirdStep: Story = { args: { autoPlay: false, step: 3 } };

/** Static: the whole run, ending in Done. */
export const Finished: Story = { args: { autoPlay: false } };

/** The app owns how many steps of the run are shown (here with a slider); the replay does not play. */
export const Controlled: Story = {
  render: (args) => {
    const [step, setStep] = useState(3);
    return (
      <div className="flex flex-col gap-4">
        <input type="range" min={1} max={args.run.length} value={step} onChange={(e) => setStep(Number(e.target.value))} aria-label="Step" />
        <AgentStateMachine {...args} step={step} onStepChange={setStep} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    step: 3,
    idleLabel: "Não alcançado",
    labels: {
      stateMachine: (name) => `Máquina de estados de ${name}`,
      transitions: (n) => <>{n} {n === 1 ? "transição" : "transições"}</>,
      done: "Concluído",
      running: (label) => `A executar · ${label}`,
      none: "–",
      entered: (seconds, visits) => `${seconds} s, entrou ${visits} vezes`,
      current: ", atual",
      visits: (seconds, visits) => `${seconds} s · ${visits}×`,
      count: (n) => <>{n}×</>,
    },
  },
};

/**
 * The "Calling tool" state is selected (reference screenshot, run at step 2): its panel lists the tools, time here, visits and
 * outgoing transitions; states and edges that do not touch it are dimmed. The app owns `selectedState`; × and Esc report `null`.
 */
export const DetailOpen: Story = {
  args: { autoPlay: false, step: 2, selectedState: "tool", onSelectedStateChange: fn() },
  render: (args) => {
    const [selected, setSelected] = useState<string | null>(args.selectedState ?? null);
    return (
      <AgentStateMachine
        {...args}
        selectedState={selected}
        onSelectedStateChange={(id) => {
          setSelected(id);
          args.onSelectedStateChange?.(id);
        }}
      />
    );
  },
};
