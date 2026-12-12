import { useEffect, useRef, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Copy, Download, Eye, FileCode2, FileText, FolderClosed, Image, Link, Pin, Sheet, Trash2, Upload, FolderPlus } from "lucide-react";
import { ContextMenu, type ContextMenuEntry } from "./ContextMenu";

const fileItems: ContextMenuEntry[] = [
  { id: "open", label: "Open", icon: <Eye />, shortcut: "⌘O" },
  { id: "download", label: "Download", icon: <Download /> },
  { id: "copy-link", label: "Copy link", icon: <Link />, shortcut: "⌘L" },
  { id: "duplicate", label: "Duplicate", icon: <Copy />, shortcut: "⌘D" },
  { type: "separator" },
  {
    id: "move",
    label: "Move to",
    icon: <FolderClosed />,
    items: [
      { id: "move-agents", label: "Agents", icon: <FolderClosed /> },
      { id: "move-evals", label: "Evals", icon: <FolderClosed /> },
      { id: "move-experiments", label: "Experiments", icon: <FolderClosed /> },
    ],
  },
  { id: "pin", label: "Pin to top", icon: <Pin /> },
  { type: "separator" },
  { id: "delete", label: "Delete file", icon: <Trash2 />, danger: true },
];

const spaceItems: ContextMenuEntry[] = [
  { id: "upload", label: "Upload file", icon: <Upload />, shortcut: "⌘U" },
  { id: "new-folder", label: "New folder", icon: <FolderPlus /> },
];

interface DemoFile { id: string; name: string; meta: string; icon: ReactNode; pinned?: boolean }
const files: DemoFile[] = [
  { id: "pdf", name: "Support tickets – weekly summary.pdf", meta: "Agents · 412 KB · 1h ago", icon: <FileText className="text-[#f0934a]" />, pinned: true },
  { id: "ts", name: "export.ts", meta: "Agents · 3 KB · 2m ago", icon: <FileCode2 className="text-[#3f8fe8]" /> },
  { id: "csv", name: "cost-report-w45.csv", meta: "Evals · 48 KB · 14m ago", icon: <Sheet className="text-[#5fc98a]" /> },
  { id: "png", name: "latency-by-model.png", meta: "Experiments · 96 KB · 3h ago", icon: <Image className="text-[#a86bf0]" /> },
];

/** Story scaffold from the recording: a file list whose rows and empty space open context menus. */
function FilesDemo({ openOn, modal, onSelect }: { openOn?: string; modal?: boolean; onSelect?: (id: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!openOn) return;
    const row = ref.current?.querySelector<HTMLElement>(`[data-file="${openOn}"]`);
    if (!row) return;
    const r = row.getBoundingClientRect();
    const t = setTimeout(
      () => row.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: r.left + 158, clientY: r.top + 32 })),
      50,
    );
    return () => clearTimeout(t);
  }, [openOn]);
  return (
    <ContextMenu items={spaceItems} onSelect={onSelect} modal={modal}>
      <div ref={ref} className="w-[400px] max-w-full rounded-xl border border-line bg-[#18181a]">
        <p className="m-0 flex h-12 items-center gap-1.5 px-4 text-[11px] font-medium tracking-[0.03em] text-muted">
          FILES <span className="text-[12px] font-normal text-subtle">{files.length}</span>
        </p>
        <ul className="m-0 -mt-[3px] list-none p-0 px-2 pb-[49px]">
          {files.map((f) => (
            <li key={f.id}>
              <ContextMenu items={fileItems} onSelect={onSelect} modal={modal}>
                <button
                  type="button"
                  data-file={f.id}
                  className="mb-0.5 flex h-[52px] w-full items-center gap-3 rounded-[10px] px-2 text-left transition-colors duration-150 hover:bg-[#232325] data-[state=open]:bg-[#232325]"
                >
                  <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#222224] [&_svg]:size-[15px] [&_svg]:stroke-[1.75]">{f.icon}</span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 text-[13px] font-medium leading-[18px] text-fg">
                      <span className="truncate">{f.name}</span>
                      {f.pinned && <Pin aria-label="Pinned" className="size-3 shrink-0 text-subtle" />}
                    </span>
                    <span className="block truncate text-[12.5px] leading-[18px] text-muted">{f.meta}</span>
                  </span>
                </button>
              </ContextMenu>
            </li>
          ))}
        </ul>
        {/* Footer copy: only the start ("Right-click a file or the spa…") and the last letter are visible in the recording;
            the middle is hidden by the menu, so the wording here is a width-matched stand-in, not the original text. */}
        <p className="m-0 flex h-10 items-center border-t border-line px-4 text-[12.5px] text-subtle"><span className="truncate">
          Right-click a file or the space below to upload new files</span>
        </p>
      </div>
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
    items: fileItems.map((i) => (i.type === undefined && (i.id === "download" || i.id === "pin") ? { ...i, disabled: true } : i)),
  },
};
