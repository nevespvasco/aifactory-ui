import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Archive, Atom, Bot, FlaskConical, Copy, Download, Eye, FileCode2, FileText, FolderClosed, Image, Link, Pin, Sheet, Trash2, Upload, FolderPlus } from "lucide-react";
import { cn } from "@/lib/cn";
import { ContextMenu, type ContextMenuEntry } from "./ContextMenu";

const folders = ["Evals", "Agents", "Experiments", "Archive"];
const folderIcons: Record<string, ReactNode> = { Evals: <FlaskConical />, Agents: <Bot />, Experiments: <Atom />, Archive: <Archive /> };

function fileMenu(file: DemoFile, setPinned: (v: boolean) => void, moveTo: (folder: string) => void): ContextMenuEntry[] {
  return [
    { id: "open", label: "Open", icon: <Eye />, shortcut: "⌘O" },
    { id: "download", label: "Download", icon: <Download /> },
    { id: "copy-link", label: "Copy link", icon: <Link />, shortcut: "⌘L" },
    { id: "duplicate", label: "Duplicate", icon: <Copy />, shortcut: "⌘D" },
    { type: "separator", id: "s1" },
    {
      id: "move",
      label: "Move to",
      icon: <FolderClosed />,
      items: folders.map((f) => ({ type: "radio" as const, id: `move-${f.toLowerCase()}`, label: f, icon: folderIcons[f], checked: f === file.folder, onSelect: () => moveTo(f) })),
    },
    { type: "checkbox", id: "pin", label: "Pin to top", icon: <Pin />, checked: !!file.pinned, onCheckedChange: setPinned },
    { type: "separator", id: "s2" },
    { id: "delete", label: "Delete file", icon: <Trash2 />, danger: true },
  ];
}

const fileItems: ContextMenuEntry[] = fileMenu({ id: "", name: "", folder: "", size: "", age: "", icon: null }, () => {}, () => {});

const spaceItems: ContextMenuEntry[] = [
  { id: "upload", label: "Upload file", icon: <Upload />, shortcut: "⌘U" },
  { id: "new-folder", label: "New folder", icon: <FolderPlus /> },
];

interface DemoFile { id: string; name: string; folder: string; size: string; age: string; icon: ReactNode; pinned?: boolean }
const initialFiles: DemoFile[] = [
  { id: "pdf", name: "Support tickets – weekly summary.pdf", folder: "Agents", size: "412 KB", age: "1h ago", icon: <FileText className="text-[#f28a2e]" />, pinned: true },
  { id: "ts", name: "export.ts", folder: "Agents", size: "3 KB", age: "2m ago", icon: <FileCode2 className="text-[#0190fe]" /> },
  { id: "csv", name: "cost-report-w45.csv", folder: "Evals", size: "48 KB", age: "14m ago", icon: <Sheet className="text-[#5fc88a]" /> },
  { id: "png", name: "latency-by-model.png", folder: "Experiments", size: "96 KB", age: "Yesterday", icon: <Image className="text-[#a651f0]" /> },
];

const HINT = "Right-click a file or the space below – or Shift F10 on a file";

const idMessages: Record<string, (name: string) => string> = {
  open: (n) => `Opened ${n}`,
  download: (n) => `Downloading ${n}`,
  "copy-link": () => "Link copied",
  duplicate: (n) => `${n} duplicated`,
  delete: (n) => `${n} deleted`,
  upload: () => "Choose a file to upload",
  "new-folder": () => "New folder created",
};

/** Story scaffold from the recording: a file list whose rows and empty space open context menus. */
function FilesDemo({ openOn, modal, onSelect }: { openOn?: string; modal?: boolean; onSelect?: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [files, setFiles] = useState(initialFiles);
  const [selected, setSelected] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const patch = (id: string, change: Partial<DemoFile>) => setFiles((fs) => fs.map((f) => (f.id === id ? { ...f, ...change } : f)));
  useEffect(() => {
    if (!openOn) return;
    const row = ref.current?.querySelector<HTMLElement>(`[data-file="${openOn}"]`);
    if (!row) return;
    const r = row.getBoundingClientRect();
    const t = setTimeout(
      () => row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + 159, clientY: r.top + 32 })),
      50,
    );
    return () => clearTimeout(t);
  }, [openOn]);
  const handle = (file: DemoFile | null) => (id: string) => {
    onSelect?.(id);
    const msg = idMessages[id];
    if (msg) setStatus(msg(file?.name ?? ""));
    if (id === "delete" && file) setFiles((fs) => fs.filter((f) => f.id !== file.id));
  };
  return (
    <ContextMenu items={spaceItems} onSelect={handle(null)} modal={modal}>
      <section ref={ref} aria-label="Run files" className="w-[400px] max-w-full rounded-[10px] bg-[#141416] ring-card light:bg-[#fff]">
        <div className="flex h-12 items-center gap-2 px-4">
          <h3 className="m-0 text-[10px] font-medium uppercase tracking-[0.5px] text-muted">Files</h3>
          <span className="text-xs tabular-nums text-white/50 light:text-black/60">{files.length}</span>
        </div>
        <ul className="m-0 -mt-1 flex list-none flex-col gap-0.5 p-0 px-2 pb-[50px]">
          {files.map((f) => (
            <li key={f.id}>
              <ContextMenu
                items={fileMenu(f, (v) => patch(f.id, { pinned: v }), (folder) => {
                  patch(f.id, { folder });
                  setStatus(`${f.name} moved to ${folder}`);
                })}
                onSelect={handle(f)}
                onOpenChange={(open) => open && setSelected(f.id)}
                modal={modal}
              >
                <button
                  type="button"
                  data-file={f.id}
                  onClick={() => setSelected(f.id)}
                  className={cn(
                    "flex h-[52px] w-full items-center gap-3 rounded-[8px] px-2 text-left transition-colors duration-120 hover:bg-white/3 data-[state=open]:bg-white/7",
                    selected === f.id && "bg-white/7 hover:bg-white/7",
                  )}
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-[8px] bg-white/6 light:bg-white/3.5 [&_svg]:size-4 [&_svg]:stroke-[1.6]">{f.icon}</span>
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex items-center gap-1.5 text-[13px] font-medium leading-4 text-white">
                      <span className="truncate">{f.name}</span>
                      {f.pinned && <Pin aria-label="Pinned" className="size-3 shrink-0 text-muted" />}
                    </span>
                    <span className="block truncate text-xs leading-[15px] tabular-nums text-muted">
                      {f.folder} · {f.size} · {f.age}
                    </span>
                  </span>
                </button>
              </ContextMenu>
            </li>
          ))}
        </ul>
        <p className="m-0 h-10 truncate px-4 text-xs leading-10 text-muted shadow-[inset_0_0.5px_0_0_rgb(255_255_255/0.08)]">{status ?? HINT}</p>
      </section>
    </ContextMenu>
  );
}

const meta = {
  title: "Overlays/Context Menu",
  component: ContextMenu,
  tags: ["autodocs"],
  args: { items: fileItems, onSelect: fn(), onOpenChange: fn(), children: null },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof ContextMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/context-menu-dark.mp4`): the menu is open on `export.ts`. */
export const Overview: Story = {
  /* Non-modal so the open menu does not hide the page it sits in (a static, always-open menu would otherwise trip aria-hidden-focus). */
  render: (args) => <FilesDemo openOn="ts" modal={false} onSelect={args.onSelect} />,
};

/** Closed; right-click a row, or the panel background for the second menu. */
export const Closed: Story = {
  render: (args) => <FilesDemo onSelect={args.onSelect} />,
};

export const Basic: Story = {
  args: {
    children: (
      <div className="grid h-32 w-72 place-items-center rounded-xl border border-dashed border-line-strong text-[13px] text-muted">
        Right-click here
      </div>
    ),
  },
};

export const DisabledItems: Story = {
  args: {
    ...Basic.args,
    items: fileItems.map((i) => ((i.type === undefined || i.type === "checkbox") && (i.id === "download" || i.id === "pin") ? { ...i, disabled: true } : i)),
  },
};
