import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ResponseStream } from "./ResponseStream";

const text =
  "Roll the new billing page out in three steps. First, ship it behind a flag to the internal team for a week " +
  "and watch the error rate and the time to first payment. Then open it to 10% of new accounts and compare " +
  "conversion against the old page. If both numbers hold, roll it out to everyone and remove the flag.";

const meta = {
  title: "AI/Response Stream",
  component: ResponseStream,
  tags: ["autodocs"],
  args: {
    prompt: "How should we roll out the new billing page?",
    agentName: "Atlas",
    text,
    wordInterval: 95,
    onStop: fn(),
    onContinue: fn(),
    onDismiss: fn(),
    onComplete: fn(),
  },
  argTypes: {
    defaultStatus: { control: "inline-radio", options: ["streaming", "stopped", "done", "dismissed"] },
    wordInterval: { control: { type: "range", min: 30, max: 400, step: 5 } },
  },
} satisfies Meta<typeof ResponseStream>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: streams, is stopped after "payment.", then continues. */
export const Overview: Story = {
  args: { startDelay: 100, autoStopAt: 33, autoResumeMs: 1900 },
};

export const Streaming: Story = {};

export const Stopped: Story = { args: { defaultStatus: "stopped", defaultRevealed: 33 } };

export const Complete: Story = { args: { defaultStatus: "done" } };
