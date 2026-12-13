import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { useState } from "react";
import { RadioGroup } from "radix-ui";
import { motion } from "motion/react";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { Rating } from "./Rating";

const labels = ["Poor", "Fair", "Good", "Great", "Excellent"];

const meta = {
  title: "Forms/Rating",
  component: Rating,
  tags: ["autodocs"],
  args: { defaultValue: 4, max: 5, size: "md", labels, onValueChange: fn() },
  argTypes: { size: { control: "inline-radio", options: ["sm", "md"] } },
} satisfies Meta<typeof Rating>;

export default meta;
type Story = StoryObj<typeof meta>;

const cells = [
  [0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [2, 2],
];

const AgentGlyph = () => (
  <span aria-hidden className="relative ml-0.5 size-3 shrink-0">
    {cells.map(([x, y]) => (
      <i key={`${x}${y}`} className="absolute size-[3px] rounded-[1px] bg-[#4d8dff]/85" style={{ left: [0, 5, 9][x], top: [0, 5, 9][y] }} />
    ))}
  </span>
);

const thumb =
  "grid size-6 place-items-center rounded-md text-muted transition-colors hover:bg-white/6 hover:text-fg data-[state=checked]:bg-white/9 data-[state=checked]:text-fg [&_svg]:size-3.5 [&_svg]:stroke-[1.5]";

const MotionUp = motion.create(ThumbsUp);
const MotionDown = motion.create(ThumbsDown);

function Thumbs() {
  const [choice, setChoice] = useState("");
  return (
    <>
      <span className="text-xs text-muted">{choice ? "Thanks – this helps the agent improve." : "Was this helpful?"}</span>
      <RadioGroup.Root aria-label="Rate this answer" value={choice} onValueChange={setChoice} className="-mr-1 flex gap-px">
        {[
          { value: "up", label: "Good response", Icon: MotionUp },
          { value: "down", label: "Bad response", Icon: MotionDown },
        ].map(({ value, label, Icon }) => (
          <RadioGroup.Item key={value} value={value} aria-label={label} className={thumb}>
            <Icon
              key={choice === value ? "on" : "off"}
              initial={choice === value ? { transform: "scale(0.8)" } : false}
              animate={{ transform: "scale(1)" }}
              transition={{ duration: 0.46, ease: [0.22, 1, 0.36, 1] }}
            />
          </RadioGroup.Item>
        ))}
      </RadioGroup.Root>
    </>
  );
}

/** Mirrors the reference recording (`videos/components/rating-dark.mp4`). */
export const Overview: Story = {
  args: { "aria-label": undefined },
  render: (args) => (
    <section aria-label="Answer from Research agent" className="ring-card w-[400px] max-w-full rounded-[10px] bg-[#141416]">
      <div className="px-4 pt-4 pb-3">
        <div className="flex items-center gap-2.5">
          <AgentGlyph />
          <span className="text-[13px] leading-4 font-medium text-white">Research agent</span>
          <span className="-ml-0.5 text-xs text-faint">2m</span>
        </div>
        <p className="mt-2.5 text-[13px] leading-5 text-fg-soft">Three of the five competitors raised prices this quarter, by 8 to 15%. Linear and Height moved seats to annual billing only; the others kept monthly plans.</p>
        <div className="mt-2.5 flex items-center justify-between">
          <Thumbs />
        </div>
      </div>
      <div className="flex h-[52px] items-center px-4 shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)]">
        <span className="w-[164px] text-[13px] font-medium text-white">Rate this run</span>
        <Rating {...args} showLabel className="flex-1" />
      </div>
      <div className="flex h-10 items-center gap-2 px-4 text-xs shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)]">
        <Rating readOnly size="sm" value={4.5} />
        <span className="text-muted">
          <b className="font-medium text-fg">4.5</b> · 2,184 runs rated
        </span>
      </div>
    </section>
  ),
};

export const Input: Story = { args: { showLabel: true } };
export const Empty: Story = { args: { defaultValue: 0, showLabel: true } };
export const ReadOnly: Story = { args: { readOnly: true, value: 3.5, size: "sm" } };
export const Disabled: Story = { args: { disabled: true } };
