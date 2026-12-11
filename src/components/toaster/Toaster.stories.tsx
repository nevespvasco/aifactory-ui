import { useEffect, useMemo, type ReactNode } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileText, RefreshCw, Save, Trash2, Upload } from "lucide-react";
import { Toaster, createToastStore } from "./Toaster";

const meta = {
  title: "Overlays/Toaster",
  component: Toaster,
  tags: ["autodocs"],
  args: { duration: 4000, visibleToasts: 3, hotkey: "F8", position: "inline", showProgress: true, onDismiss: fn() },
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
      className="flex h-8 items-center gap-2.5 rounded-md border border-line bg-surface px-2.5 text-left text-[13px] font-medium text-fg transition-[background-color,transform] duration-150 ease-out-quint hover:bg-raised active:scale-[0.98] [&_svg]:size-3.5 [&_svg]:stroke-[1.5] [&_svg]:text-muted"
    >
      {icon}
      {children}
    </button>
  );
}

/** `autoPlay` presses Save draft, Delete file and Upload report in the recording's order and rhythm. */
function Demo({ autoPlay, ...props }: React.ComponentProps<typeof Toaster> & { autoPlay?: boolean }) {
  const store = useMemo(() => createToastStore(), []);
  const { toast } = store;
  const actions = useMemo(
    () => ({
      save: () => toast.success("Draft saved", { description: "Q3 Board Report · all changes kept" }),
      remove: () =>
        toast("File moved to trash", {
          description: "Budget-2027.xlsx",
          icon: <Trash2 />,
          action: { label: "Undo", onClick: onUndo },
        }),
      upload: () =>
        toast.promise(new Promise((resolve) => setTimeout(resolve, 2400)), {
          loading: { title: "Uploading report...", description: "Q3-Board-Report.pdf · 4.2 MB" },
          success: { title: "Report uploaded", description: "Shared with 4 people in Finance" },
          error: { title: "Upload failed", description: "Check your connection and try again" },
        }),
      sync: () => toast.error("Sync failed", { description: "Finance drive is not reachable" }),
    }),
    [toast],
  );

  useEffect(() => {
    if (!autoPlay) return;
    const timers = [
      setTimeout(actions.save, 100),
      setTimeout(actions.remove, 700),
      setTimeout(actions.upload, 1900),
    ];
    return () => timers.forEach(clearTimeout);
  }, [autoPlay, actions]);

  return (
    <div className="flex h-[424px] w-[356px] flex-col gap-0">
      <div className="rounded-xl border border-line bg-[#1c1c1e] p-3 shadow-card">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-md border border-line bg-surface text-muted">
            <FileText className="size-3.5 stroke-[1.5]" />
          </span>
          <div>
            <p className="text-[13px] font-medium leading-5 text-fg">Q3 Board Report</p>
            <p className="text-[13px] leading-5 text-subtle">Finance · edited 2 min ago</p>
          </div>
        </div>
        <div className="mt-[11px] grid grid-cols-2 gap-2">
          <ActionButton icon={<Save />} onClick={actions.save}>Save draft</ActionButton>
          <ActionButton icon={<Trash2 />} onClick={actions.remove}>Delete file</ActionButton>
          <ActionButton icon={<Upload />} onClick={actions.upload}>Upload report</ActionButton>
          <ActionButton icon={<RefreshCw />} onClick={actions.sync}>Sync</ActionButton>
        </div>
      </div>
      <p className="pb-[15px] pt-2.5 text-center text-[13px] leading-[18px] text-subtle">
        Press{" "}
        <kbd className="mx-0.5 inline-flex h-[18px] items-center rounded-[5px] border border-line bg-sunken px-1 font-sans text-[12px] font-medium text-fg-soft">
          F8
        </kbd>{" "}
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
