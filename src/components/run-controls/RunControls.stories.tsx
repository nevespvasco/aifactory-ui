import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { RunControls, type RunBlock, type RunStatus, type RunStreamStep } from "./RunControls";

const blocks: RunBlock[] = [
  {
    text: "Day 1 – Alfama and Graça. Start at the Miradouro da Senhora do Monte before the crowds, then walk down through Graça to a late lunch at a tasca near the Feira da Ladra.",
  },
  { steer: "Keep it to three days", text: "Three days it is – the market moves to Day 1's afternoon." },
  {
    text: "Day 2 – Day trip to Setúbal. Grilled cuttlefish by the harbour, a boat out to the dolphins in the Sado estuary, the train back in time for dinner.",
  },
  {
    text: "Day 3 – Marvila and the river. Breweries in old warehouses, the tile museum on the way, and sunset at Cais do Sodré.",
  },
];

const stepTimes = [900, 965, 1021, 1095, 1156, 1244, 1316, 1364, 1460, 1540, 1612, 1717, 1764, 1819, 1860, 1956, 2045, 2097, 2181, 2275, 2350, 2400, 2475, 2550];
// Words of the first block shown at each recorded step (each with its trailing space); the last step also starts the steered block ("Three ").
const words = blocks[0].text.split(" ");
const wordsAt = [1, 2, 4, 5, 7, 8, 10, 11, 13, 14, 16, 17, 19, 20, 21, 22, 24, 25, 26, 28, 30, 31, 33];
const steps: RunStreamStep[] = stepTimes.map((at, i) => ({
  at,
  chars: i < wordsAt.length ? words.slice(0, wordsAt[i]).join(" ").length + 1 : blocks[0].text.length + "Three ".length,
}));

const meta = {
  title: "AI/Run Controls",
  component: RunControls,
  tags: ["autodocs"],
  args: {
    prompt: "Plan four days in Lisbon in March – good food, one day trip, nothing too touristy.",
    agentName: "Trip planner",
    blocks,
    autoPlay: true,
    thinkingMs: 900,
    charsPerSecond: 95,
    steps,
    defaultQueue: [{ id: "q1", text: "Add a packing list for March weather" }],
    modes: [
      { value: "chat", label: "Chat", readOnly: true },
      { value: "act", label: "Act" },
    ],
    defaultMode: "act",
    permissions: [
      { value: "ask", label: "Ask first", description: "Asks before every change" },
      { value: "auto", label: "Auto-edit", description: "Edits files, asks for the rest" },
      { value: "full", label: "Full access", description: "Runs commands without asking" },
    ],
    defaultPermission: "ask",
    contextPercent: 34,
    contextPercentEnd: 53,
    onStop: fn(),
    onSteer: fn(),
    onSend: fn(),
    onRetry: fn(),
    onRemoveQueued: fn(),
    onModeChange: fn(),
    onPermissionChange: fn(),
    onStatusChange: fn(),
  },
  argTypes: {
    status: { control: "inline-radio", options: ["thinking", "writing", "done", "stopped"] },
    agentIcon: { control: false },
  },
} satisfies Meta<typeof RunControls>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/run-controls-dark.mp4`): think, stream, get steered, finish. */
export const Overview: Story = {
  args: { pauses: [{ at: 174, ms: 8000 }], contextPercent: 34.3, contextPercentEnd: 54.3 },
  decorators: [
    (Story) => (
      <div className="flex min-h-[502px] w-full items-center justify-center">
        <Story />
      </div>
    ),
  ],
};

export const Thinking: Story = { args: { autoPlay: false, status: "thinking" } };
export const Done: Story = { args: { autoPlay: false, status: "done", contextPercent: 55 } };
export const EmptyQueue: Story = { args: { autoPlay: false, status: "done", queue: [], contextPercent: 55 } };

/** The app owns the run state, the mode and the permission policy. */
export const Controlled: Story = {
  render: (args) => {
    const [status, setStatus] = useState<RunStatus>("writing");
    const [mode, setMode] = useState("chat");
    const [permission, setPermission] = useState("full");
    return (
      <RunControls
        {...args}
        autoPlay={false}
        status={status}
        onStop={() => setStatus("stopped")}
        onRetry={() => setStatus("writing")}
        elapsedMs={4200}
        mode={mode}
        onModeChange={setMode}
        permission={permission}
        onPermissionChange={setPermission}
      />
    );
  },
};

/** Every UI text replaced through `labels`, the duration through `formatElapsed`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    status: "done",
    elapsedMs: 4200,
    contextPercent: 55,
    prompt: "Planeia quatro dias em Lisboa em março.",
    agentName: "Planeador de viagens",
    formatElapsed: (ms) => `${Math.round(ms / 1000)} s`,
    queue: [{ id: "q1", text: "Acrescenta uma lista de bagagem" }],
    labels: {
      conversation: "Conversa",
      thinking: "A pensar",
      writing: (steered) => `A escrever${steered ? " · orientado" : ""}`,
      stopped: "Parado",
      done: "Concluído",
      doneIn: (time) => `Concluído em ${time}`,
      escKey: "Esc",
      toStop: "para parar",
      next: "Seguinte",
      removeQueued: (text) => `Remover “${text}” da fila`,
      retry: "Repetir",
      steerAgent: "Orientar o agente",
      messageAgent: "Escrever ao agente",
      steerPlaceholder: "Orienta o agente ou põe em fila o que vem a seguir…",
      idlePlaceholder: "Pergunta ao agente…",
      mode: "Modo",
      contextUsed: (percent) => `${percent}% do contexto usado`,
      stop: "Parar",
      send: "Enviar",
    },
  },
};
