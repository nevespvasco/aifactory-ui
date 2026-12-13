import { useEffect, useMemo, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileText, RefreshCw, Save, Trash2, Upload } from "lucide-react";
import { Toaster, createToastStore } from "./Toaster";

const meta = {
  title: "Overlays/Toaster",
  component: Toaster,
  tags: ["autodocs"],
  args: { duration: 9000, visibleToasts: 3, hotkey: "F8", position: "inline", showProgress: true, onDismiss: fn() },
  argTypes: {
    position: { control: "select", options: ["inline", "top-center", "top-right", "bottom-center", "bottom-right"] },
    store: { control: false },
  },
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

const onUndo = fn();

function ActionButton({ icon, children, onClick }: { icon: ReactNode; children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-[31px] items-center gap-[7px] rounded-[6.5px] bg-surface pl-[6.5px] pr-2 text-left text-[14.3px] font-medium text-white ring-card transition-shadow hover:ring-card-strong [&_svg]:size-[17.5px] [&_svg]:stroke-[1.5] [&_svg]:text-muted"
    >
      {icon}
      {children}
    </button>
  );
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** `autoPlay` runs Save draft, Delete file and Upload report on the recording's schedule. */
function Demo({ autoPlay, ...props }: React.ComponentProps<typeof Toaster> & { autoPlay?: boolean }) {
  const store = useMemo(() => createToastStore(), []);
  const { toast } = store;
  const actions = useMemo(
    () => ({
      save: (duration = 4000) => toast.success("Draft saved", { description: "Q3 Board Report · all changes kept", duration }),
      remove: (duration = 4000) =>
        toast("File moved to trash", {
          duration,
          description: "Budget-2027.xlsx",
          icon: <Trash2 />,
          action: {
            label: "Undo",
            onClick: () => {
              onUndo();
              toast.success("File restored", { description: "Budget-2027.xlsx is back in Reports" });
            },
          },
        }),
      upload: () =>
        toast.promise(wait(12000), {
          loading: { title: "Uploading report…", description: "Q3-Board-Report.pdf · 4.2 MB" },
          success: { title: "Report uploaded", description: "Shared with 4 people in Finance" },
          error: { title: "Upload failed", description: "Check your connection and try again" },
        }),
      sync: () =>
        toast.promise(wait(1800), {
          loading: { title: "Syncing with Google Drive…" },
          success: { title: "Everything is in sync" },
          error: { title: "Sync failed", description: "Finance drive is not reachable" },
        }),
    }),
    [toast],
  );

  useEffect(() => {
    if (!autoPlay) return;
    const timers = [setTimeout(() => actions.save(9000), 500), setTimeout(() => actions.remove(9000), 1300), setTimeout(actions.upload, 2100)];
    return () => timers.forEach(clearTimeout);
  }, [autoPlay, actions]);

  return (
    <div className="flex h-[462px] w-[356.5px] flex-col pt-[7.5px]">
      <div className="rounded-[11px] bg-surface px-[13px] pb-[12.5px] pt-[13.5px] ring-card">
        <div className="flex items-center gap-[11px]">
          <span className="flex size-[35px] items-center justify-center rounded-[6.5px] bg-surface text-muted ring-card">
            <FileText className="size-[17.5px] stroke-[1.5]" />
          </span>
          <div>
            <p className="text-[14.3px] font-medium leading-[22px] text-white">Q3 Board Report</p>
            <p className="text-[13.2px] leading-[17.5px] text-subtle">Finance · edited 2 min ago</p>
          </div>
        </div>
        <div className="mt-[13px] grid grid-cols-2 gap-x-[9px] gap-y-[9px]">
          <ActionButton icon={<Save />} onClick={() => actions.save()}>Save draft</ActionButton>
          <ActionButton icon={<Trash2 />} onClick={() => actions.remove()}>Delete file</ActionButton>
          <ActionButton icon={<Upload />} onClick={actions.upload}>Upload report</ActionButton>
          <ActionButton icon={<RefreshCw />} onClick={actions.sync}>Sync</ActionButton>
        </div>
      </div>
      <p className="mb-[13px] pt-[11px] text-center text-[13.2px] leading-[17.5px] text-subtle">
        Press{" "}
        <kbd className="inline-block h-[17.5px] rounded-[4.5px] bg-surface px-[5.5px] align-top font-sans text-[12.1px] font-normal leading-[17.5px] text-fg ring-card">F8</kbd>{" "}
        to jump to notifications
      </p>
      <Toaster {...props} store={store} />
    </div>
  );
}

/** Mirrors the reference recording (`videos/components/toaster-dark.mp4`). */
export const Overview: Story = { render: (args) => <Demo {...args} autoPlay /> };

/** Nothing queued: press the buttons to raise toasts. */
export const Interactive: Story = { render: (args) => <Demo {...args} /> };

export const WithoutProgress: Story = { args: { showProgress: false }, render: (args) => <Demo {...args} autoPlay /> };

/** Region name and built-in texts replaced; the buttons and toast copy come from the app. */
export const Translated: Story = {
  args: { label: "Notificações", labels: { dismiss: "Fechar", loading: "A carregar" } },
  render: (args) => <Demo {...args} autoPlay />,
};
