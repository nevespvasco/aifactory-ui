import { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Dropzone, type DropzoneFile } from "./Dropzone";

const MB = 1_000_000;
const DESC = "PDF, PNG, JPG and more · up to 25 MB each";

const meta = {
  title: "Forms/Dropzone",
  component: Dropzone,
  tags: ["autodocs"],
  args: {
    files: [],
    description: DESC,
    onFilesAdded: fn(),
    onRemove: fn(),
    onRetry: fn(),
  },
  argTypes: { files: { control: "object" } },
  decorators: [(Story) => <div className="flex min-h-[424px] w-full flex-col items-center"><Story /></div>],
} satisfies Meta<typeof Dropzone>;

export default meta;
type Story = StoryObj<typeof meta>;

const mixed: DropzoneFile[] = [
  { id: "1", name: "Q3-Board-Report.pdf", size: 4.2 * MB, uploaded: 3.8 * MB, status: "uploading", hint: "almost done" },
  { id: "2", name: "Hero-Shot.png", size: 2.6 * MB, uploaded: 2.6 * MB, status: "done" },
  { id: "3", name: "Budget-2027.xlsx", size: 1.3 * MB, uploaded: 0.6 * MB, status: "error", error: "Connection lost" },
  { id: "4", name: "Product-Demo.mp4", size: 48 * MB, status: "error", error: "Too large – max 25 MB" },
];

export const Empty: Story = {};
export const Dragging: Story = { args: { dragging: true, dragCount: 4 } };
export const Uploading: Story = {
  args: {
    files: [
      { id: "1", name: "Q3-Board-Report.pdf", size: 4.2 * MB, uploaded: 2.2 * MB, status: "uploading", hint: "2s left" },
      { id: "2", name: "Hero-Shot.png", size: 2.6 * MB, uploaded: 1.7 * MB, status: "uploading", hint: "almost done" },
      { id: "3", name: "Budget-2027.xlsx", size: 1.3 * MB, uploaded: 0.8 * MB, status: "uploading", hint: "2s left" },
      { id: "4", name: "Product-Demo.mp4", size: 48 * MB, status: "error", error: "Too large – max 25 MB" },
    ],
  },
};
export const MixedStates: Story = { args: { files: mixed } };
export const Disabled: Story = { args: { disabled: true } };

const plan = [
  { id: "1", name: "Q3-Board-Report.pdf", size: 4.2 * MB, rate: 0.9 * MB },
  { id: "2", name: "Hero-Shot.png", size: 2.6 * MB, rate: 0.6 * MB },
  { id: "3", name: "Budget-2027.xlsx", size: 1.3 * MB, rate: 0.35 * MB, failAt: 0.6 * MB },
];

/** Mirrors the recording (`videos/components/dropzone-dark.mp4`): empty, drag over, drop, simulated uploads. */
export const Overview: Story = {
  render: (args) => {
    const [files, setFiles] = useState<DropzoneFile[]>([]);
    const [dragging, setDragging] = useState(false);
    useEffect(() => {
      const timers: number[] = [];
      let tick = 0;
      timers.push(window.setTimeout(() => setDragging(true), 600));
      timers.push(
        window.setTimeout(() => {
          setDragging(false);
          setFiles([
            ...plan.map((p) => ({ id: p.id, name: p.name, size: p.size, uploaded: 0, status: "uploading" as const })),
            { id: "4", name: "Product-Demo.mp4", size: 48 * MB, status: "error" as const, error: "Too large – max 25 MB" },
          ]);
        }, 1800),
      );
      const iv = window.setInterval(() => {
        tick += 1;
        setFiles((prev) =>
          prev.map((f) => {
            const p = plan.find((x) => x.id === f.id);
            if (!p || f.status !== "uploading") return f;
            const up = Math.min(p.size, (f.uploaded ?? 0) + p.rate * 0.25);
            if (p.failAt && up >= p.failAt) return { ...f, uploaded: p.failAt, status: "error", error: "Connection lost" };
            const left = Math.ceil((p.size - up) / p.rate);
            if (up >= p.size) return { ...f, uploaded: p.size, status: "done" };
            return { ...f, uploaded: up, hint: left <= 1 ? "almost done" : `${left}s left` };
          }),
        );
        if (tick > 80) window.clearInterval(iv);
      }, 250);
      return () => {
        timers.forEach(window.clearTimeout);
        window.clearInterval(iv);
      };
    }, []);
    return (
      <Dropzone
        {...args}
        files={files}
        dragging={dragging || undefined}
        dragCount={4}
        onRemove={(id) => setFiles((f) => f.filter((x) => x.id !== id))}
      />
    );
  },
};

/** Fully wired: dropped or browsed files are appended to the list and can be removed. */
export const Interactive: Story = {
  render: (args) => {
    const [files, setFiles] = useState<DropzoneFile[]>([]);
    return (
      <Dropzone
        {...args}
        files={files}
        onFilesAdded={(added) => {
          args.onFilesAdded?.(added);
          setFiles((prev) => [
            ...prev,
            ...added.map((f, i) => ({
              id: `${Date.now()}-${prev.length + i}`,
              name: f.name,
              size: f.size,
              uploaded: f.size,
              status: "done" as const,
            })),
          ]);
        }}
        onRemove={(id) => setFiles((f) => f.filter((x) => x.id !== id))}
      />
    );
  },
};

/** Every UI text through `labels`. The Interactive story above is the controlled setup (the app owns `files`). */
export const Translated: Story = {
  args: {
    files: mixed,
    description: "PDF, PNG, JPG e mais · até 25 MB cada",
    labels: {
      prompt: "Largue ficheiros aqui ou",
      browse: "procure",
      empty: "Ainda sem ficheiros",
      release: (n) => `Largue para enviar ${n} ${n === 1 ? "ficheiro" : "ficheiros"}`,
      files: "Ficheiros",
      uploaded: "Enviado",
      uploadFailed: "Falha no envio",
      fileSize: (size) => `${size} MB`,
      fileProgress: (uploaded, total) => `${uploaded} de ${total} MB`,
      uploadOf: (name) => `Envio de ${name}`,
      retry: (name) => `Tentar de novo ${name}`,
      remove: (name) => `Remover ${name}`,
      uploadingOf: (n, total) => `A enviar ${n} de ${total}`,
      bytesOf: (uploaded, total) => `${uploaded} de ${total} MB`,
      doneOf: (done, total) => `${done} de ${total} enviados`,
    },
  },
};
