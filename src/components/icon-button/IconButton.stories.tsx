import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Copy, Ellipsis, Pin, Plus, RotateCw, Search, Settings2, ThumbsUp } from "lucide-react";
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

function RunsCard() {
  const [liked, setLiked] = useState(true);
  return (
    <section className="mb-10 w-[402px] max-w-full overflow-hidden rounded-xl border border-line bg-sunken shadow-card">
      <header className="flex h-[52px] items-center gap-[5.5px] border-b border-line pr-[11px] pl-4">
        <h3 className="mr-auto text-[10px] font-medium tracking-[0.06em] text-muted uppercase">
          Runs <span className="ml-1 text-subtle">24</span>
        </h3>
        <IconButton aria-label="Search runs"><Search /></IconButton>
        <IconButton aria-label="Filter runs"><Settings2 /></IconButton>
        <IconButton aria-label="Pin"><Pin className="rotate-45" /></IconButton>
        <IconButton aria-label="New run" variant="solid"><Plus /></IconButton>
      </header>
      <div className="px-4 pt-[14px] pb-[10px]">
        <p className="text-[13px] leading-5 text-fg">
          Summarised 14 support tickets – three mention the export timeout, so I opened a draft fix in billing-api.
        </p>
        <div className="mt-2 -ml-1 flex items-center gap-0.5">
          <IconButton aria-label="Copy" variant="ghost" size="sm"><Copy /></IconButton>
          <IconButton aria-label="Good response" variant="ghost" size="sm" pressed={liked} onClick={() => setLiked((v) => !v)}>
            <ThumbsUp />
          </IconButton>
          <IconButton aria-label="Regenerate" variant="ghost" size="sm" disabled><RotateCw /></IconButton>
          <IconButton aria-label="More" variant="ghost" size="sm"><Ellipsis /></IconButton>
        </div>
      </div>
    </section>
  );
}

/** Mirrors the reference recording (`videos/components/icon-button-dark.mp4`). */
export const Overview: Story = { render: () => <RunsCard /> };

export const Solid: Story = { args: { variant: "solid", children: <Plus />, "aria-label": "New run" } };
export const Ghost: Story = { args: { variant: "ghost", size: "sm", children: <Copy />, "aria-label": "Copy" } };
export const Pressed: Story = { args: { variant: "ghost", size: "sm", pressed: true, children: <ThumbsUp />, "aria-label": "Good response" } };
export const Loading: Story = { args: { loading: true } };
export const Disabled: Story = { args: { disabled: true } };
