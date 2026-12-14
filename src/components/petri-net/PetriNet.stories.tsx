import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { PetriNet, type PetriPlace, type PetriTransition } from "./PetriNet";

const places: PetriPlace[] = [
  { id: "api-todo", label: "API to build", col: 0, row: 0, tokens: 1 },
  { id: "ui-todo", label: "UI to build", col: 0, row: 1, tokens: 1 },
  { id: "docs-todo", label: "Docs to write", col: 0, row: 2.005, tokens: 1 },
  { id: "api-ready", label: "API ready", col: 1, row: 0 },
  { id: "ui-ready", label: "UI ready", col: 1, row: 1 },
  { id: "docs-drafted", label: "Docs drafted", col: 1, row: 2.005 },
  { id: "tests-pass", label: "Tests pass", col: 2, row: 0.5 },
  { id: "docs-approved", label: "Docs approved", col: 2, row: 2.005 },
  { id: "shipped", label: "Shipped", col: 3, row: 1.25, final: true },
];

const transitions: PetriTransition[] = [
  {
    id: "build-api",
    label: "Build API",
    agent: { name: "Backend agent", color: "#13b3a0", pattern: [3, 5, 6, 7, 8] },
    col: 0,
    row: 0,
    inputs: ["api-todo"],
    outputs: ["api-ready"],
    delay: 1163,
    start: 637,
    work: 1300,
  },
  {
    id: "build-ui",
    label: "Build UI",
    agent: { name: "Frontend agent", color: "#ee3e9e", pattern: [1, 3, 5, 6, 7, 8] },
    col: 0,
    row: 1,
    inputs: ["ui-todo"],
    outputs: ["ui-ready"],
    delay: 560,
    start: 655,
    work: 1287,
  },
  {
    id: "write-docs",
    label: "Write docs",
    agent: { name: "Docs agent", color: "#a651f0", pattern: [0, 1, 2, 6, 7, 8] },
    col: 0,
    row: 2.005,
    inputs: ["docs-todo"],
    outputs: ["docs-drafted"],
    delay: 560,
    start: 655,
    work: 1287,
  },
  {
    id: "integrate",
    label: "Integrate",
    agent: { name: "QA agent", color: "#0060e2", pattern: [0, 2, 6, 7, 8], dotAlpha: 0.78, tileAlpha: 0.09, accent: "rgb(77 141 255 / 0.85)" },
    col: 1,
    row: 0.5,
    inputs: ["api-ready", "ui-ready"],
    outputs: ["tests-pass"],
    delay: 500,
  },
  {
    id: "review-docs",
    label: "Review docs",
    agent: { name: "Review agent", color: "#e8b000", pattern: [0, 2, 4, 6, 8] },
    col: 1,
    row: 2.005,
    inputs: ["docs-drafted"],
    outputs: ["docs-approved"],
    delay: 1500,
  },
  {
    id: "release",
    label: "Release",
    agent: { name: "Release agent", color: "#5fc88a", pattern: [0, 1, 2, 3, 5] },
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
    statusLabels: { starting: "Starting" },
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
  decorators: [(Story) => <div className="flex min-h-[542px] max-w-full items-center justify-center">{Story()}</div>],
} satisfies Meta<typeof PetriNet>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/petri-net-dark.mp4`). */
export const Overview: Story = {};

/** Paused at the initial marking: every first-column step is ready. */
export const Paused: Story = { args: { autoPlay: false } };

/** Fast simulation that runs once to completion. */
export const RunOnce: Story = {
  args: { loop: false, timing: { lead: 200, start: 100, work: 500, finish: 400 } },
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
    statusLabels: { ready: "Pronto", starting: "Pronto", working: "A trabalhar", finishing: "A iniciar", done: "Concluído" },
    inputNoun: ["entrada", "entradas"],
    labels: {
      tokens: (n) => (n === 1 ? "ficha" : "fichas"),
      fired: "disparadas",
      play: "Reproduzir",
      pause: "Pausar",
      reset: "Repor",
      step: (label, agent, status, shown) =>
        shown ? `${agent} ${label} ${shown.have}/${shown.need} ${shown.noun}${shown.phase ? ` ${shown.phase}` : ""}${status ? `, ${status}` : ""}` : `${label}, ${agent}${status ? ` – ${status}` : ""}`,
      states: { idle: "precisa de entradas", ready: "pode disparar", working: "a trabalhar", firing: "a disparar", done: "disparada" },
      net: (title) => `Rede de Petri: ${title}`,
      needs: "Precisa",
      gives: "Dá",
      announce: (label, kind, outputs) => (kind === "working" ? `${label} a trabalhar` : `${label} disparada – ${outputs.join(", ")}`),
      empty: "Nada para mostrar",
    },
  },
};
