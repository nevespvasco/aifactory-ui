import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Copy, Ellipsis, RotateCw, Search, Share2, Settings2, ThumbsUp } from "lucide-react";
import { useState, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Tooltip, TooltipProvider } from "./Tooltip";

const meta = {
  title: "Overlays/Tooltip",
  component: Tooltip,
  tags: ["autodocs"],
  args: { content: "Search runs", shortcut: "⌘K", side: "bottom", align: "center", onOpenChange: fn(), children: null },
  argTypes: {
    side: { control: "inline-radio", options: ["top", "right", "bottom", "left"] },
    align: { control: "inline-radio", options: ["start", "center", "end"] },
    children: { control: false },
  },
  decorators: [(Story) => <TooltipProvider delayDuration={700}><Story /></TooltipProvider>],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

const TiltedPin = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <g transform="rotate(45 12 12)">
      <path d="M12 17v5" />
      <path d="M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </g>
  </svg>
);

const ToolButton = ({ className, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    className={cn(
      "group ring-card inline-flex size-7 items-center justify-center rounded-sm bg-surface text-subtle transition-[color,box-shadow,background-color] hover:text-fg hover:[box-shadow:0_0_0_0.5px_rgb(255_255_255/0.16),0_1px_2px_rgb(0_0_0/0.4)] aria-pressed:bg-white/9 [&_svg]:size-[15px] [&_svg]:stroke-[1.75]",
      className,
    )}
    {...props}
  >
    <span className="inline-flex text-subtle transition-colors group-hover:text-fg">{children}</span>
  </button>
);

const ActionButton = ({ active, children, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) => (
  <button
    type="button"
    aria-pressed={active}
    className={cn(
      "group inline-flex size-6 items-center justify-center rounded-sm text-subtle transition-colors hover:bg-white/6 hover:text-fg [&_svg]:size-3.5 [&_svg]:stroke-[1.75]",
      active && "bg-white/9 text-fg",
    )}
    {...props}
  >
    <span className={cn("inline-flex transition-colors group-hover:text-fg", active ? "text-fg" : "text-subtle")}>{children}</span>
  </button>
);

const PinButton = () => {
  const [pinned, setPinned] = useState(false);
  return (
    <ToolButton aria-label="Pin run" aria-pressed={pinned} onClick={() => setPinned((value) => !value)}>
      <TiltedPin />
    </ToolButton>
  );
};

const Card = ({ children }: { children: ReactNode }) => (
  <section aria-label="Run" className="ring-card w-[400px] max-w-full rounded-[10px] bg-sunken">
    {children}
  </section>
);

/** Mirrors the reference recording (`videos/components/tooltip-dark.mp4`): the search tooltip is open. */
export const Overview: Story = {
  render: (args) => (
    <Card>
      <div className="flex h-[52px] items-center gap-3 pl-4 pr-3 shadow-[inset_0_-0.5px_0_0_rgb(255_255_255/0.08)]">
        <button type="button" className="min-w-0 flex-1 truncate text-left text-[13px] font-medium leading-5 text-white">
          Summarise last week's support tickets and draft replies for the billing team
        </button>
        <div role="group" aria-label="Run tools" className="flex shrink-0 items-center gap-1.5">
          <Tooltip {...args} portal={false} defaultOpen>
            <ToolButton aria-label="Search runs"><Search /></ToolButton>
          </Tooltip>
          <Tooltip portal={false} content="Filter" shortcut="F" onOpenChange={args.onOpenChange}>
            <ToolButton aria-label="Filter"><Settings2 /></ToolButton>
          </Tooltip>
          <Tooltip portal={false} content="Pin run" onOpenChange={args.onOpenChange}>
            <PinButton />
          </Tooltip>
          <Tooltip portal={false} content="Share" onOpenChange={args.onOpenChange}>
            <ToolButton aria-label="Share"><Share2 /></ToolButton>
          </Tooltip>
        </div>
      </div>
      <div className="px-4 pb-2.5 pt-3.5">
        <p className="text-[13px] leading-5 text-fg">
          Summarised 14 support tickets – three mention the export timeout, so I drafted a reply and opened a fix in
          billing-api.
        </p>
        <div role="group" aria-label="Reply actions" className="-ml-1 mt-2 flex items-center gap-0.5">
          <Tooltip portal={false} content="Copy" side="top" onOpenChange={args.onOpenChange}>
            <ActionButton aria-label="Copy"><Copy /></ActionButton>
          </Tooltip>
          <Tooltip portal={false} content="Good answer" side="top" onOpenChange={args.onOpenChange}>
            <ActionButton aria-label="Good answer" active><ThumbsUp /></ActionButton>
          </Tooltip>
          <Tooltip portal={false} content="Regenerate" side="top" onOpenChange={args.onOpenChange}>
            <ActionButton aria-label="Regenerate"><RotateCw /></ActionButton>
          </Tooltip>
          <Tooltip portal={false} content="More" side="top" onOpenChange={args.onOpenChange}>
            <ActionButton aria-label="More"><Ellipsis /></ActionButton>
          </Tooltip>
        </div>
      </div>
    </Card>
  ),
};

export const Playground: Story = {
  args: { defaultOpen: true },
  render: (args) => (
    <Tooltip {...args}>
      <ToolButton aria-label="Search runs"><Search /></ToolButton>
    </Tooltip>
  ),
};

export const Sides: Story = {
  render: () => (
    <div className="flex gap-16">
      {(["top", "right", "bottom", "left"] as const).map((side) => (
        <Tooltip key={side} content={`On the ${side}`} side={side} open>
          <ToolButton aria-label={side}><Search /></ToolButton>
        </Tooltip>
      ))}
    </div>
  ),
};

export const Disabled: Story = {
  args: { disabled: true },
  render: (args) => (
    <Tooltip {...args}>
      <ToolButton aria-label="Search runs"><Search /></ToolButton>
    </Tooltip>
  ),
};
