import type { Meta, StoryObj } from "@storybook/react-vite";
import { File, Globe } from "lucide-react";
import { ScrollArea } from "./ScrollArea";

const meta = {
  title: "Primitives/Scroll Area",
  component: ScrollArea,
  tags: ["autodocs"],
  args: { orientation: "vertical", type: "hover", fade: true, children: null },
  argTypes: {
    orientation: { control: "inline-radio", options: ["vertical", "horizontal", "both"] },
    type: { control: "inline-radio", options: ["hover", "scroll", "always", "auto"] },
    children: { control: false },
  },
} satisfies Meta<typeof ScrollArea>;

export default meta;
type Story = StoryObj<typeof meta>;

const sources = [
  { title: "Pricing changes for usage-based plans in 2026", site: "stripe.com", time: "4 min" },
  { title: "How teams budget for LLM inference", site: "a16z.com", time: "9 min" },
  { title: "Token pricing across providers, compared", site: "artificialanalysis.ai", time: "6 min" },
  { title: "Seat-based vs. usage-based: what customers prefer", site: "openviewpartners.com", time: "7 min" },
  { title: "Q3 billing export", time: "2 min" },
  { title: "Pricing page teardown: 40 SaaS companies", site: "growthunhinged.com", time: "11 min" },
  { title: "Customer interviews, round 2", time: "8 min" },
  { title: "Metered billing in practice", site: "orb.com", time: "5 min" },
  { title: "The economics of AI credits", site: "kyleharrison.co", time: "6 min" },
  { title: "Draft pricing proposal", time: "3 min" },
  { title: "Free tier abuse and how to cap it", site: "clerk.com", time: "4 min" },
  { title: "Competitor plan matrix", site: "notion.so", time: "5 min" },
];
const files = ["billing-q3.csv", "pricing-draft.pdf", "interviews.txt", "plan-matrix.xlsx", "notes.md"];

/** Mirrors the reference recording (`videos/components/scroll-area-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <section className="w-[380px] max-w-full overflow-hidden rounded-[10px] bg-sunken ring-card">
      <header className="flex h-11 items-center justify-between px-4 shadow-[inset_0_-0.5px_0_0_rgb(255_255_255/0.08)]">
        <h3 className="m-0 text-[10px] font-medium uppercase tracking-[0.5px] text-fg-soft">Sources</h3>
        <span className="text-[12px] tabular-nums text-muted">{sources.length} read</span>
      </header>
      <ScrollArea {...args} fade={24} orientation="vertical" maxHeight={240} aria-label="Sources">
        <ul className="m-0 list-none px-4 py-1">
          {sources.map((s) => (
            <li key={s.title} className="flex h-[52px] items-center gap-2.5">
              <Globe className="size-4 shrink-0 text-muted" strokeWidth={1.5} />
              <div className="min-h-[33px] min-w-0 flex-1">
                <p className="m-0 truncate text-[13px] leading-4 text-fg">{s.title}</p>
                {s.site && <p className="m-0 mt-0.5 truncate text-[12px] leading-[15px] text-muted">{s.site}</p>}
              </div>
              <span className="min-w-[31.5px] text-[12px] tabular-nums leading-[15px] text-muted">{s.time}</span>
            </li>
          ))}
        </ul>
      </ScrollArea>
      <footer className="shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)]">
        <ScrollArea {...args} orientation="horizontal" aria-label="Attached files">
          <ul className="m-0 flex w-max list-none gap-1.5 px-4 pb-3.5 pt-3">
            {files.map((f) => (
              <li key={f} className="flex h-7 items-center gap-1.5 rounded-[6px] bg-[#1f1f22] light:bg-[#ffffff] pl-2 pr-2.5 text-[12px] text-fg ring-card-strong">
                <File className="size-3.5 text-muted" strokeWidth={1.5} />
                {f}
              </li>
            ))}
          </ul>
        </ScrollArea>
      </footer>
    </section>
  ),
};

const Lines = ({ n, wide }: { n: number; wide?: boolean }) => (
  <div className={wide ? "w-[640px] p-3" : "p-3"}>
    {Array.from({ length: n }, (_, i) => (
      <p key={i} className="m-0 whitespace-nowrap py-1 text-[13px] text-fg-soft">
        Row {i + 1} — scroll to see the fade follow the edges.
      </p>
    ))}
  </div>
);

export const Vertical: Story = {
  args: { className: "w-[320px] rounded-lg border border-line bg-sunken", maxHeight: 180, children: <Lines n={20} /> },
};
export const Horizontal: Story = {
  args: { orientation: "horizontal", className: "w-[320px] rounded-lg border border-line bg-sunken", children: <Lines n={3} wide /> },
};
export const AlwaysVisible: Story = {
  args: { type: "always", fade: false, className: "w-[320px] rounded-lg border border-line bg-sunken", maxHeight: 180, children: <Lines n={20} /> },
};
