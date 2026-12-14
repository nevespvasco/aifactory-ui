import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Archive, ArrowDownAZ, Atom, Bell, Bot, ChevronDown, CircleDollarSign, Clock, Copy, Ellipsis, FlaskConical, FolderClosed, Link, Goal, Repeat2, Timer, Trash2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { DropdownMenu, type DropdownMenuEntry } from "./DropdownMenu";

const folders = ["Evals", "Agents", "Experiments", "Archive"];
const folderIcons: Record<string, ReactNode> = { Evals: <FlaskConical />, Agents: <Bot />, Experiments: <Atom />, Archive: <Archive /> };

interface Run { id: string; name: string; at: string; secs: number; cost: number; time: string; folder: string; icon: ReactNode; notify: boolean }
const initialRuns: Run[] = [
  { id: "evals", name: "Nightly evals", at: "14:02", secs: 392, cost: 1.84, time: "6m 32s", folder: "Evals", icon: <Goal />, notify: true },
  { id: "docs", name: "Docs sync", at: "13:50", secs: 125, cost: 0.31, time: "2m 05s", folder: "Agents", icon: <FolderClosed />, notify: false },
  { id: "notes", name: "Release notes", at: "11:12", secs: 708, cost: 3.2, time: "11m 48s", folder: "Agents", icon: <FolderClosed />, notify: false },
];

type SortKey = "newest" | "longest" | "expensive" | "name";
const sortOptions: { id: SortKey; label: string; icon: ReactNode }[] = [
  { id: "newest", label: "Newest", icon: <Clock /> },
  { id: "longest", label: "Longest", icon: <Timer /> },
  { id: "expensive", label: "Most expensive", icon: <CircleDollarSign /> },
  { id: "name", label: "Name", icon: <ArrowDownAZ /> },
];

function runItems(run: Run, setNotify: (v: boolean) => void, moveTo: (folder: string) => void): DropdownMenuEntry[] {
  return [
    { id: "rerun", label: "Rerun", icon: <Repeat2 />, shortcut: "⌘R" },
    { id: "duplicate", label: "Duplicate", icon: <Copy />, shortcut: "⌘D" },
    { id: "copy-link", label: "Copy link", icon: <Link />, shortcut: "⌘L" },
    { type: "separator", id: "s1" },
    {
      id: "move",
      label: "Move to",
      icon: <FolderClosed />,
      items: folders.map((f) => ({ type: "radio" as const, id: `move-${f.toLowerCase()}`, label: f, icon: folderIcons[f], checked: f === run.folder, onSelect: () => moveTo(f) })),
    },
    { type: "checkbox", id: "notify", label: "Notify when done", icon: <Bell />, checked: run.notify, onCheckedChange: setNotify },
    { type: "separator", id: "s2" },
    { id: "delete", label: "Delete run", icon: <Trash2 />, danger: true },
  ];
}

const basicItems: DropdownMenuEntry[] = [
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "cost", label: "Cost" },
];

const HINT = "Open a run's menu – ⋯ or ↓ on it";

function compare(key: SortKey, a: Run, b: Run) {
  if (key === "longest") return b.secs - a.secs;
  if (key === "expensive") return b.cost - a.cost;
  if (key === "name") return a.name.localeCompare(b.name);
  return b.at.localeCompare(a.at);
}

function RunsDemo({ defaultOpen, modal, onSelect }: { defaultOpen?: boolean; modal?: boolean; onSelect?: (id: string) => void }) {
  const [runs, setRuns] = useState(initialRuns);
  const [sort, setSort] = useState<SortKey>("newest");
  const [status, setStatus] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(defaultOpen ? initialRuns[0].id : null);
  const [activeId, setActiveId] = useState<string | null>(openId);
  const patch = (id: string, change: Partial<Run>) => setRuns((rs) => rs.map((r) => (r.id === id ? { ...r, ...change } : r)));
  const sorted = [...runs].sort((a, b) => compare(sort, a, b));
  const handle = (run: Run) => (id: string) => {
    onSelect?.(id);
    setActiveId(null);
    if (id === "rerun") setStatus(`Rerun queued for ${run.name}`);
    if (id === "duplicate") setStatus(`${run.name} duplicated`);
    if (id === "copy-link") setStatus("Link copied");
    if (id === "delete") setRuns((rs) => rs.filter((r) => r.id !== run.id));
  };
  const sortLabel = sortOptions.find((o) => o.id === sort)?.label;
  return (
    <div className="w-[400px] max-w-full pb-[140px]">
      <section aria-label="Runs" className="rounded-[10px] bg-[#141416] ring-card light:bg-[#fff]">
        <div className="flex h-11 items-center justify-between px-4 pt-1">
          <h3 className="m-0 text-[10px] font-medium uppercase tracking-[0.5px] text-muted">Runs</h3>
          <DropdownMenu
            items={sortOptions.map((o) => ({ type: "radio" as const, id: o.id, label: o.label, icon: o.icon, checked: o.id === sort, onSelect: () => setSort(o.id) }))}
            header={<div className="px-2.5 pb-[5px] pt-1.5 text-xs font-medium leading-[15px] text-white/50 light:text-black/60">Sort by</div>}
            sideOffset={4}
            onOpenChange={(o) => o && setActiveId(null)}
          >
            <button
              type="button"
              className="-mr-2 flex h-7 items-center gap-1 rounded-[6px] px-2 text-[13px] font-medium text-fg outline-none hover:bg-white/7 focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/30 data-[state=open]:bg-white/7"
            >
              <span className="font-normal text-muted">Sort:</span> {sortLabel}
              <ChevronDown aria-hidden className="size-[13px] text-muted" />
            </button>
          </DropdownMenu>
        </div>
        <ul className="m-0 list-none p-0">
          {sorted.map((r) => (
            <li key={r.id} className="flex h-14 items-center gap-3 pl-4 pr-2 shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)]">
              <span className="grid size-7 shrink-0 place-items-center rounded-[7px] bg-white/6 text-white/60 light:bg-white/4 [&_svg]:size-[15px] [&_svg]:stroke-[1.6]">{r.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13px] font-medium leading-5 text-white">{r.name}</span>
                <span className="block truncate text-xs leading-4 tabular-nums text-muted">
                  Today {r.at} · {r.time} · ${r.cost.toFixed(2)}
                </span>
              </span>
              <DropdownMenu
                items={runItems(r, (v) => patch(r.id, { notify: v }), (folder) => {
                  patch(r.id, { folder });
                  setStatus(`${r.name} moved to ${folder}`);
                })}
                onSelect={handle(r)}
                open={openId === r.id}
                onOpenChange={(o) => {
                  setOpenId((cur) => (o ? r.id : cur === r.id ? null : cur));
                  if (o) setActiveId(r.id);
                }}
                modal={modal}
              >
                <button
                  type="button"
                  aria-label={`Actions for ${r.name}`}
                  className={cn("grid size-7 place-items-center rounded-[6px] text-muted outline-none focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-white/30", activeId === r.id && "bg-white/7 text-fg")}
                >
                  <Ellipsis className="size-4" />
                </button>
              </DropdownMenu>
            </li>
          ))}
        </ul>
        <p className="m-0 h-10 truncate px-4 text-xs leading-10 text-muted shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)]">{status ?? HINT}</p>
      </section>
    </div>
  );
}

const meta = {
  title: "Overlays/Dropdown Menu",
  component: DropdownMenu,
  tags: ["autodocs"],
  args: { items: runItems(initialRuns[0], () => {}, () => {}), onSelect: fn(), onOpenChange: fn(), children: null },
  argTypes: {
    children: { control: false },
    items: { control: false },
    side: { control: "inline-radio", options: ["top", "right", "bottom", "left"] },
    align: { control: "inline-radio", options: ["start", "center", "end"] },
  },
} satisfies Meta<typeof DropdownMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/dropdown-menu-dark.mp4`): the first run's menu is open. */
export const Overview: Story = {
  /* Non-modal so the open menu does not hide the page it sits in (a static, always-open menu would otherwise trip aria-hidden-focus). */
  render: (args) => <RunsDemo defaultOpen modal={false} onSelect={args.onSelect} />,
};

/** Closed; click ⋯ or focus it and press Enter / ArrowDown. */
export const Closed: Story = {
  render: (args) => <RunsDemo onSelect={args.onSelect} />,
};

export const Basic: Story = {
  args: {
    items: basicItems,
    children: (
      <button type="button" className="h-8 rounded-md bg-surface px-3 text-[13px] text-fg shadow-button hover:bg-raised">
        Open menu
      </button>
    ),
  },
};

export const DisabledItems: Story = {
  args: {
    ...Basic.args,
    items: basicItems.map((i) => (i.id === "oldest" ? { ...i, disabled: true } : i)),
  },
};
