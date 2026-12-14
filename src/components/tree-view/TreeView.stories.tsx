import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileCode, FileSpreadsheet, FileText } from "lucide-react";
import { TreeView, type TreeNode } from "./TreeView";

const nodes: TreeNode[] = [
  {
    id: "prompts",
    label: "prompts",
    meta: "3",
    children: [
      { id: "prompts/system.md", label: "system.md", icon: <FileText /> },
      { id: "prompts/tools.md", label: "tools.md", icon: <FileText /> },
      { id: "prompts/style-guide.md", label: "style-guide.md", icon: <FileText /> },
    ],
  },
  {
    id: "runs",
    label: "runs",
    children: [
      {
        id: "run-418",
        label: "run-418",
        meta: "Today",
        children: [
          { id: "run-418/report.md", label: "report.md", meta: "12 KB", icon: <FileText /> },
          { id: "run-418/sources.csv", label: "sources.csv", meta: "48 rows", icon: <FileSpreadsheet /> },
          { id: "run-418/charts", label: "charts", children: [{ id: "run-418/charts/spend.png", label: "spend.png" }] },
        ],
      },
      { id: "run-417", label: "run-417", meta: "Yesterday", children: [{ id: "run-417/report.md", label: "report.md", icon: <FileText /> }] },
      { id: "run-409", label: "run-409 · archived", disabled: true, children: [] },
    ],
  },
  { id: "memory", label: "memory", children: [{ id: "memory/facts.json", label: "facts.json", icon: <FileCode /> }] },
  { id: "knowledge", label: "knowledge", children: [{ id: "knowledge/pricing.md", label: "pricing.md", icon: <FileText /> }] },
  { id: "agent.yaml", label: "agent.yaml", icon: <FileCode /> },
];

const meta = {
  title: "Navigation/Tree View",
  component: TreeView,
  tags: ["autodocs"],
  args: {
    nodes,
    title: "Workspace",
    subtitle: "research-agent",
    placeholder: "Pick a file",
    onSelect: fn(),
    onExpandedChange: fn(),
  },
  argTypes: { nodes: { control: false } },
} satisfies Meta<typeof TreeView>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the recording (`videos/components/tree-view-dark.mp4`): runs and then run-418 open by themselves. */
export const Overview: Story = {
  args: { autoExpand: ["runs", "run-418"], selectableFolders: true },
};

/** First frame of the recording: everything collapsed, nothing selected. */
export const Collapsed: Story = {};

export const FolderOpen: Story = { args: { defaultExpanded: ["runs"] } };

/** Folders open and a file selected: the footer shows its path. */
export const Selected: Story = {
  args: { defaultExpanded: ["runs", "run-418"], defaultSelected: "run-418/report.md" },
};
