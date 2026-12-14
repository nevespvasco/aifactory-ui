import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Copy, Pin, Plus, RotateCw, Search, Settings2, ThumbsUp } from "lucide-react";
import { IconButton } from "./IconButton";

const meta = {
  title: "Primitives/Icon Button",
  component: IconButton,
  tags: ["autodocs"],
  args: { "aria-label": "Search", children: <Search />, variant: "secondary", size: "md", onClick: fn() },
  argTypes: {
    variant: { control: "inline-radio", options: ["secondary", "ghost", "solid"] },
    size: { control: "inline-radio", options: ["sm", "md", "lg"] },
    children: { control: false },
  },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

const MoreDots = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" aria-hidden>
    <path d="M6.25 12h.01M12 12h.01M17.75 12h.01" />
  </svg>
);

function RunsCard() {
  const [liked, setLiked] = useState(true);
  const [pinned, setPinned] = useState(false);
  return (
    <section className="mb-10 w-[400px] max-w-full overflow-hidden rounded-[10px] bg-[#141416] ring-card light:bg-surface">
      <header className="flex h-[52px] items-center gap-[6px] pr-3 pl-4 [box-shadow:inset_0_-0.5px_0_0_rgb(255_255_255/0.08)] light:[box-shadow:inset_0_-0.5px_0_0_rgb(0_0_0/0.06)]">
        <h3 className="mr-auto text-[10px] leading-3 font-medium tracking-[0.5px] text-white/62 uppercase">
          Runs<span className="ml-1.5 text-white/50 light:text-black/60 tabular-nums">{pinned ? 3 : 24}</span>
        </h3>
        <IconButton aria-label="Search runs"><Search /></IconButton>
        <IconButton aria-label="Filter"><Settings2 /></IconButton>
        <IconButton aria-label="Pinned runs only" pressed={pinned} onClick={() => setPinned((v) => !v)}><Pin /></IconButton>
        <IconButton aria-label="New run" variant="solid"><Plus /></IconButton>
      </header>
      <div className="px-4 pt-[14px] pb-[10px]">
        <p className="text-[13px] leading-5 text-white/90">
          Summarised 14 support tickets – three mention the export timeout, so I opened a draft fix in billing-api.
        </p>
        <div className="mt-2 -ml-1 flex items-center gap-0.5">
          <IconButton aria-label="Copy" variant="ghost" size="sm"><Copy /></IconButton>
          <IconButton aria-label="Good answer" variant="ghost" size="sm" pressed={liked} onClick={() => setLiked((v) => !v)}>
            <ThumbsUp />
          </IconButton>
          <IconButton aria-label="Regenerate" variant="ghost" size="sm" disabled><RotateCw /></IconButton>
          <IconButton aria-label="More" variant="ghost" size="sm"><MoreDots /></IconButton>
        </div>
      </div>
    </section>
  );
}

/** Mirrors the reference recording (`videos/components/icon-button-dark.mp4`). */
export const Overview: Story = { render: () => <RunsCard /> };

export const Solid: Story = { args: { variant: "solid", children: <Plus />, "aria-label": "New run" } };
export const Ghost: Story = { args: { variant: "ghost", size: "sm", children: <Copy />, "aria-label": "Copy" } };
export const Pressed: Story = { args: { variant: "ghost", size: "sm", pressed: true, children: <ThumbsUp />, "aria-label": "Good answer" } };
export const Loading: Story = { args: { loading: true } };
export const Disabled: Story = { args: { disabled: true } };
