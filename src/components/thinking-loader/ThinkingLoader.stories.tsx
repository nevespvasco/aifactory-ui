import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ThinkingLoader } from "./ThinkingLoader";

const steps = ["Thinking", "Searching the web", "Reading 12 sources"];

const meta = {
  title: "AI/Thinking Loader",
  component: ThinkingLoader,
  tags: ["autodocs"],
  args: { steps, autoPlay: true, stepDuration: 1900, typingSpeed: 38, loop: true, onStepChange: fn() },
  argTypes: {
    activeStep: { control: { type: "number", min: 0, max: 2 } },
    stepDuration: { control: { type: "number", min: 200, step: 100 } },
    typingSpeed: { control: { type: "number", min: 10, step: 5 } },
  },
} satisfies Meta<typeof ThinkingLoader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** Mirrors the reference recording (`videos/components/thinking-loader-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="flex w-full max-w-[420px] flex-col items-end gap-[18px]">
      <div className="rounded-[10px] bg-[#2a2a2c] px-3 py-2 text-[13px] leading-5 text-fg-soft">
        Which CRM fits a 10-person sales team best?
      </div>
      <div className="self-start">
        <ThinkingLoader {...args} />
      </div>
    </div>
  ),
};

export const SingleStep: Story = { args: { steps: ["Thinking"], autoPlay: false } };
export const Controlled: Story = { args: { autoPlay: false, activeStep: 2 } };
