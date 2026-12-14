import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Resizable, ResizableHandle, ResizablePanel } from "./Resizable";

type Run = { title: string; meta: string; status: "running" | "done" | "failed" };
type LogLine = { time: string; text: string };

const runs: Run[] = [
  { title: "Summarize churn interviews", meta: "Running · 1m 12s", status: "running" },
  { title: "Draft Q3 pricing memo", meta: "Done · 3m 40s", status: "done" },
  { title: "Tag 214 support tickets", meta: "Done · 58s", status: "done" },
  { title: "Sync invoices to billing-api", meta: "Failed · 12s", status: "failed" },
  { title: "Weekly usage report", meta: "Done · 4m 05s", status: "done" },
];
const output =
  "Most customers who left in Q3 did so within two weeks of a price change. Five themes came up again and again: surprise overage fees, unclear credit packs, missing annual discounts, slow support replies and seats they no longer used.";
const log: LogLine[] = [
  { time: "14:02:07", text: "Read 18 interview notes from /research/churn" },
  { time: "14:02:19", text: "Grouped quotes into 5 themes" },
  { time: "14:02:44", text: "Asked billing-api for plan changes in Q3" },
  { time: "14:03:01", text: "Writing the summary …" },
];

const Label = ({ children, right }: { children: string; right?: string }) => (
  <div className="flex items-center justify-between px-[14px] pb-3 pt-3 text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-fg-soft">
    <span>{children}</span>
    {right && <span className="text-[12px] font-normal normal-case leading-3 tracking-normal tabular-nums text-muted">{right}</span>}
  </div>
);

const Dot = ({ status }: { status: Run["status"] }) =>
  status === "running" ? (
    <span
      aria-hidden
      className="size-[11px] animate-spin rounded-[50%] border border-[#4d8dff]/90 [animation-duration:0.9s]"
    />
  ) : status === "failed" ? (
    <span aria-hidden className="size-2.5 rounded-[50%] border border-[#ff6369]" />
  ) : (
    <span aria-hidden className="size-2.5 rounded-[50%] border border-white/30 bg-white/30" />
  );

function Demo({ onLayout, direction }: { onLayout?: (s: number[]) => void; direction?: "horizontal" | "vertical" }) {
  return (
    <section
      aria-label="Agent workspace"
      className="h-[340px] w-[580px] max-w-full overflow-hidden rounded-[10px] bg-sunken ring-card"
    >
      <Resizable direction={direction} onLayout={onLayout}>
        <ResizablePanel defaultSize={34} minSize={20} maxSize={60}>
          <Label right="5">Runs</Label>
          <ul className="flex flex-col gap-0.5 px-1.5">
            {runs.map((r, i) => (
              <li
                key={r.title}
                className={`flex items-center gap-2.5 rounded-[6px] px-2 pb-[7px] pt-2 ${i === 0 ? "bg-white/6 light:bg-[#000]/4" : ""}`}
              >
                <span className="flex w-2.5 items-center justify-center">
                  <Dot status={r.status} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] leading-4 text-fg">{r.title}</span>
                  <span className="mt-0.5 block text-[12px] leading-[15px] text-muted">{r.meta}</span>
                </span>
              </li>
            ))}
          </ul>
        </ResizablePanel>
        <ResizableHandle withGrip aria-label="Resize the runs list" />
        <ResizablePanel>
          <Resizable direction="vertical">
            <ResizablePanel defaultSize={62} minSize={25}>
              <Label>Output</Label>
              <div className="pl-[14px] pr-[15px]">
                <h3 className="text-[13px] font-medium leading-[20px] text-white">{runs[0]!.title}</h3>
                <p className="mt-1 text-[13px] leading-[20px] text-fg-soft">{output}</p>
              </div>
            </ResizablePanel>
            <ResizableHandle aria-label="Resize the log" />
            <ResizablePanel>
              <Label>Log</Label>
              <ul className="-translate-y-px space-y-0 px-[14px] font-[ui-monospace,SFMono-Regular,Menlo,monospace] text-[11.5px] leading-[20px]">
                {log.map((l) => (
                  <li key={l.time} className="flex gap-2.5 whitespace-nowrap">
                    <span className="tabular-nums text-white/50 light:text-black/60">{l.time}</span>
                    <span className="truncate text-fg-soft">{l.text}</span>
                  </li>
                ))}
              </ul>
            </ResizablePanel>
          </Resizable>
        </ResizablePanel>
      </Resizable>
    </section>
  );
}

const meta = {
  title: "Primitives/Resizable",
  component: Resizable,
  tags: ["autodocs"],
  args: { direction: "horizontal", onLayout: fn(), keyboardStep: 5, children: null },
  argTypes: {
    direction: { control: "inline-radio", options: ["horizontal", "vertical"] },
    children: { control: false },
  },
} satisfies Meta<typeof Resizable>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/resizable-dark.mp4`). */
export const Overview: Story = {
  render: (args) => <Demo onLayout={args.onLayout} />,
};

export const Vertical: Story = {
  render: (args) => (
    <div className="h-[340px] w-[420px] overflow-hidden rounded-xl border border-line bg-sunken">
      <Resizable direction="vertical" onLayout={args.onLayout}>
        <ResizablePanel defaultSize={40} minSize={20}>
          <Label>Output</Label>
        </ResizablePanel>
        <ResizableHandle withGrip />
        <ResizablePanel minSize={15}>
          <Label>Log</Label>
        </ResizablePanel>
      </Resizable>
    </div>
  ),
};

/** The app owns the panel sizes through `sizes` / `onSizesChange`. */
export const Controlled: Story = {
  render: (args) => {
    const [sizes, setSizes] = useState([30, 70]);
    return (
      <div className="w-[420px]">
        <div className="h-[200px] overflow-hidden rounded-xl border border-line bg-sunken">
          <Resizable sizes={sizes} onSizesChange={setSizes} onLayout={args.onLayout}>
            <ResizablePanel minSize={15}>
              <Label>Runs</Label>
            </ResizablePanel>
            <ResizableHandle withGrip aria-label="Resize panels" />
            <ResizablePanel minSize={15}>
              <Label>Output</Label>
            </ResizablePanel>
          </Resizable>
        </div>
        <p className="mt-2 text-[12px] text-subtle">{sizes.map((s) => `${Math.round(s)}%`).join(" / ")}</p>
        <button type="button" className="mt-1 text-[12px] text-fg-soft underline" onClick={() => setSizes([50, 50])}>Reset to 50 / 50</button>
      </div>
    );
  },
};
