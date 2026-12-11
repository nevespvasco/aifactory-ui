import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CirclePlay, LayoutGrid } from "lucide-react";
import { Breadcrumb, type BreadcrumbItem } from "./Breadcrumb";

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

/** Mirrors the reference recording (`videos/components/breadcrumb-dark.mp4`). */
export const Overview: Story = {
  render: (args) => (
    <div className="w-[460px] max-w-full overflow-hidden rounded-xl border border-line bg-sunken shadow-card">
      <div className="flex h-12 items-center border-b border-line px-4">
        <Breadcrumb {...args} />
      </div>
      <div className="flex h-[136px] items-start gap-[10px] px-4 pt-[15.5px]">
        <CirclePlay className="mt-[2.5px] size-[15px] shrink-0 text-[#88888a]" strokeWidth={1.5} />
        <div>
          <p className="text-[13px] leading-5 text-fg">{args.items[args.items.length - 1]?.label}</p>
          <p className="text-[12px] leading-5 text-[#88888a]">Finished 4 min ago · 23 tool calls</p>
        </div>
      </div>
    </div>
  ),
};

export const Expanded: Story = { args: { maxItems: 8 }, render: (args) => <div className="w-[720px]"><Breadcrumb {...args} /></div> };
export const Short: Story = { args: { items: items.slice(0, 2).concat({ label: "Runs" }) } };
export const CustomSeparator: Story = { args: { separator: "›" }, render: (args) => <div className="w-[460px]"><Breadcrumb {...args} /></div> };
