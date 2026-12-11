import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { PetriNet, type PetriPlace, type PetriTransition } from "./PetriNet";

const places: PetriPlace[] = [
  { id: "api-todo", label: "API to build", col: 0, row: 0, tokens: 1 },
  { id: "ui-todo", label: "UI to build", col: 0, row: 1, tokens: 1 },
  { id: "docs-todo", label: "Docs to write", col: 0, row: 2, tokens: 1 },
  { id: "api-ready", label: "API ready", col: 1, row: 0 },
  { id: "ui-ready", label: "UI ready", col: 1, row: 1 },
  { id: "docs-drafted", label: "Docs drafted", col: 1, row: 2 },
  { id: "tests-pass", label: "Tests pass", col: 2, row: 0.5 },
  { id: "docs-approved", label: "Docs approved", col: 2, row: 2 },
  { id: "shipped", label: "Shipped", col: 3, row: 1.25, final: true },
];

const transitions: PetriTransition[] = [
  {
    id: "build-api",
    label: "Build API",
    agent: { name: "Backend agent", color: "#1fb89a", pattern: [3, 5, 6, 7, 8] },
    col: 0,
    row: 0,
    inputs: ["api-todo"],
    outputs: ["api-ready"],
    delay: 1050,
  },
  {
    id: "build-ui",
    label: "Build UI",
    agent: { name: "Frontend agent", color: "#e8459a", pattern: [1, 3, 5, 6, 7, 8] },
    col: 0,
    row: 1,
    inputs: ["ui-todo"],
    outputs: ["ui-ready"],
    delay: 500,
  },
  {
    id: "write-docs",
    label: "Write docs",
    agent: { name: "Docs agent", color: "#a25ee6", pattern: [0, 1, 2, 6, 7, 8] },
    col: 0,
    row: 2,
    inputs: ["docs-todo"],
    outputs: ["docs-drafted"],
    delay: 500,
  },
  {
    id: "integrate",
    label: "Integrate",
    agent: { name: "QA agent", color: "#2a6fe0", pattern: [0, 2, 6, 7, 8] },
    col: 1,
    row: 0.5,
    inputs: ["api-ready", "ui-ready"],
    outputs: ["tests-pass"],
    delay: 500,
  },
  {
    id: "review-docs",
    label: "Review docs",
    agent: { name: "Review agent", color: "#e6b422", pattern: [0, 2, 4, 6, 8] },
    col: 1,
    row: 2,
    inputs: ["docs-drafted"],
    outputs: ["docs-approved"],
    delay: 1500,
  },
  {
    id: "release",
    label: "Release",
    agent: { name: "Release agent", color: "#5fc98a", pattern: [0, 1, 2, 3, 5] },
    col: 2,
    row: 1.25,
    inputs: ["tests-pass", "docs-approved"],
    outputs: ["shipped"],
    delay: 500,
  },
];

const meta = {
  title: "Charts/Petri Net",
  component: PetriNet,
  tags: ["autodocs"],
  args: {
    title: "Ship v2.4",
    places,
    transitions,
    autoPlay: true,
    loop: true,
    statusLabels: { finishing: "Starting" },
    onFire: fn(),
    onComplete: fn(),
    onPlayingChange: fn(),
    onReset: fn(),
  },
  argTypes: {
    places: { control: false },
    transitions: { control: false },
    timing: { control: "object" },
  },
  // The recording's stage is 894x640.
  decorators: [(Story) => <div className="flex min-h-[544px] max-w-full items-center justify-center">{Story()}</div>],
} satisfies Meta<typeof PetriNet>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/petri-net-dark.mp4`). */
export const Overview: Story = {};

/** Paused at the initial marking: every first-column step is ready. */
export const Paused: Story = { args: { autoPlay: false } };

/** Fast simulation that runs once to completion. */
export const RunOnce: Story = {
  args: { loop: false, timing: { start: 400, work: 500, finish: 400 } },
};

/** The app owns play/pause and learns about every toggle. */
export const Controlled: Story = {
  render: (args) => {
    const [playing, setPlaying] = useState(false);
    return <PetriNet {...args} playing={playing} onPlayingChange={setPlaying} />;
  },
};

/** Every UI text replaced through `labels`, `statusLabels` and `inputNoun`. */
export const Translated: Story = {
  args: {
    title: "Lançar v2.4",
    autoPlay: false,
    statusLabels: { ready: "Pronto", starting: "A iniciar", working: "A trabalhar", finishing: "A concluir", done: "Concluído" },
    inputNoun: ["entrada", "entradas"],
    labels: {
      tokens: (n) => (n === 1 ? "ficha" : "fichas"),
      fired: "disparadas",
      play: "Reproduzir",
      pause: "Pausar",
      reset: "Repor",
      step: (label, agent, status) => `${label}, ${agent}${status ? `, ${status}` : ""}`,
      empty: "Nada para mostrar",
    },
  },
};
