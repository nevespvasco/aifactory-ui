import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AgentStateMachine, type MachineState, type MachineStep, type MachineTransition } from "./AgentStateMachine";
import { ClaudeGlyph, GitHubGlyph, LinearGlyph, NotionGlyph, SlackGlyph } from "@/components/agent-lanes/story-icons";

const gh = <GitHubGlyph size={11} color="#fff" />;
const linear = <LinearGlyph size={11} />;
const notion = <NotionGlyph size={11} />;
const slack = <SlackGlyph size={11} />;
const claude = <ClaudeGlyph size={11} />;

const states: MachineState[] = [
  {
    id: "planning",
    label: "Planning",
    col: 0,
    row: 0,
    color: "#8b5cf6",
    description: "Works out the next step from the task and what it has found so far.",
    tools: [
      { icon: linear, name: "Linear", detail: "the task" },
      { icon: notion, name: "Notion", detail: "the runbook" },
    ],
  },
  {
    id: "memory",
    label: "Recalling memory",
    col: 0,
    row: 1,
    color: "#6366f1",
    description: "Looks up what it learned the last time it touched billing.",
    tools: [{ icon: notion, name: "Notion", detail: "notes from past runs" }],
  },
  {
    id: "tool",
    label: "Calling tool",
    col: 1,
    row: 0,
    color: "#0ea5e9",
    description: "Runs search_code, read_file or the test suite – retries once on a timeout.",
    tools: [
      { icon: gh, name: "GitHub", detail: "search_code, read_file" },
      { icon: linear, name: "Linear", detail: "related issues" },
      { icon: slack, name: "Slack", detail: "#billing" },
    ],
  },
  {
    id: "waiting",
    label: "Waiting for you",
    col: 1,
    row: 1,
    color: "#e8a200",
    marker: "clock",
    description: "Needs your OK before it changes billing code.",
    tools: [{ icon: slack, name: "Slack", detail: "asks you in a DM" }],
  },
  {
    id: "delegating",
    label: "Delegating",
    col: 1,
    row: 2,
    color: "#f97316",
    description: "Hands the search through old invoices to Scout and waits for its findings.",
    tools: [
      { icon: claude, name: "Scout", detail: "a sub-agent on Claude Sonnet" },
      { icon: gh, name: "GitHub", detail: "the repo it may read" },
    ],
  },
  {
    id: "reading",
    label: "Reading results",
    col: 2,
    row: 0,
    color: "#14b8a6",
    description: "Decides whether what came back is enough to go on.",
    tools: [
      { icon: gh, name: "GitHub", detail: "the matches" },
      { icon: notion, name: "Notion", detail: "billing rules" },
    ],
  },
  {
    id: "tests",
    label: "Running tests",
    col: 2,
    row: 1,
    color: "#84cc16",
    description: "Runs the billing tests against the change.",
    tools: [{ icon: gh, name: "GitHub Actions", detail: "the test suite" }],
  },
  {
    id: "fixing",
    label: "Fixing error",
    col: 2,
    row: 2,
    color: "#e5484d",
    marker: "error",
    description: "A test failed – reads the error and patches the change.",
    tools: [
      { icon: gh, name: "GitHub", detail: "the failing test" },
      { icon: linear, name: "Linear", detail: "files a note" },
    ],
  },
  {
    id: "writing",
    label: "Writing answer",
    col: 3,
    row: 0,
    color: "#ec4899",
    description: "Drafts the fix and the summary for the pull request.",
    tools: [
      { icon: gh, name: "GitHub", detail: "opens the pull request" },
      { icon: slack, name: "Slack", detail: "posts the summary" },
    ],
  },
  { id: "done", label: "Done", col: 3, row: 1, color: "#1fa855", marker: "final" },
];

const transitions: MachineTransition[] = [
  { from: "planning", to: "memory", label: "recall" },
  { from: "memory", to: "planning", label: "found notes" },
  { from: "planning", to: "tool", label: "needs data" },
  { from: "tool", to: "tool", label: "timeout, retry" },
  { from: "tool", to: "reading", label: "tool result" },
  { from: "reading", to: "planning", label: "not enough" },
  { from: "planning", to: "waiting", label: "needs approval" },
  { from: "waiting", to: "tool", label: "approved" },
  { from: "planning", to: "delegating", label: "too big alone" },
  { from: "delegating", to: "reading", label: "Scout reported" },
  { from: "reading", to: "tests", label: "code changed" },
  { from: "tests", to: "fixing", label: "failing" },
  { from: "fixing", to: "tests", label: "patched" },
  { from: "tests", to: "writing", label: "all green" },
  { from: "reading", to: "writing", label: "has the answer" },
  { from: "writing", to: "done", label: "sent" },
];

// The reference shows the first four steps (2 s, then 1.6 s, then 1.4 s apart); the rest is a plausible continuation.
const run: MachineStep[] = [
  { state: "planning", seconds: 2, hold: 2 },
  { state: "memory", seconds: 3, hold: 1.6 },
  { state: "planning", seconds: 1, hold: 1.4 },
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
  args: { name: "Atlas", pixelIcon: true, model: "Claude Opus 5.5", modelIcon: <ClaudeGlyph size={11} />, states, transitions, run, autoPlay: true, onStateSelect: fn(), onStepChange: fn() },
  argTypes: { icon: { control: false }, modelIcon: { control: false } },
} satisfies Meta<typeof AgentStateMachine>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference: the run replays on its own, and pressing a state opens its detail panel. */
export const Overview: Story = {
  args: { onSelectedStateChange: fn() },
  render: (args) => (
    <div className="flex min-h-[602px] max-w-full items-center">
      <AgentStateMachine {...args} />
    </div>
  ),
};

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
      stateMachine: (name) => `${name} – estados`,
      transitions: (n) => <>{n} {n === 1 ? "transição" : "transições"}</>,
      done: "Concluído",
      running: (label) => `A executar · ${label}`,
      none: "–",
      entered: (seconds, visits) => `entrou ${visits} ${visits === 1 ? "vez" : "vezes"}, ${seconds} s`,
      notReached: "ainda não alcançado",
      current: " – estado atual",
      transition: (trigger, from, to, n) => `${trigger}: de ${from} para ${to}, ${n === 0 ? "nunca" : n === 1 ? "1 vez" : `${n} vezes`}`,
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
