import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { AgentCheckpoints, type AgentCheckpoint } from "./AgentCheckpoints";
import { FigmaIcon, GitHubIcon, NotionIcon, SlackIcon, StripeIcon } from "./story-icons";

const checkpoints: AgentCheckpoint[] = [
  { id: "brief", label: "Read the brief", icon: <SlackIcon />, time: "0:09", cost: "$0.02" },
  { id: "scaffold", label: "Scaffolded the pricing page", icon: <GitHubIcon />, files: 4, time: "0:30", cost: "$0.08" },
  { id: "copy", label: "Wrote the plan copy", icon: <NotionIcon />, files: 1, time: "0:47", cost: "$0.13" },
  { id: "table", label: "Built the pricing table", icon: <FigmaIcon />, files: 3, time: "1:21", cost: "$0.24" },
  { id: "stripe", label: "Added Stripe checkout", icon: <StripeIcon />, files: 5, time: "2:02", cost: "$0.38" },
];

const meta = {
  title: "Agents/Agent Checkpoints",
  component: AgentCheckpoints,
  tags: ["autodocs"],
  args: {
    title: "Checkpoints",
    subtitle: "Ship the pricing page",
    checkpoints,
    autoPlay: false,
    initialCount: 1,
    interval: 1350,
    loop: false,
  },
  argTypes: {
    checkpoints: { control: "object" },
    interval: { control: { type: "number", min: 200, step: 50 } },
  },
} satisfies Meta<typeof AgentCheckpoints>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/agent-checkpoints-dark.mp4`): checkpoints arrive one by one. */
export const Overview: Story = {
  args: { autoPlay: true },
  // The recording keeps the card's top edge fixed while it grows.
  render: (args) => (
    <div style={{ height: 302, maxWidth: "100%" }}>
      <AgentCheckpoints {...args} />
    </div>
  ),
};

/** Finished run, all checkpoints shown. */
export const Complete: Story = {};

/** Rows are buttons, e.g. to restore a checkpoint. */
export const Selectable: Story = { args: { onCheckpointSelect: fn() } };

export const Looping: Story = { args: { autoPlay: true, loop: true } };

export const Disabled: Story = { args: { onCheckpointSelect: fn(), disabled: true } };
