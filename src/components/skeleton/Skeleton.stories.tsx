import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { cn } from "@/lib/cn";
import { Skeleton } from "./Skeleton";

const meta = {
  title: "Primitives/Skeleton",
  component: Skeleton,
  tags: ["autodocs"],
  args: { shape: "line", width: 212, animated: false, delay: 0 },
  argTypes: {
    shape: { control: "inline-radio", options: ["line", "block", "circle"] },
    width: { control: "number" },
    height: { control: "number" },
  },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

const rows = [
  { title: 212, sub: 136, name: "Summarize competitor pricing pages", detail: "Research agent · 14 sources", when: "2m", color: "#044fb5", dots: [0, 1, 2, 4, 6, 8] },
  { title: 164, sub: 124, name: "Triage new support tickets", detail: "Support agent · 23 tickets", when: "8m", color: "#9048cf", dots: [3, 5, 6, 7, 8] },
  { title: 176, sub: 104, name: "Review pull request #482", detail: "Code agent · 6 files", when: "21m", color: "#13a392", dots: [1, 3, 4, 5, 6, 8] },
  { title: 196, sub: 112, name: "Draft the weekly product digest", detail: "Writer agent · 1 draft", when: "1h", color: "#dc7e2c", dots: [1, 3, 5, 6, 7, 8] },
  { title: 128, sub: 128, name: "Sync CRM contacts", detail: "Ops agent · 312 records", when: "3h", color: "#5bbf84", dots: [0, 1, 2, 4, 6, 8] },
];

function DotIcon({ color, dots }: { color: string; dots: number[] }) {
  return (
    <span aria-hidden className="relative mt-0.5 size-4 shrink-0">
      {dots.map((d) => (
        <i
          key={d}
          className="absolute size-[3px] rounded-[1px]"
          style={{ left: 2 + (d % 3) * 4.5, top: 2 + Math.floor(d / 3) * 4.5, background: color }}
        />
      ))}
    </span>
  );
}

function RecentRuns({ initial = "loading", animated = true }: { initial?: "data" | "loading"; animated?: boolean }) {
  const [view, setView] = useState(initial);
  const loading = view === "loading";
  return (
    <section aria-label="Recent runs" className="w-[420px] max-w-full overflow-hidden rounded-[10px] bg-sunken ring-card">
      <header className="flex h-12 items-center justify-between pl-4 pr-2.5 shadow-[inset_0_-0.5px_0_0_rgb(255_255_255/0.08)]">
        <h3 className="text-[13px] font-medium text-fg">Recent runs</h3>
        <div role="group" aria-label="Preview state" className="flex gap-0.5 rounded-[8px] bg-white/6 p-0.5">
          {([["data", "Data"], ["loading", "Loading"]] as const).map(([v, label]) => (
            <button
              key={v}
              type="button"
              aria-pressed={view === v}
              onClick={() => setView(v)}
              className={cn(
                "h-6 rounded-[6px] px-2.5 text-[12px] font-medium transition-colors duration-75",
                view === v ? "bg-white/12 text-fg" : "text-muted hover:text-fg",
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </header>
      <div
        key={view}
        {...(loading ? { role: "status", "aria-label": "Loading runs", "aria-busy": true } : {})}
        className={cn("py-1", loading && "animate-[ui-in_0.3s_ease_0.15s_both] [--in-y:0px]")}
      >
        {rows.map((r, i) => (
          <div
            key={r.name}
            className={cn("flex h-14 items-start gap-3 px-4 py-2.5", i > 0 && "shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)]")}
          >
            {loading ? (
              <>
                <Skeleton shape="block" animated={animated} delay={i * 80} className="mt-0.5" />
                <div className="flex flex-1 flex-col">
                  <div className="flex h-5 items-center">
                    <Skeleton width={r.title} animated={animated} delay={i * 80} />
                  </div>
                  <div className="flex h-4 items-center">
                    <Skeleton width={r.sub} height={8} animated={animated} delay={i * 80} />
                  </div>
                </div>
                <div className="flex h-5 min-w-6 items-center justify-end">
                  <Skeleton width={20} height={8} animated={animated} delay={i * 80} />
                </div>
              </>
            ) : (
              <>
                <DotIcon color={r.color} dots={r.dots} />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="text-[13px] leading-5 text-fg">{r.name}</span>
                  <span className="text-[12px] leading-4 text-muted">{r.detail}</span>
                </div>
                <span className="min-w-6 text-right text-[12px] tabular-nums leading-5 text-white/50 light:text-black/60">{r.when}</span>
              </>
            )}
          </div>
        ))}
      </div>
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
