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
  <div className="flex items-center justify-between px-[14px] pb-2 pt-2 text-[11px] font-medium uppercase tracking-[0.05em] text-[#a8a8aa]">
    <span>{children}</span>
    {right && <span>{right}</span>}
  </div>
);

const Dot = ({ status }: { status: Run["status"] }) =>
  status === "running" ? (
    <span
      aria-hidden
      className="size-2.5 animate-spin rounded-full"
      style={{ border: "1.5px solid #2b3d66", borderTopColor: "#5b8def" }}
    />
  ) : status === "failed" ? (
    <span aria-hidden className="size-2.5 rounded-full" style={{ border: "1.5px solid #e5645a" }} />
  ) : (
    <span aria-hidden className="size-2.5 rounded-full bg-[#6f6f75]" />
  );

function Demo({ onLayout, direction }: { onLayout?: (s: number[]) => void; direction?: "horizontal" | "vertical" }) {
  return (
    <div className="h-[342px] w-[581px] max-w-full overflow-hidden rounded-xl border border-line bg-sunken shadow-card">
      <Resizable direction={direction} onLayout={onLayout}>
        <ResizablePanel defaultSize={34} minSize={20} maxSize={60}>
          <Label right="5">Runs</Label>
          <ul className="flex flex-col gap-0.5 px-1.5">
            {runs.map((r, i) => (
              <li
                key={r.title}
                className={`flex items-center gap-2.5 rounded-md px-2 py-1.5 ${i === 0 ? "bg-[#222224]" : ""}`}
              >
                <span className="flex w-2.5 justify-center">
                  <Dot status={r.status} />
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-[13px] leading-[20px] text-fg">{r.title}</span>
                  <span className="block text-[12px] leading-[16px] text-[#8a8a8c]">{r.meta}</span>
                </span>
              </li>
            ))}
          </ul>
        </ResizablePanel>
        <ResizableHandle withGrip aria-label="Resize runs list" />
        <ResizablePanel>
          <Resizable direction="vertical">
            <ResizablePanel defaultSize={62} minSize={25}>
              <Label>Output</Label>
              <div className="pl-[14px] pr-[15px]">
                <h3 className="text-[13px] font-medium leading-[20px] text-fg">{runs[0]!.title}</h3>
                <p className="mt-1 text-[13px] leading-[20px] text-[#aeaeb0]">{output}</p>
              </div>
            </ResizablePanel>
            <ResizableHandle aria-label="Resize output and log" />
            <ResizablePanel>
              <Label>Log</Label>
              <ul className="space-y-0 px-[14px] font-mono text-[12px] leading-[20px]">
                {log.map((l) => (
                  <li key={l.time} className="flex gap-2 whitespace-nowrap">
                    <span className="text-subtle">{l.time}</span>
                    <span className="truncate text-[#aaaaac]">{l.text}</span>
                  </li>
                ))}
              </ul>
            </ResizablePanel>
          </Resizable>
        </ResizablePanel>
      </Resizable>
    </div>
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
