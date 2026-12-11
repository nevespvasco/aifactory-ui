import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { MissionControl } from "./MissionControl";
import { agents, events, filters, needsYou, windowMinutes, windowStart } from "./missionData";

const meta = {
  title: "Blocks/Mission Control",
  component: MissionControl,
  tags: ["autodocs"],
  args: {
    title: "Mission control",
    filters,
    windowStart,
    windowMinutes,
    events,
    agents,
    needsYou,
    speed: 9.6,
    onFilterChange: fn(),
    onAnswer: fn(),
    onOpenItem: fn(),
  },
  argTypes: { speed: { control: { type: "range", min: 0, max: 30, step: 0.1 } } },
} satisfies Meta<typeof MissionControl>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/mission-control-dark.mp4`). */
export const Overview: Story = {};

/** Clocks and the activity window frozen. */
export const Paused: Story = { args: { speed: 0 } };
