import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CalendarDays, Plus } from "lucide-react";
import { Button } from "@/components/button";
import { EmptyState } from "./EmptyState";

/** Rounded-square line chart glyph used by the recording's "Run details" panel. */
const RunChart = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="5" />
    <path d="M7 14l4.5-4 2.5 3 3.5-3.5" />
  </svg>
);

const meta = {
  title: "Primitives/Empty State",
  component: EmptyState,
  tags: ["autodocs"],
  args: {
    icon: <CalendarDays />,
    title: "No schedules yet",
    description: "Runs you ask an agent to repeat show up here, with their next time.",
    action: (
      <Button
        size="sm"
        leadingIcon={<Plus />}
        onClick={fn()}
        animateOnMount
        className="h-6 gap-1 rounded-[6px] pl-[7.5px] pr-[9px] text-xs [&_svg]:size-3.5"
      >
        New schedule
      </Button>
    ),
  },
  argTypes: {
    variant: { control: "inline-radio", options: ["card", "bare"] },
    icon: { control: false },
    action: { control: false },
  },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/empty-state-dark.mp4`): a card and a bare state inside a panel. */
export const Playground: Story = {
  render: (args) => (
    <div className="w-[440px] max-w-full">
      <h3 className="mb-[7px] px-0.5 text-[10px] leading-[22px] font-medium uppercase tracking-[0.5px] text-white/62">
        Schedules <span className="ml-1.5 text-white/[0.28]">0</span>
      </h3>
      <EmptyState {...args} className="h-[264px]" />
      <aside aria-label="Run details" className="ring-card mt-3 overflow-hidden rounded-[0.625rem] bg-[#141416]">
        <div className="flex h-10 items-center px-3.5 text-[13px] font-medium text-white/90 shadow-[inset_0_-0.5px_0_0_rgb(255_255_255/0.08)]">
          Run details
        </div>
        <EmptyState
          variant="bare"
          icon={<RunChart />}
          title="Nothing open"
          description="Pick a run to see its steps, tokens and cost."
          className="[&_p]:max-w-none"
        />
      </aside>
    </div>
  ),
};

/** The card on its own. */
export const Card: Story = {};

export const Bare: Story = { args: { variant: "bare" } };
