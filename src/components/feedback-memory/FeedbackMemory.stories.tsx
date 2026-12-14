import type { Meta, StoryObj } from "@storybook/react-vite";
import { IntercomIcon, SlackIcon } from "@/illustrations/_parts/logos";
import { FeedbackMemory, type FeedbackMemoryFrame } from "./FeedbackMemory";

const intercom = { label: "Intercom", icon: <IntercomIcon /> };
const slack = { label: "#support", icon: <SlackIcon /> };

const script: FeedbackMemoryFrame[] = [
  { feedback: ["maya-mon", "jonas-tue", "priya-wed", "maya-2h", "jonas-1h"] },
  { feedback: ["maya-mon", "jonas-tue", "priya-wed"] },
  { feedback: ["maya-mon", "jonas-tue", "priya-wed", "maya-2h"], learning: "maya-2h" },
  { feedback: ["maya-mon", "jonas-tue", "priya-wed", "maya-2h"] },
  { feedback: ["maya-mon", "jonas-tue", "priya-wed", "maya-2h", "jonas-1h"], learning: "jonas-1h" },
];

const meta = {
  title: "AI/Feedback Memory",
  component: FeedbackMemory,
  tags: ["autodocs"],
  args: {
    feedback: [
      { id: "maya-mon", author: "Maya Chen", source: intercom, time: "Mon", text: "Use her name, not ‘Dear customer’", ruleId: "greet" },
      { id: "jonas-tue", author: "Jonas Weber", source: intercom, time: "Tue", text: "Don't promise a refund date", ruleId: "refunds" },
      { id: "priya-wed", author: "Priya Raman", source: slack, time: "Wed", text: "Again ‘Dear customer’ – use names", ruleId: "greet" },
      { id: "maya-2h", author: "Maya Chen", source: slack, time: "2h", text: "Way too long, nobody reads this", ruleId: "short" },
      // synthetic: not in recording (the frame after the captured rest state)
      { id: "jonas-1h", author: "Jonas Weber", source: intercom, time: "1h", text: "Three lines would have done it", ruleId: "short" },
    ],
    rules: [
      { id: "greet", title: "Greet customers by first name", tag: "Tone", color: "#2f7ff0", uses: 41 },
      { id: "refunds", title: "Never promise refund dates", tag: "Refunds", color: "#8b5cf6", uses: 12 },
      // synthetic: not in recording
      { id: "short", title: "Keep replies under five lines", tag: "Length", color: "#5fc88a", uses: 3 },
    ],
    autoPlay: true,
    script,
  },
} satisfies Meta<typeof FeedbackMemory>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The demo loops: the feedback list resets, a new correction arrives, Writer learns it and links it to a rule. */
export const Overview: Story = {};

/** A still view of everything learned so far. */
export const Learned: Story = { args: { autoPlay: false } };

/** One correction still being learned. */
export const Learning: Story = {
  args: { autoPlay: false, script: undefined },
  render: (args) => (
    <FeedbackMemory {...args} feedback={args.feedback.slice(0, 4).map((f) => (f.id === "maya-2h" ? { ...f, ruleId: undefined } : f))} />
  ),
};

export const Empty: Story = { args: { autoPlay: false, feedback: [] } };
