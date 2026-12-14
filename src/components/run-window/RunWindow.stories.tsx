import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RunWindow } from "./RunWindow";

const CalendarIcon = (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" aria-hidden>
    <path d="M5.25 2v2.5M10.75 2v2.5M2 6.5h12" />
    <rect x="2" y="3.25" width="12" height="10.5" rx="2.75" />
    <rect x="5" y="9" width="6" height="2.25" rx="1.125" fill="currentColor" stroke="none" />
  </svg>
);

const meta = {
  title: "Agents/Run Window",
  component: RunWindow,
  tags: ["autodocs"],
  args: {
    title: "Nightly reindex",
    icon: CalendarIcon,
    rangeStart: "08:30",
    rangeEnd: "11:30",
    window: { start: "09:00", end: "10:00", label: "Indexer" },
    task: "Reindex search",
    now: "08:51:02",
    autoPlay: true,
    timeScale: 25,
    clockStepSeconds: 5,
    tickMinutes: 15,
    openLabel: "Open",
    onOpen: fn(),
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof RunWindow>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/run-window-dark.mp4`): the cursor sweeps into the window and the run starts. */
export const Overview: Story = { args: { entrance: true } };

export const Upcoming: Story = { args: { autoPlay: false, now: "08:41" } };
export const Running: Story = { args: { autoPlay: false, now: "09:06" } };
export const Finished: Story = { args: { autoPlay: false, now: "10:20" } };
