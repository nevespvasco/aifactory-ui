import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { AlignLeft, CalendarDays, LayoutGrid, Link } from "lucide-react";
import { DataTable, type DataTableColumn, type DataTableSort } from "./DataTable";

interface Tool {
  id: string;
  name: string;
  logo: React.ReactNode;
  category: string;
  tone: "purple" | "blue" | "neutral" | "pink" | "green";
  website: string;
  renews: string;
}

const Logo = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 16 16" className="size-4 shrink-0" aria-hidden>
    {children}
  </svg>
);

const tools: Tool[] = [
  {
    id: "figma", name: "Figma", category: "Design", tone: "purple", website: "figma.com", renews: "Mar 12, 2026",
    logo: (
      <Logo>
        <path d="M5 1h3v4H5a2 2 0 1 1 0-4z" fill="#f24e1e" />
        <path d="M8 1h3a2 2 0 1 1 0 4H8z" fill="#ff7262" />
        <path d="M5 5h3v4H5a2 2 0 1 1 0-4z" fill="#a259ff" />
        <circle cx="10" cy="7" r="2" fill="#1abcfe" />
        <path d="M5 9h3v2a2 2 0 1 1-3-1.7A2 2 0 0 1 5 9z" fill="#0acf83" />
      </Logo>
    ),
  },
  {
    id: "linear", name: "Linear", category: "Issue tracking", tone: "blue", website: "linear.app", renews: "Jan 4, 2026",
    logo: (
      <Logo>
        <circle cx="8" cy="8" r="7" fill="#5e6ad2" />
        <path d="M3 9.5 6.5 13M3 7.5 8.5 13M3.5 5.5 10.5 12.5M5 4l7 7" stroke="#2b2f66" strokeWidth="0.9" />
      </Logo>
    ),
  },
  {
    id: "vercel", name: "Vercel", category: "Hosting", tone: "neutral", website: "vercel.com", renews: "Aug 21, 2026",
    logo: (
      <Logo>
        <path d="M8 2 15 14H1z" fill="#fff" />
      </Logo>
    ),
  },
  {
    id: "framer", name: "Framer", category: "Website", tone: "pink", website: "framer.com", renews: "May 2, 2026",
    logo: (
      <Logo>
        <path d="M3 1h10v5H8zM3 6h5l5 5H8v4L3 11z" fill="#fff" />
      </Logo>
    ),
  },
  {
    id: "loom", name: "Loom", category: "Video", tone: "green", website: "loom.com", renews: "Nov 18, 2026",
    logo: (
      <Logo>
        <circle cx="8" cy="8" r="7" fill="#625df5" />
        <path d="M8 3v10M3 8h10M4.5 4.5l7 7M11.5 4.5l-7 7" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
      </Logo>
    ),
  },
];

const tones: Record<Tool["tone"], string> = {
  purple: "bg-[#b98af0]/18 text-[#b98af0]",
  blue: "bg-[#4d8dff]/16 text-[#8bcbfe]",
  neutral: "bg-fill text-fg-soft",
  pink: "bg-[#f06db5]/16 text-[#f06db5]",
  green: "bg-[#7dcf9f]/15 text-[#7dcf9f]",
};

const columns: DataTableColumn<Tool>[] = [
  {
    id: "tool", header: "Tool", icon: <AlignLeft />, width: "216px", sortValue: (r) => r.name,
    cell: (r) => (
      <span className="flex items-center gap-2 text-[13px] font-medium text-fg">
        {r.logo}
        {r.name}
      </span>
    ),
  },
  {
    id: "category", header: "Category", icon: <LayoutGrid />, width: "187px", sortValue: (r) => r.category,
    cell: (r) => <span className={`inline-flex h-5 items-center rounded-[5px] px-1.5 text-[12px] font-medium ${tones[r.tone]}`}>{r.category}</span>,
  },
  {
    id: "website", header: "Website", icon: <Link />, width: "147px", sortValue: (r) => r.website,
    cell: (r) => (
      <a
        href={`https://${r.website}`}
        onClick={(e) => e.preventDefault()}
        className="text-[13px] text-fg-soft underline decoration-white/25 underline-offset-[3px] transition-colors hover:text-fg"
      >
        {r.website}
      </a>
    ),
  },
  {
    id: "renews", header: "Renews", icon: <CalendarDays />, sortValue: (r) => new Date(r.renews),
    cell: (r) => <span className="text-[13px] tabular-nums text-fg-soft">{r.renews}</span>,
  },
];

const TitleIcon = (
  <svg viewBox="0 0 18 18" className="size-[18px]" aria-hidden>
    <rect width="18" height="18" rx="5" fill="#1a5fe0" />
    <path d="M5 6.5h8M5 9h8M5 11.5h5" stroke="#fff" strokeWidth="1.2" strokeLinecap="round" />
  </svg>
);

const meta = {
  title: "Data/Data Table",
  component: DataTable,
  tags: ["autodocs"],
  args: {
    title: "Design Stack",
    titleIcon: TitleIcon,
    columns: columns as DataTableColumn<unknown>[],
    rows: tools,
    getRowId: (r: unknown) => (r as Tool).id,
    getRowLabel: (r: unknown) => (r as Tool).name,
    onDeleteSelected: fn(),
    selectable: true,
    addRowLabel: "Add row",
    footerHint: "Double-click a cell to edit",
    onAddRow: fn(),
    onUndo: fn(),
    onRedo: fn(),
    onSortChange: fn(),
    onSelectedIdsChange: fn(),
  },
  argTypes: {
    columns: { control: false },
    rows: { control: false },
    titleIcon: { control: false },
    selectedIds: { control: false },
  },
} satisfies Meta<typeof DataTable>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/data-table-dark.mp4`). */
export const Overview: Story = {};

export const Sorted: Story = { args: { defaultSort: { columnId: "renews", direction: "asc" } } };

export const WithSelection: Story = { args: { selectedIds: ["figma", "vercel"] } };

export const Plain: Story = { args: { title: undefined, titleIcon: undefined, onUndo: undefined, onRedo: undefined, selectable: false, addRowLabel: undefined, footerHint: undefined } };

/** The app owns sort and selection. */
export const Controlled: Story = {
  render: (args) => {
    const [sort, setSort] = useState<DataTableSort | null>({ columnId: "tool", direction: "desc" });
    const [selected, setSelected] = useState<string[]>(["figma"]);
    return <DataTable {...args} sort={sort} onSortChange={setSort} selectedIds={selected} onSelectedIdsChange={setSelected} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    title: "Ferramentas de design",
    addRowLabel: "Adicionar linha",
    footerHint: "Clique duas vezes numa célula para editar",
    labels: { undo: "Anular", redo: "Refazer", selectAll: "Selecionar todas as linhas", selectRow: "Selecionar linha" },
  },
};
