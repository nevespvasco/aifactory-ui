import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FileText } from "lucide-react";
import { cn } from "@/lib/cn";
import { Skeleton } from "./Skeleton";

const meta = {
  title: "Primitives/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
  args: { shape: "line", width: 212, animated: true, delay: 0 },
  argTypes: {
    shape: { control: "inline-radio", options: ["line", "block", "circle"] },
    width: { control: "number" },
    height: { control: "number" },
  },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Title / subtitle bar widths measured from the recording. */
const rows = [
  { title: 212, sub: 136, name: "Sync invoices to billing-api", detail: "Finished in 3m 12s", when: "2m" },
  { title: 164, sub: 124, name: "Draft replies for 14 tickets", detail: "Finished in 58s", when: "1h" },
  { title: 176, sub: 104, name: "Weekly usage report", detail: "Finished in 4m 05s", when: "1d" },
  { title: 196, sub: 112, name: "Migrate webhooks to v2", detail: "Failed after 41s", when: "2d" },
  { title: 128, sub: 128, name: "Nightly reindex", detail: "Finished in 12m", when: "3d" },
];

function RecentRuns({ initial = "loading", animated = true }: { initial?: "data" | "loading"; animated?: boolean }) {
  const [view, setView] = useState(initial);
  const loading = view === "loading";
  return (
    <section className="w-[420px] max-w-full overflow-hidden rounded-xl border border-line bg-sunken shadow-card">
      <header className="flex h-12 items-center justify-between border-b border-line pl-4 pr-2.5">
        <h3 className="text-[13px] font-medium text-fg">Recent runs</h3>
        <div role="radiogroup" aria-label="View" className="flex rounded-md bg-[#232325] p-0.5">
          {(["data", "loading"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={view === v}
              onClick={() => setView(v)}
              className={cn(
                "h-6 rounded-[6px] px-2.5 text-[12px] font-medium capitalize transition-colors duration-150",
                view === v ? "bg-[#3d3d3f] text-fg shadow-button" : "text-muted hover:text-fg",
              )}
            >
              {v}
            </button>
          ))}
        </div>
      </header>
      <ul aria-busy={loading} className="py-1">
        {rows.map((r, i) => (
          <li key={r.name} className={cn("flex h-14 items-start gap-3 border-b border-line px-4 last:border-b-0", loading ? "pt-3" : "pt-4")}>
            {loading ? (
              <>
                <Skeleton shape="block" animated={animated} delay={i * 80} />
                <div className="flex flex-1 flex-col gap-2 pt-[3px]">
                  <Skeleton width={r.title} animated={animated} delay={i * 80} />
                  <Skeleton width={r.sub} height={8} animated={animated} delay={i * 80} />
                </div>
                <Skeleton width={20} height={8} className="mt-[4px]" animated={animated} delay={i * 80} />
              </>
            ) : (
              <>
                <FileText className="size-4 text-muted" strokeWidth={1.5} />
                <div className="-mt-1 flex flex-1 flex-col">
                  <span className="text-[13px] text-fg">{r.name}</span>
                  <span className="text-[12px] leading-4 text-subtle">{r.detail}</span>
                </div>
                <span className="-mt-0.5 text-[12px] text-subtle">{r.when}</span>
              </>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Mirrors the reference recording (`videos/components/skeleton-dark.mp4`). */
export const Overview: Story = { render: (args) => <RecentRuns animated={args.animated} /> };

/** The loaded list the placeholders stand in for (not shown in the recording; illustrative). */
export const Loaded: Story = { render: () => <RecentRuns initial="data" /> };

export const Shapes: Story = {
  render: (args) => (
    <div className="flex items-center gap-4">
      <Skeleton {...args} shape="circle" width={32} height={32} />
      <Skeleton {...args} shape="block" width={16} height={16} />
      <Skeleton {...args} shape="line" width={160} height={10} />
    </div>
  ),
};

export const Static: Story = { args: { animated: false } };
