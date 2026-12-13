import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ThinkingLoader } from "./ThinkingLoader";

const steps = ["Thinking", "Searching the web", "Reading 12 sources"];

const meta = {
  title: "AI/Thinking Loader",
  component: ThinkingLoader,
  tags: ["autodocs"],
  args: { steps, autoPlay: true, stepDuration: 2000, loop: true, onStepChange: fn() },
  argTypes: {
    activeStep: { control: { type: "number", min: 0, max: 2 } },
    stepDuration: { control: { type: "number", min: 200, step: 100 } },
  },
} satisfies Meta<typeof ThinkingLoader>;

export default meta;
type Story = StoryObj<typeof meta>;

const render: Story["render"] = (args) => (
  <div className="flex w-[420px] max-w-full flex-col items-end gap-[18px]">
    <div className="rounded-[10px] bg-fill px-3 py-2.5 text-[13px] leading-4 text-fg">
      Which CRM fits a 10-person sales team best?
    </div>
    <div className="self-start">
      <ThinkingLoader {...args} />
    </div>
  </div>
);

export const Playground: Story = { render };

/** Mirrors the reference recording (`videos/components/thinking-loader-dark.mp4`). */
export const Overview: Story = { render };

export const SingleStep: Story = { args: { steps: ["Thinking"], autoPlay: false } };
export const Controlled: Story = { args: { autoPlay: false, activeStep: 2 } };
