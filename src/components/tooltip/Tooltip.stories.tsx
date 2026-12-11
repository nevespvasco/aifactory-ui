import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Copy, Ellipsis, Pin, RotateCw, Search, Share2, Settings2, ThumbsUp } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";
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
  decorators: [(Story) => <TooltipProvider><Story /></TooltipProvider>],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

const ToolButton = ({ className, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button
    type="button"
    className={cn(
      "inline-flex size-[29px] items-center justify-center rounded-md border border-line bg-surface text-muted transition-colors duration-150 hover:bg-raised hover:text-fg [&_svg]:size-[15px] [&_svg]:stroke-[1.75]",
      className,
    )}
    {...props}
  />
);

const ActionButton = ({ active, ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) => (
  <button
    type="button"
    aria-pressed={active}
    className={cn(
      "inline-flex size-6 items-center justify-center rounded-sm text-subtle transition-colors duration-150 hover:bg-raised hover:text-fg [&_svg]:size-3.5 [&_svg]:stroke-[1.75]",
      active && "bg-raised text-fg",
    )}
    {...props}
  />
);

const Card = ({ children }: { children: ReactNode }) => (
  <div className="w-[400px] max-w-full overflow-hidden rounded-xl border border-line bg-sunken shadow-card">{children}</div>
);

/** Mirrors the reference recording (`videos/components/tooltip-dark.mp4`): the search tooltip is open. */
export const Overview: Story = {
  render: (args) => (
    <Card>
      <div className="flex h-[52px] items-center gap-[5px] border-b border-line pl-4 pr-[11px]">
        <p className="mr-auto truncate pr-2 text-[13px] font-medium text-fg">Summarise last week's support tic...</p>
        <Tooltip {...args} defaultOpen>
          <ToolButton aria-label="Search runs"><Search /></ToolButton>
        </Tooltip>
        <Tooltip content="Filters" shortcut="F" onOpenChange={args.onOpenChange}>
          <ToolButton aria-label="Filters"><Settings2 /></ToolButton>
        </Tooltip>
        <Tooltip content="Pin run" onOpenChange={args.onOpenChange}>
          <ToolButton aria-label="Pin run"><Pin className="rotate-45" /></ToolButton>
        </Tooltip>
        <Tooltip content="Share" onOpenChange={args.onOpenChange}>
          <ToolButton aria-label="Share"><Share2 /></ToolButton>
        </Tooltip>
      </div>
      <div className="px-4 pb-2.5 pt-[14px]">
        <p className="text-[13px] leading-5 text-fg">
          Summarised 14 support tickets – three mention the export timeout, so I drafted a reply and opened a fix in
          billing-api.
        </p>
        <div className="-ml-0.5 mt-2 flex items-center gap-0.5">
          <Tooltip content="Copy" side="top" onOpenChange={args.onOpenChange}>
            <ActionButton aria-label="Copy"><Copy /></ActionButton>
          </Tooltip>
          <Tooltip content="Good response" side="top" onOpenChange={args.onOpenChange}>
            <ActionButton aria-label="Good response" active><ThumbsUp /></ActionButton>
          </Tooltip>
          <Tooltip content="Regenerate" side="top" onOpenChange={args.onOpenChange}>
            <ActionButton aria-label="Regenerate"><RotateCw /></ActionButton>
          </Tooltip>
          <Tooltip content="More" side="top" onOpenChange={args.onOpenChange}>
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
