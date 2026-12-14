import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Clock, Eye, Inbox, Square } from "lucide-react";
import { BreakdownChart } from "./BreakdownChart";

const DoneIcon = () => (
  <svg viewBox="0 0 14 14" aria-hidden>
    <rect x="1.5" y="1.5" width="11" height="11" rx="2.5" fill="#0190fe" stroke="none" />
    <path d="M4.4 7.2l1.8 1.8 3.4-3.8" fill="none" stroke="#fff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

const CanceledIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <path d="M18.4 5.6 5.6 18.4" />
  </svg>
);

const segments = [
  { id: "urgent", label: "Urgent", color: "#f04438" },
  { id: "high", label: "High", color: "#e8b000" },
  { id: "medium", label: "Medium", color: "#0190fe" },
  { id: "low", label: "Low", color: "#b3d8f6" },
  { id: "none", label: "None", color: "#dcdcdc" },
];

const rows = [
  { id: "backlog", label: "Backlog", icon: <Inbox />, values: [3, 6, 6, 8, 3] },
  { id: "todo", label: "Todo", icon: <Square />, values: [1, 7, 12, 11, 5] },
  { id: "progress", label: "In progress", icon: <Clock color="#4da3f5" />, values: [1, 9, 12, 7, 5] },
  { id: "review", label: "In review", icon: <Eye color="#a35ee8" />, values: [0, 1, 6, 4, 2] },
  { id: "done", label: "Done", icon: <DoneIcon />, values: [7, 14, 23, 25, 27] },
  { id: "canceled", label: "Canceled", icon: <CanceledIcon />, values: [0, 1, 3, 1, 2] },
];

const controls = [
  { id: "measure", label: "Measure", value: "count", options: [{ value: "count", label: "Task count" }, { value: "points", label: "Story points" }] },
  { id: "slice", label: "Slice", value: "status", options: [{ value: "status", label: "Status" }, { value: "priority", label: "Priority" }, { value: "team", label: "Team" }, { value: "type", label: "Type" }] },
  { id: "segment", label: "Segment", value: "priority", options: [{ value: "none", label: "None" }, { value: "priority", label: "Priority" }, { value: "team", label: "Team" }, { value: "type", label: "Type" }] },
];

const meta = {
  title: "Charts/Breakdown Chart",
  component: BreakdownChart,
  tags: ["autodocs"],
  args: {
    title: "Sprint 24",
    unit: "tasks",
    controls,
    segments,
    segmentTitle: "Priority",
    rows,
    rowHeader: "Status",
    totalHeader: "Task count",
    max: 100,
    onControlChange: fn(),
    onRowSelect: fn(),
    onSelectedRowChange: fn(),
    onHiddenSegmentsChange: fn(),
  },
} satisfies Meta<typeof BreakdownChart>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/breakdown-chart-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="mb-[31px] mt-[20px] w-full max-w-[35rem]">
      <BreakdownChart {...args} />
    </div>
  ),
};

/** The legend has hidden a segment; totals follow the visible ones. */
export const HiddenSegment: Story = { args: { defaultHiddenSegments: ["urgent"] } };

/** A bar pinned by a click shows its breakdown. */
export const PinnedRow: Story = { args: { defaultSelectedRow: "todo" } };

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
      bar: (label, total, unit) => `${label}: ${total} ${unit ?? ""}`.trim(),
      legend: (name) => `${name} – clique para mostrar ou ocultar`,
      showAll: "Mostrar tudo",
    },
  },
};
