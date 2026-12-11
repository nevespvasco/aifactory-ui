import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Ban, Clock, Eye, Inbox, Square } from "lucide-react";
import { BreakdownChart } from "./BreakdownChart";

const DoneIcon = () => (
  <svg viewBox="0 0 14 14" aria-hidden>
    <rect x="1.5" y="1.5" width="11" height="11" rx="2.5" fill="#0d8bf0" />
    <path d="M4.4 7.2l1.8 1.8 3.4-3.8" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const segments = [
  { id: "urgent", label: "Urgent", color: "#ea4335" },
  { id: "high", label: "High", color: "#e6a80c" },
  { id: "medium", label: "Medium", color: "#0d8bf0" },
  { id: "low", label: "Low", color: "#b3d3f0" },
  { id: "none", label: "None", color: "#dcdcdc" },
];

const rows = [
  { id: "backlog", label: "Backlog", icon: <Inbox />, values: [3, 6, 6, 8, 3] },
  { id: "todo", label: "Todo", icon: <Square />, values: [1, 7, 12, 11, 5] },
  { id: "progress", label: "In progress", icon: <Clock className="text-[#4da3f5]" />, values: [1, 9, 12, 7, 5] },
  { id: "review", label: "In review", icon: <Eye className="text-[#a35ee8]" />, values: [0, 1, 6, 4, 2] },
  { id: "done", label: "Done", icon: <DoneIcon />, values: [7, 14, 23, 25, 27] },
  { id: "canceled", label: "Canceled", icon: <Ban />, values: [0, 1, 3, 1, 2] },
];

const controls = [
  { id: "measure", label: "Measure", value: "count", options: [{ value: "count", label: "Task count" }, { value: "points", label: "Story points" }] },
  { id: "slice", label: "Slice", value: "status", options: [{ value: "status", label: "Status" }, { value: "assignee", label: "Assignee" }] },
  { id: "segment", label: "Segment", value: "priority", options: [{ value: "priority", label: "Priority" }, { value: "label", label: "Label" }] },
];

const meta = {
  title: "Charts/Breakdown Chart",
  component: BreakdownChart,
  tags: ["autodocs"],
  args: {
    title: "Sprint 24",
    total: 212,
    unit: "tasks",
    controls,
    segments,
    rows,
    rowHeader: "Status",
    totalHeader: "Task count",
    max: 100,
    onControlChange: fn(),
    onRowSelect: fn(),
  },
} satisfies Meta<typeof BreakdownChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/breakdown-chart-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="-mb-[110px] mt-[20px] w-full max-w-[35rem]">
      <BreakdownChart {...args} />
    </div>
  ),
};

export const NoControls: Story = { args: { controls: [], max: undefined } };

/** The app owns every control value and learns about each change. */
export const Controlled: Story = {
  render: (args) => {
    const [values, setValues] = useState<Record<string, string>>({});
    return (
      <BreakdownChart
        {...args}
        controls={controls.map((c) => ({ ...c, value: values[c.id] ?? c.value }))}
        onControlChange={(id, value) => {
          setValues((v) => ({ ...v, [id]: value }));
          args.onControlChange?.(id, value);
        }}
      />
    );
  },
};

/** Every UI text replaced through `labels`, numbers through `locale`. */
export const Translated: Story = {
  args: {
    title: "Sprint 24",
    total: 21200,
    locale: "pt-PT",
    unit: "tarefas",
    rowHeader: "Estado",
    totalHeader: "Total de tarefas",
    labels: {
      chart: (title, r) => `${title}: ${r.map((x) => `${x.label} ${x.total}`).join("; ")}`,
      table: (title) => `Detalhe de ${title}`,
    },
  },
};
