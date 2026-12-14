import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { cn } from "@/lib/cn";
import { HoverCard } from "./HoverCard";

/** Dot-matrix agent mark; lit cells pulse in a diagonal wave. */
const DotGlyph = ({ rows, still }: { rows: string[]; still?: boolean }) => (
  <span aria-hidden className="inline-grid grid-cols-[repeat(3,3px)] gap-[1.5px]">
    {rows.flatMap((r, y) =>
      [...r].map((c, x) =>
        c === "1" ? (
          <i
            key={`${x}-${y}`}
            className={cn("size-[3px] rounded-[1px] bg-[#4d8dff]/85 light:bg-[#3883e8]", !still && "animate-[ui-pixel_1.2s_ease-in-out_infinite_both]")}
            style={still ? undefined : { animationDelay: `${(x + y) * 0.12}s` }}
          />
        ) : (
          <i key={`${x}-${y}`} className="size-[3px]" />
        ),
      ),
    )}
  </span>
);

const scout = ["010", "111", "111"];
const ledger = ["111", "111", "101"];
const code = "font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[12px] leading-none font-normal text-fg";
const linkLine = "underline decoration-white/30 decoration-dotted decoration-1 underline-offset-4 transition-[text-decoration-color] duration-[120ms] hover:decoration-white/60";

const meta = {
  title: "Overlays/Hover Card",
  component: HoverCard,
  tags: ["autodocs"],
  args: {
    children: "Scout",
    avatar: <DotGlyph rows={scout} />,
    title: "Scout",
    subtitle: "Research agent · claude-sonnet-4.5",
    description: "Reads new issues, finds the cause and drafts a fix for the billing team.",
    stats: [
      { label: "Status", value: "Running · 2/3 tasks" },
      { label: "This week", value: "41 runs · $12.40" },
    ],
    action: { label: "Open agent", onClick: fn() },
    onOpenChange: fn(),
    onClick: fn(),
  },
  argTypes: { avatar: { control: false }, children: { control: "text" } },
} satisfies Meta<typeof HoverCard>;

export default meta;
type Story = StoryObj<typeof meta>;

const Row = ({ glyph, time, children }: { glyph: string[]; time: string; children: React.ReactNode }) => (
  <li className="flex gap-2.5 py-3 text-[13px] leading-[21px] text-fg-soft">
    <span className="flex h-[21px] w-4 shrink-0 items-center justify-center">
      <DotGlyph rows={glyph} still={glyph === ledger} />
    </span>
    <p className="min-w-0 flex-1">{children}</p>
    <time className="shrink-0 pt-[2.5px] text-[12px] leading-[15px] text-subtle tabular-nums">{time}</time>
  </li>
);

const Link = ({ children }: { children: React.ReactNode }) => (
  <a href="#" onClick={(e) => e.preventDefault()} className={`${code} ${linkLine}`}>
    {children}
  </a>
);

/**
 * Mirrors the reference recording (`videos/components/hover-card-dark.mp4`): the first card is held open over the feed
 * (controlled `open`) and lets the pointer through to the rows under it, except on its action.
 */
export const Overview: Story = {
  args: { openDelay: 640, action: { label: "Open agent", href: "#", onClick: fn() } },
  render: (args) => (
    <div className="h-[392px] max-w-full">
      <section aria-label="Activity" className="w-[420px] max-w-full rounded-[10px] bg-sunken px-4 pt-[18px] pb-[6.5px] ring-card">
        <h3 className="mb-[14.5px] text-[10px] leading-3 font-medium tracking-[0.5px] text-muted uppercase">Activity</h3>
        <ul>
          <Row glyph={scout} time="2m">
            <HoverCard {...args} open passThrough /> opened a fix for <Link>export.ts</Link>
          </Row>
          <Row glyph={ledger} time="14m">
            <HoverCard
              {...args}
              children="Ledger"
              avatar={<DotGlyph rows={ledger} still />}
              title="Ledger"
              subtitle="Finance agent · claude-haiku-4.5"
              description="Matches invoices against payouts and flags anything that does not add up."
              stats={[
                { label: "Status", value: "Idle" },
                { label: "This week", value: "18 runs · $3.10" },
              ]}
            />{" finished the weekly report "}
            <Link>cost-report-w45.csv</Link>
          </Row>
          <Row glyph={scout} time="1h">
            <HoverCard {...args} /> is drafting replies to 14 support tickets
          </Row>
        </ul>
      </section>
    </div>
  ),
};

export const Inline: Story = {
  render: (args) => (
    <p className="text-[14px] text-fg-soft">
      Hover <HoverCard {...args} /> to preview the agent.
    </p>
  ),
};

export const Minimal: Story = {
  args: { stats: undefined, action: undefined, avatar: undefined, subtitle: undefined, defaultOpen: true },
  render: (args) => (
    <div className="h-[200px] text-[14px] text-fg-soft">
      Owned by <HoverCard {...args} />
    </div>
  ),
};

/** Open state owned by the app; the trigger forwards `onClick`. */
export const Controlled: Story = {
  render: (args) => {
    const [open, setOpen] = useState(true);
    return (
      <div className="h-[200px] text-[14px] text-fg-soft">
        <button type="button" className="mb-3 block text-fg" onClick={() => setOpen((o) => !o)}>
          {open ? "Close" : "Open"} the card
        </button>
        Owned by{" "}
        <HoverCard
          {...args}
          open={open}
          onOpenChange={(v) => {
            setOpen(v);
            args.onOpenChange?.(v);
          }}
        />
      </div>
    );
  },
};
