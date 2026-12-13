import type { Meta, StoryObj } from "@storybook/react-vite";
import { Separator } from "./Separator";

const meta = {
  title: "Primitives/Separator",
  component: Separator,
  tags: ["autodocs"],
  args: { orientation: "horizontal", decorative: true, tone: "default", labelAlign: "center" },
  argTypes: {
    orientation: { control: "inline-radio", options: ["horizontal", "vertical"] },
    tone: { control: "inline-radio", options: ["default", "strong"] },
    labelAlign: { control: "inline-radio", options: ["start", "center", "end"] },
    label: { control: "text" },
  },
} satisfies Meta<typeof Separator>;

export default meta;
type Story = StoryObj<typeof meta>;

interface Run {
  name: string;
  meta: string;
}
const groups: { label: string; runs: Run[] }[] = [
  {
    label: "Today",
    runs: [
      { name: "Sync invoices to billing-api", meta: "14:02 · 3m 12s" },
      { name: "Draft replies for 14 tickets", meta: "11:40 · 58s" },
    ],
  },
  {
    label: "Earlier",
    runs: [
      { name: "Weekly usage report", meta: "Mon · 4m 05s" },
      { name: "Migrate webhooks to v2", meta: "Sun · failed" },
    ],
  },
];
const stats = ["12 runs", "1 failed", "41 min"];

/** Mirrors the reference recording (`videos/components/separator-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <section aria-label="Run history" className="w-[400px] max-w-full overflow-hidden rounded-[10px] bg-sunken ring-card">
      <header className="flex h-12 items-center justify-between px-4">
        <h3 className="text-[10px] font-medium uppercase tracking-[0.5px] text-fg-soft">Run history</h3>
        <div className="flex h-4 items-center gap-2 text-xs tabular-nums text-subtle">
          {stats.map((s, i) => (
            <span key={s} className="contents">
              {i > 0 && <Separator {...args} label={undefined} orientation="vertical" />}
              <span>{s}</span>
            </span>
          ))}
        </div>
      </header>
      <Separator {...args} label={undefined} orientation="horizontal" />
      <div className="pb-1.5 pt-2.5">
        {groups.map((g, gi) => (
          <div key={g.label} className={gi > 0 ? "mt-[10px]" : undefined}>
            <Separator {...args} orientation="horizontal" label={g.label} className="px-4" />
            <ul>
              {g.runs.map((r) => (
                <li key={r.name} className="flex h-10 items-center justify-between px-4">
                  <span className="text-[13px] text-fg">{r.name}</span>
                  <span className="text-xs tabular-nums text-subtle">{r.meta}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  ),
};

export const Horizontal: Story = {
  render: (args) => (
    <div className="w-[320px]">
      <Separator {...args} />
    </div>
  ),
};

export const Labeled: Story = {
  args: { label: "Today" },
  render: (args) => (
    <div className="w-[320px]">
      <Separator {...args} />
    </div>
  ),
};

export const Vertical: Story = {
  args: { orientation: "vertical" },
  render: (args) => (
    <div className="flex h-4 items-center gap-2 text-[13px] text-muted">
      <span>12 runs</span>
      <Separator {...args} />
      <span>1 failed</span>
      <Separator {...args} />
      <span>41 min</span>
    </div>
  ),
};
