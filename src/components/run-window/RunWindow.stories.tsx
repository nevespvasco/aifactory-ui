import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RunWindow } from "./RunWindow";

const meta = {
  title: "Agents/Run Window",
  component: RunWindow,
  tags: ["autodocs"],
  args: {
    title: "Nightly reindex",
    rangeStart: "08:30",
    rangeEnd: "11:30",
    window: { start: "09:00", end: "10:00", label: "Indexer" },
    task: "Reindex search",
    now: "08:50:16",
    autoPlay: true,
    timeScale: 36,
    clockStepSeconds: 7.2,
    tickMinutes: 15,
    openLabel: "Open",
    onOpen: fn(),
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof RunWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/run-window-dark.mp4`): the cursor sweeps into the window and the run starts. */
export const Overview: Story = {};

export const Upcoming: Story = { args: { autoPlay: false, now: "08:41" } };
export const Running: Story = { args: { autoPlay: false, now: "09:06" } };
export const Finished: Story = { args: { autoPlay: false, now: "10:20" } };
