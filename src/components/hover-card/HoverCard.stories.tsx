import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { HoverCard } from "./HoverCard";

/** Dot-matrix agent mark; lit cells twinkle. */
const DotGlyph = ({ rows, size = 2.5 }: { rows: string[]; size?: number }) => (
  <span aria-hidden className="inline-grid gap-[1.5px]" style={{ gridTemplateColumns: `repeat(${rows[0]!.length}, ${size}px)` }}>
    {rows.flatMap((r, y) =>
      [...r].map((c, x) => (
        <span
          key={`${x}-${y}`}
          className={c === "1" ? "animate-pulse-soft rounded-[0.5px] bg-accent" : ""}
          style={{ width: size, height: size, animationDelay: `${((x * 7 + y * 13) % 10) * -0.16}s` }}
        />
      )),
    )}
  </span>
);

const scout = ["0010", "0110", "1110", "1110"];
const ledger = ["111", "111", "110"];
const code = "font-mono text-[12px] text-fg underline decoration-white/30 decoration-dotted decoration-1 underline-offset-[4px]";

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
  <li className="flex gap-[12px] py-[12px] text-[13px] leading-5 text-fg-soft">
    <span className="flex h-5 w-[13px] shrink-0 items-center justify-center">
      <DotGlyph rows={glyph} />
    </span>
    <p className="min-w-0 flex-1">{children}</p>
    <time className="shrink-0 pl-6 text-[12px] text-subtle">{time}</time>
  </li>
);

/** Mirrors the reference recording (`videos/components/hover-card-dark.mp4`): the card is held open over the feed. */
export const Overview: Story = {
  render: (args) => (
    <div className="h-[392px] max-w-full">
      <section className="w-[422px] max-w-full rounded-xl border border-line bg-sunken px-4 pt-[15px] pb-[5px] shadow-card">
        <h3 className="mb-[9px] text-[10px] font-medium tracking-[0.07em] text-muted uppercase">Activity</h3>
        <ul>
          <Row glyph={scout} time="2m">
            <HoverCard {...args} defaultOpen /> opened a fix for <code className={code}>export.ts</code>
          </Row>
          <Row glyph={ledger} time="14m">
            <HoverCard
              {...args}
              children="Ledger"
              avatar={<DotGlyph rows={ledger} />}
              title="Ledger"
              subtitle="Finance agent · claude-haiku-4.5"
              description="Matches invoices against payouts and flags anything that does not add up."
              stats={[
                { label: "Status", value: "Idle" },
                { label: "This week", value: "18 runs · $3.10" },
              ]}
            />{" "}
            reconciled 212 invoices and posted the totals to <code className={code}>billing-reconcile-weekly</code>
          </Row>
          <Row glyph={scout} time="1h">
            <HoverCard {...args} /> closed three duplicate issues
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
