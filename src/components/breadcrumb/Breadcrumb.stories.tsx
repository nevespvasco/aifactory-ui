import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CirclePlay, LayoutGrid } from "lucide-react";
import { Breadcrumb, type BreadcrumbItem } from "./Breadcrumb";
import { BreadcrumbExplorer, type BreadcrumbNode } from "./BreadcrumbExplorer";

const items: BreadcrumbItem[] = [
  { label: "Acme", href: "#acme", icon: <LayoutGrid /> },
  { label: "Projects", href: "#projects" },
  { label: "Support agent", href: "#support-agent" },
  { label: "Runs", href: "#runs" },
  { label: "Run #4821 · Summarise Q3 support tickets and draft a fix plan for the export timeout" },
];

const meta = {
  title: "Navigation/Breadcrumb",
  component: Breadcrumb,
  tags: ["autodocs"],
  args: { items, maxItems: 3, onNavigate: fn() },
  argTypes: { maxItems: { control: { type: "number", min: 2, max: 8 } }, separator: { control: "text" } },
} satisfies Meta<typeof Breadcrumb>;

export default meta;
type Story = StoryObj<typeof meta>;

const run = (id: string, label: string, meta: string): BreadcrumbNode => ({ id, label, meta, icon: <CirclePlay /> });
const tree: BreadcrumbNode = {
  id: "acme",
  label: "Acme",
  icon: <LayoutGrid />,
  children: [
    {
      id: "agents",
      label: "Agents",
      meta: "3 agents",
      children: [
        {
          id: "research-bot",
          label: "Research bot",
          children: [
            {
              id: "runs",
              label: "Runs",
              children: [
                run("4821", "Run #4821 · Summarise Q3 support tickets and draft a fix plan for the export timeout", "Finished 4 min ago · 23 tool calls"),
                run("4820", "Run #4820 · Weekly competitor digest", "Finished yesterday · 41 tool calls"),
                run("4819", "Run #4819 · Pricing page review", "Failed on Monday · 7 tool calls"),
              ],
            },
          ],
        },
      ],
    },
    { id: "knowledge", label: "Knowledge base", meta: "2 files", children: [] },
  ],
};

/** Mirrors the reference recording (`videos/components/breadcrumb-dark.mp4`): pick a crumb to go up, a row to go down. */
export const Overview: StoryObj<typeof BreadcrumbExplorer> = {
  render: () => <BreadcrumbExplorer root={tree} defaultPath={["acme", "agents", "research-bot", "runs", "4821"]} />,
};

export const Expanded: Story = { args: { maxItems: 8 }, render: (args) => <div className="w-[720px]"><Breadcrumb {...args} /></div> };
export const Short: Story = { args: { items: items.slice(0, 2).concat({ label: "Runs" }) } };
export const CustomSeparator: Story = { args: { separator: "›" }, render: (args) => <div className="w-[460px]"><Breadcrumb {...args} /></div> };
