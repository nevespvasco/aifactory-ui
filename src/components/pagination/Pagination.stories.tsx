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

const titles = [
  "Summarise Q3 support tickets",
  "Translate the onboarding emails",
  "Tag new tickets by product area",
  "Clean up stale feature flags",
  "Review the pricing page copy",
  "Triage failing nightly evals",
  "Check invoices against contracts",
  "Weekly competitor digest",
  "Answer the security questionnaire",
  "Draft release notes for v2.14",
  "Reconcile the churn dashboard",
  "Archive resolved incident threads",
];
const agents = ["Research bot", "Ops helper", "Release notes", "Support triage"];

function secs(n: number) {
  const s = n % 60;
  const m = Math.floor(n / 60);
  return m ? `${m}m ${String(s).padStart(2, "0")}s` : `${s}s`;
}

function runAt(i: number, r: number) {
  const d = ((18 + 37 * (i - r)) % 290) + 37 * r;
  return {
    id: `#${4821 - i}`,
    title: titles[i % titles.length],
    agent: agents[i % agents.length],
    duration: secs(d >= 300 ? d - 290 : d),
  };
}

function Card(args: React.ComponentProps<typeof Pagination>) {
  const [page, setPage] = useState(args.page);
  const [size, setSize] = useState(args.pageSize);
  const start = (page - 1) * size;
  const rows = Array.from({ length: Math.max(0, Math.min(size, args.total - start)) }, (_, r) => runAt(start + r, r));
  return (
    <section aria-label="Runs" className="w-[640px] max-w-full overflow-hidden rounded-[10px] bg-[#141416] ring-card light:bg-[#fff]">
      <header className="flex h-11 items-center gap-1.5 px-4 shadow-[inset_0_-0.5px_0_0_rgba(255,255,255,0.08)]">
        <span className="text-[10px] font-medium uppercase leading-3 tracking-[0.5px] text-fg-soft">Runs</span>
        <span className="text-[10px] font-medium leading-3 tabular-nums text-white/50 light:text-black/60">{args.total.toLocaleString("en-US")}</span>
      </header>
      <ul key={`${page}-${size}`} className="h-[224px] animate-[ui-in_0.22s_cubic-bezier(0.22,1,0.36,1)_both] overflow-hidden py-1 [--in-y:0px]">
        {rows.map((r) => (
          <li key={r.id} className="flex h-9 items-center gap-3 px-4 text-[13px]">
            <span className="w-11 tabular-nums text-subtle">{r.id}</span>
            <span className="flex-1 truncate text-fg">{r.title}</span>
            <span className="w-[104px] truncate text-xs text-subtle">{r.agent}</span>
            <span className="w-[52px] text-right text-xs tabular-nums text-subtle">{r.duration}</span>
          </li>
        ))}
      </ul>
      <Pagination
        {...args}
        page={page}
        pageSize={size}
        className="shadow-[inset_0_0.5px_0_0_rgba(255,255,255,0.08)]"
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
    </section>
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
