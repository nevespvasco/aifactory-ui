import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RunControls, type RunBlock } from "./RunControls";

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
    charsPerSecond: 105,
    queue: [{ id: "q1", text: "Add a packing list for March weather" }],
    modes: [
      { value: "chat", label: "Chat" },
      { value: "act", label: "Act" },
    ],
    defaultMode: "act",
    permissions: [
      { value: "ask", label: "Ask first" },
      { value: "auto", label: "Auto-approve" },
      { value: "read", label: "Read only" },
    ],
    defaultPermission: "ask",
    contextPercent: 34,
    contextPercentEnd: 55,
    onStop: fn(),
    onSteer: fn(),
    onSend: fn(),
    onRetry: fn(),
    onRemoveQueued: fn(),
    onModeChange: fn(),
    onPermissionChange: fn(),
  },
  argTypes: {
    status: { control: "inline-radio", options: ["thinking", "writing", "done", "stopped"] },
    agentIcon: { control: false },
  },
} satisfies Meta<typeof RunControls>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/run-controls-dark.mp4`): think, stream, get steered, finish. */
export const Overview: Story = {};

export const Thinking: Story = { args: { autoPlay: false, status: "thinking" } };
export const Done: Story = { args: { autoPlay: false, status: "done", contextPercent: 55 } };
export const EmptyQueue: Story = { args: { autoPlay: false, status: "done", queue: [], contextPercent: 55 } };
