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
        className="h-[25px] gap-[2.5px] border border-line pl-[5px] pr-2 text-xs [&_svg]:size-4"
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

export const Playground: Story = {};

/** Mirrors the reference recording (`videos/components/empty-state-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="w-[440px] max-w-full">
      <p className="mb-2 px-0.5 text-[10px] leading-[22px] font-medium uppercase tracking-wider text-muted">
        Schedules <span className="ml-1 text-subtle">0</span>
      </p>
      <EmptyState {...args} className="h-[264px] justify-center pb-[51.5px]" />
      <div className="mt-3 overflow-hidden rounded-xl border border-line bg-sunken">
        <div className="border-b border-line px-3.5 py-[9px] text-[13px] text-fg">Run details</div>
        <EmptyState
          variant="bare"
          icon={<RunChart />}
          title="Nothing open"
          description="Pick a run to see its steps, tokens and cost."
          className="[&_p]:max-w-none"
        />
      </div>
    </div>
  ),
};

export const Bare: Story = { args: { variant: "bare" } };
