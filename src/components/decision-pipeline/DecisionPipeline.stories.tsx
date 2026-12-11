import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CircleCheck, Share2, Split, ZoomIn } from "lucide-react";
import { DecisionPipeline, type PipelineStep } from "./DecisionPipeline";

const IntercomGlyph = () => (
  <svg viewBox="0 0 16 16" className="!size-4" aria-hidden>
    <rect width="16" height="16" rx="4" fill="#2f8ef5" />
    <path d="M4.5 5.5v4M6.8 4.8v5.4M9.2 4.8v5.4M11.5 5.5v4" stroke="#fff" strokeWidth="1" strokeLinecap="round" />
    <path d="M4.3 11.3c2.2 1.3 5.2 1.3 7.4 0" stroke="#fff" strokeWidth="1" strokeLinecap="round" fill="none" />
  </svg>
);
const StripeGlyph = () => (
  <svg viewBox="0 0 16 16" className="!size-4" aria-hidden>
    <rect width="16" height="16" rx="4" fill="#5b4fd6" />
    <path
      d="M10.4 6.2c-.5-.5-1.3-.8-2.2-.8-1 0-1.7.5-1.7 1.2 0 1.7 4 .8 4 2.8 0 .9-.9 1.4-2.2 1.4-1 0-2-.4-2.6-1"
      stroke="#fff"
      strokeWidth="1.5"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

const steps: PipelineStep[] = [
  {
    id: "intercom",
    kind: "input",
    title: "Intercom",
    subtitle: "Input",
    icon: <IntercomGlyph />,
    message: {
      title: "Charged twice for my plan",
      body: "Hi, I see two charges of $38 on my card from this morning. Can you refund one?",
    },
    output: "text",
  },
  {
    id: "extract",
    title: "Extract",
    subtitle: "Extraction",
    icon: <ZoomIn />,
    rows: [
      { label: "Asks", value: "Amount and plan" },
      { label: "Answer", value: "$38 · Pro", pending: true },
    ],
    latency: "0.42 ms",
    cost: "$0.00002",
    output: "amount: 38",
  },
  {
    id: "check",
    title: "Check",
    subtitle: "Fact check",
    icon: <CircleCheck />,
    rows: [
      { label: "Asks", value: "Charged twice?" },
      { label: "Answer", value: "true", pending: true, confidence: "0.97" },
    ],
    latency: "0.31 ms",
    cost: "$0.00001",
    output: "true",
  },
  {
    id: "infer",
    title: "Infer",
    subtitle: "Inference",
    icon: <Share2 />,
    rows: [
      { label: "Asks", value: "In refund policy?" },
      { label: "Answer", value: "true", pending: true, confidence: "0.92" },
    ],
    latency: "0.38 ms",
    cost: "$0.00002",
    output: "true",
  },
  {
    id: "route",
    title: "Route",
    subtitle: "Decision",
    icon: <Split className="rotate-90" />,
    rows: [
      { label: "Asks", value: "Where to send it?" },
      { label: "Answer", value: "refund", pending: true, confidence: "0.95" },
    ],
    latency: "0.29 ms",
    cost: "$0.00001",
    output: "refund",
  },
  {
    id: "refund",
    title: "Refund $38",
    subtitle: "Stripe",
    icon: <StripeGlyph />,
    rows: [
      { label: "Result", value: "Refunded", pending: true },
      { label: "Calls", value: "refunds.create", pending: true },
    ],
    latency: "212 ms",
    cost: "$0.00",
  },
];

const meta = {
  title: "Agents/Decision Pipeline",
  component: DecisionPipeline,
  tags: ["autodocs"],
  args: { steps, columns: 3, autoPlay: true, loop: false, onStepChange: fn(), onComplete: fn() },
  decorators: [
    (Story) => (
      <div className="flex min-h-[502px] max-w-full items-center">
        <Story />
      </div>
    ),
  ],
  argTypes: { steps: { control: false }, activeIndex: { control: { type: "number", min: 0, max: 6 } } },
} satisfies Meta<typeof DecisionPipeline>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/decision-pipeline-dark.mp4`). */
export const Overview: Story = {};

/** Controlled: the third step is running. */
export const Running: Story = { args: { autoPlay: false, activeIndex: 2 } };

/** Every step has answered. */
export const Complete: Story = { args: { autoPlay: false, activeIndex: 6 } };

export const Looping: Story = { args: { loop: true } };
