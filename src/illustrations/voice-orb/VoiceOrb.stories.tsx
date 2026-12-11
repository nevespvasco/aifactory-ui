import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { VoiceOrb } from "./VoiceOrb";

const labels = { idle: "Idle", listening: "Listening", thinking: "Thinking", speaking: "Speaking" };
const captions = { idle: "Tap to speak", listening: "Listening ...", thinking: "Thinking ...", speaking: "Speaking ..." };

const meta = {
  title: "Illustrations/Voice Orb",
  component: VoiceOrb,
  tags: ["autodocs"],
  args: { labels, captions, autoPlay: true, onStateChange: fn() },
  argTypes: { state: { control: "inline-radio", options: [undefined, "idle", "listening", "thinking", "speaking"] } },
} satisfies Meta<typeof VoiceOrb>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/voice-orb-dark.mp4`). */
export const Overview: Story = {};
export const Idle: Story = { args: { state: "idle" } };
export const Listening: Story = { args: { state: "listening" } };
export const Thinking: Story = { args: { state: "thinking" } };
export const Speaking: Story = { args: { state: "speaking" } };

/** Uncontrolled: clicking a segment now changes the orb (it used to only fire the callback). */
export const Clickable: Story = { args: { autoPlay: false, defaultState: "listening" } };
