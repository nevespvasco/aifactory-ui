import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Button } from "@/components/button";
import { ShimmerBlock, ShimmerLoader } from "./ShimmerLoader";

// Reuses: Button (Reload). Placeholder tiles use neutral gradients (no photos in the recording).
const meta = {
  title: "Motion/Shimmer Loader",
  component: ShimmerLoader,
  tags: ["autodocs"],
  args: { text: "Generating summary...", duration: 2 },
  argTypes: {
    width: { control: "text" },
    duration: { control: { type: "range", min: 0.5, max: 6, step: 0.1 } },
    baseColor: { control: "color" },
    highlightColor: { control: "color" },
  },
} satisfies Meta<typeof ShimmerLoader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = { args: { className: "text-sm" } };

const tiles = [
  "linear-gradient(135deg,#e8b88f,#dd8d62)",
  "linear-gradient(135deg,#b6c2ea,#7c90dc)",
  "linear-gradient(135deg,#bcd7bb,#70b98a)",
];

function Post() {
  return (
    <>
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-full bg-gradient-to-br from-[#8f84f7] to-[#6c6bef] text-xs font-semibold text-white">MC</span>
        <div>
          <p className="m-0 text-[13px] font-semibold leading-[18px] text-fg">Maya Chen</p>
          <p className="m-0 text-[13px] leading-[18px] text-muted">Product design · 2h</p>
        </div>
      </div>
      <p className="m-0 mt-[18px] h-[38px] text-[13px] leading-[18.5px] text-fg-soft">
        New onboarding flow is live – activation is up 18% in the first week.
      </p>
      <div className="mt-[14px] flex gap-2">
        {tiles.map((bg) => (
          <div key={bg} className="h-14 flex-1 rounded-[10px]" style={{ background: bg }} />
        ))}
      </div>
    </>
  );
}

function Skeleton() {
  return (
    <>
      <div className="flex items-center gap-2.5">
        <ShimmerBlock className="size-9 rounded-full" />
        <div className="flex flex-col gap-[6px]">
          <ShimmerBlock className="h-2.5 w-24 rounded-full" />
          <ShimmerBlock className="h-2 w-16 rounded-full" />
        </div>
      </div>
      <div className="mt-[18px] flex h-[38px] flex-col gap-2.5">
        <ShimmerBlock className="h-2.5 w-full rounded-full" />
        <ShimmerBlock className="h-2.5 w-[72%] rounded-full" />
      </div>
      <div className="mt-[14px] flex gap-2">
        {tiles.map((bg) => (
          <ShimmerBlock key={bg} className="h-14 flex-1 rounded-[10px]" />
        ))}
      </div>
    </>
  );
}

/** Mirrors the reference recording (`videos/motion/shimmer-loader-dark.mp4`): loads for 2.5s, shows the post for 3s, repeats. */
export const Overview: Story = {
  render: (args) => {
    const [loading, setLoading] = useState(true);
    const [cycle, setCycle] = useState(0);
    useEffect(() => {
      const id = window.setTimeout(() => setLoading((l) => !l), loading ? 2500 : 3000);
      return () => window.clearTimeout(id);
    }, [loading, cycle]);
    return (
      <div className="w-[320px]">
        <div className="mb-[13px] flex items-center justify-between">
          <ShimmerLoader {...args} className="text-sm" />
          <Button size="sm" className="h-8 border border-line bg-[#262629]" onClick={() => { setLoading(true); setCycle((c) => c + 1); }}>
            Reload
          </Button>
        </div>
        <div className="rounded-[18px] border border-line bg-[#232325] p-4">{loading ? <Skeleton /> : <Post />}</div>
      </div>
    );
  },
};

export const Fixed: Story = { args: { width: 200, className: "text-sm" } };

/** The sweep stops where it is. */
export const Paused: Story = { args: { className: "text-sm", paused: true } };
