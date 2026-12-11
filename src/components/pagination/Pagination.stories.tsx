import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Pagination } from "./Pagination";

const meta = {
  title: "Navigation/Pagination",
  component: Pagination,
  tags: ["autodocs"],
  args: {
    page: 1,
    total: 1284,
    pageSize: 25,
    pageSizeOptions: [10, 25, 50, 100],
    onPageChange: fn(),
    onPageSizeChange: fn(),
  },
  argTypes: { disabled: { control: "boolean" }, siblings: { control: { type: "number", min: 0, max: 3 } } },
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

const runs = [
  { id: "#4821", title: "Summarise Q3 support tickets", agent: "Research bot", duration: "18s" },
  { id: "#4820", title: "Translate the onboarding emails", agent: "Ops helper", duration: "55s" },
  { id: "#4819", title: "Tag new tickets by product area", agent: "Release notes", duration: "1m 32s" },
  { id: "#4818", title: "Clean up stale feature flags", agent: "Support triage", duration: "2m 09s" },
  { id: "#4817", title: "Review the pricing page copy", agent: "Research bot", duration: "2m 46s" },
  { id: "#4816", title: "Triage failing nightly evals", agent: "Ops helper", duration: "3m 23s" },
];

function Card(args: React.ComponentProps<typeof Pagination>) {
  const [page, setPage] = useState(args.page);
  const [size, setSize] = useState(args.pageSize);
  return (
    <div className="w-[640px] max-w-full overflow-hidden rounded-xl border border-line bg-sunken shadow-card">
      <div className="flex h-11 items-center gap-1.5 border-b border-line px-4 text-[11px]">
        <span className="font-medium uppercase tracking-wide text-muted">Runs</span>
        <span className="text-subtle">{args.total.toLocaleString("en-US")}</span>
      </div>
      <ul className="py-1">
        {runs.map((r) => (
          <li key={r.id} className="flex h-9 items-center gap-3 px-4 text-[13px]">
            <span className="w-[44px] text-subtle">{r.id}</span>
            <span className="flex-1 truncate text-fg">{r.title}</span>
            <span className="w-[96px] text-[13px] text-subtle">{r.agent}</span>
            <span className="w-14 text-right text-[13px] text-subtle">{r.duration}</span>
          </li>
        ))}
      </ul>
      <Pagination
        {...args}
        page={page}
        pageSize={size}
        className="border-t border-line"
        onPageChange={(p) => {
          setPage(p);
          args.onPageChange?.(p);
        }}
        onPageSizeChange={(s) => {
          setSize(s);
          setPage(1);
          args.onPageSizeChange?.(s);
        }}
      />
    </div>
  );
}

/** Mirrors the reference recording (`videos/components/pagination-dark.mp4`). */
export const Overview: Story = { render: (args) => <Card {...args} /> };

export const MiddlePage: Story = { args: { page: 26 }, render: (args) => <Card {...args} /> };
export const LastPage: Story = { args: { page: 52 }, render: (args) => <Card {...args} /> };
export const Disabled: Story = { args: { disabled: true }, render: (args) => <Card {...args} /> };
export const FooterOnly: Story = { render: (args) => <div className="w-[640px] rounded-xl bg-sunken"><Pagination {...args} /></div> };

/** Number formatting follows `locale`. */
export const Locale: Story = { args: { locale: "pt-PT", page: 3 }, render: (args) => <Card {...args} /> };

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    pageSizeLabel: undefined,
    locale: "pt-PT",
    page: 3,
    labels: { pagination: "Paginação", rowsPerPage: "Linhas por página", of: "de", previousPage: "Página anterior", nextPage: "Página seguinte", page: (n) => `Página ${n}` },
  },
  render: (args) => <Card {...args} />,
};
