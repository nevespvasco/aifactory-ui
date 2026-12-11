import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { SelfReviewLoop } from "./SelfReviewLoop";

const meta = {
  title: "Agents/Self Review Loop",
  component: SelfReviewLoop,
  tags: ["autodocs"],
  args: {
    title: "Self-review",
    subject: "Launch email for Pricing v2",
    writer: { name: "Writer" },
    critic: { name: "Critic" },
    rounds: [
      { critique: "Too long, no price in the subject", score: 58 },
      { critique: "Tone too formal for our list", score: 74 },
      { critique: "Clear, on brand, one call to action", score: 91 },
    ],
    passScore: 85,
    autoPlay: true,
    loop: true,
    holdMs: 2400,
    slots: 5,
    onComplete: fn(),
  },
} satisfies Meta<typeof SelfReviewLoop>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/self-review-loop-dark.mp4`): laps play, then the passed state holds and the loop restarts. */
export const Overview: Story = {};

/** Finished state (first frames of the recording). */
export const Passed: Story = { args: { autoPlay: false } };

export const NotPassed: Story = {
  args: {
    autoPlay: false,
    rounds: [
      { critique: "Too long, no price in the subject", score: 58 },
      { critique: "Tone too formal for our list", score: 74 },
    ],
  },
};
