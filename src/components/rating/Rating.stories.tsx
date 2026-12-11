import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { ThumbsDown, ThumbsUp } from "lucide-react";
import { Rating } from "./Rating";

const labels = ["Poor", "Fair", "Good", "Great", "Excellent"];

const meta = {
  title: "Forms/Rating",
  component: Rating,
  tags: ["autodocs"],
  args: { defaultValue: 4, max: 5, size: "md", labels, "aria-label": "Rate this run", onValueChange: fn() },
  argTypes: { size: { control: "inline-radio", options: ["sm", "md"] } },
} satisfies Meta<typeof Rating>;

export default meta;
type Story = StoryObj<typeof meta>;

const AgentGlyph = () => (
  <svg viewBox="0 0 12 12" className="size-3" fill="#5b8def">
    {"111010101".split("").map((cell, i) =>
      cell === "1" ? <rect key={i} x={(i % 3) * 4.5} y={Math.floor(i / 3) * 4.5} width="3" height="3" rx="0.5" /> : null,
    )}
  </svg>
);

const thumb =
  "flex size-6 items-center justify-center rounded-md text-muted transition-colors duration-150 hover:bg-raised hover:text-fg [&_svg]:size-3.5 [&_svg]:stroke-[1.5]";

/** Mirrors the reference recording (`videos/components/rating-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="w-[400px] max-w-full rounded-[14px] border border-line bg-sunken">
      <div className="px-4 pb-[13px] pt-3.5">
        <div className="flex items-center gap-2.5">
          <AgentGlyph />
          <span className="text-[13px] font-medium text-fg">Research agent</span>
          <span className="-ml-0.5 text-[13px] text-subtle">2m</span>
        </div>
        <p className="mt-2 text-[13px] leading-5 text-muted">
          Three of the five competitors raised prices this quarter, by 8 to 15%. Linear and Height moved seats to annual
          billing only; the others kept monthly plans.
        </p>
        <div className="mt-2.5 flex items-center justify-between">
          <span className="text-xs text-subtle">Was this helpful?</span>
          <span className="-mr-1 flex gap-0.5">
            <button type="button" aria-label="Helpful" className={thumb}>
              <ThumbsUp />
            </button>
            <button type="button" aria-label="Not helpful" className={thumb}>
              <ThumbsDown />
            </button>
          </span>
        </div>
      </div>
      <div className="flex h-[52px] items-center border-t border-line px-4">
        <span className="w-[160px] text-[13px] font-medium text-fg">Rate this run</span>
        <Rating {...args} showLabel className="flex-1" />
      </div>
      <div className="flex h-10 items-center gap-2 border-t border-line px-4 text-xs">
        <Rating readOnly size="sm" value={4.5} aria-label="Average rating 4.5 out of 5" />
        <span className="ml-0.5 font-medium text-fg-soft">4.5</span>
        <span className="-ml-1 text-subtle">· 2,184 runs rated</span>
      </div>
    </div>
  ),
};

export const Input: Story = { args: { showLabel: true } };
export const Empty: Story = { args: { defaultValue: 0, showLabel: true } };
export const ReadOnly: Story = { args: { readOnly: true, value: 3.5, size: "sm" } };
export const Disabled: Story = { args: { disabled: true } };
