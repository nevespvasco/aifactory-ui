import { useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Bell, ChevronDown, Copy, Ellipsis, FolderClosed, Link, Goal, Repeat2, Trash2 } from "lucide-react";
import { DropdownMenu, type DropdownMenuEntry } from "./DropdownMenu";

function runItems(notify: boolean, setNotify: (v: boolean) => void): DropdownMenuEntry[] {
  return [
    { id: "rerun", label: "Rerun", icon: <Repeat2 />, shortcut: "⌘R" },
    { id: "duplicate", label: "Duplicate", icon: <Copy />, shortcut: "⌘D" },
    { id: "copy-link", label: "Copy link", icon: <Link />, shortcut: "⌘L" },
    { type: "separator", id: "s1" },
    {
      id: "move",
      label: "Move to",
      icon: <FolderClosed />,
      items: [
        { id: "move-agents", label: "Agents" },
        { id: "move-evals", label: "Evals" },
      ],
    },
    { type: "checkbox", id: "notify", label: "Notify when done", icon: <Bell />, checked: notify, onCheckedChange: setNotify },
    { type: "separator", id: "s2" },
    { id: "delete", label: "Delete run", icon: <Trash2 />, danger: true },
  ];
}

const runs: { id: string; name: string; meta: string; icon: ReactNode }[] = [
  { id: "evals", name: "Nightly evals", meta: "Today 14:02 · 6m 32s · $1.84", icon: <Goal /> },
  { id: "docs", name: "Docs sync", meta: "Today 13:50 · 2m 05s · $0.41", icon: <FolderClosed /> },
  { id: "notes", name: "Release notes", meta: "Today 11:12 · 11m 48s · $2.97", icon: <FolderClosed /> },
];

const sortItems: DropdownMenuEntry[] = [
  { id: "newest", label: "Newest" },
  { id: "oldest", label: "Oldest" },
  { id: "cost", label: "Cost" },
];

function RunsDemo({ defaultOpen, modal, onSelect }: { defaultOpen?: boolean; modal?: boolean; onSelect?: (id: string) => void }) {
  const [notify, setNotify] = useState(true);
  return (
    <div className="w-[400px] max-w-full pb-[140px]"><div className="rounded-xl border border-line bg-[#18181a]">
      <div className="flex h-11 items-center justify-between px-4 pt-0.5">
        <span className="text-[11px] font-medium tracking-[0.06em] text-muted">RUNS</span>
        <DropdownMenu items={sortItems} onSelect={onSelect}>
          <button type="button" className="flex items-center gap-1 rounded-md text-[13px] text-muted outline-none focus-visible:ring-2 focus-visible:ring-line-strong">
            Sort: <span className="font-medium text-fg">Newest</span>
            <ChevronDown className="size-3.5 text-subtle" />
          </button>
        </DropdownMenu>
      </div>
      <ul className="m-0 list-none p-0">
        {runs.map((r, i) => (
          <li key={r.id} className="flex h-14 items-center gap-3 border-t border-line pl-4 pr-[9px]">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-[#222224] text-muted [&_svg]:size-[15px] [&_svg]:stroke-[1.6]">{r.icon}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-medium leading-[18px] text-fg">{r.name}</span>
              <span className="block truncate text-[12.5px] leading-[18px] text-muted">{r.meta}</span>
            </span>
            <DropdownMenu items={runItems(notify, setNotify)} onSelect={onSelect} defaultOpen={defaultOpen && i === 0} modal={modal}>
              <button
                type="button"
                aria-label={`Actions for ${r.name}`}
                className="grid size-[27px] place-items-center rounded-md text-fg-soft transition-colors hover:bg-[#2a2a2d] data-[state=open]:bg-[#2a2a2d]"
              >
                <Ellipsis className="size-4" />
              </button>
            </DropdownMenu>
          </li>
        ))}
      </ul>
      <p className="m-0 flex h-10 items-center border-t border-line px-4 text-[12.5px] text-subtle">
        Open a run's menu – ⋯ or ↓ on it
      </p>
    </div></div>
  );
}

const meta = {
  title: "Overlays/Dropdown Menu",
  component: DropdownMenu,
  tags: ["autodocs"],
  args: { items: runItems(true, () => {}), onSelect: fn(), onOpenChange: fn(), children: null },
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
    items: sortItems,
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
    items: sortItems.map((i) => (i.id === "oldest" ? { ...i, disabled: true } : i)),
  },
};
