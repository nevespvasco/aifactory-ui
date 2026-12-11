import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { InlineDiff, type DiffSegment } from "./InlineDiff";

const segments: DiffSegment[] = [
  "Hi everyone, ",
  { id: "intro", del: "we are very excited to announce that " },
  "the new dashboard is now ",
  { id: "live", del: "available", ins: "live" },
  " for all users. It loads ",
  { id: "speed", del: "a lot faster than before", ins: "twice as fast" },
  ", and you can now export any report to CSV ",
  { id: "click", del: "with just a single", ins: "in one" },
  " click. Let us know what you think!",
];

const meta = {
  title: "AI/Inline Diff",
  component: InlineDiff,
  tags: ["autodocs"],
  args: {
    segments,
    title: "Suggested by AI · Make it shorter",
    onResolve: fn(),
    onAcceptAll: fn(),
    onRejectAll: fn(),
  },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof InlineDiff>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/inline-diff-dark.mp4`): accept, reject, accept, then the last suggestion is left open. */
export const Overview: Story = { args: { autoPlay: ["accept", "reject", "accept"] } };

/** No script: hover, click or tab to a suggestion, then press Y / N. */
export const Interactive: Story = {};
