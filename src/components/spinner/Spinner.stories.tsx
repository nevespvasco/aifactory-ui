import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Spinner, SpinnerChecklist, type SpinnerCheck } from "./Spinner";

const meta = {
  title: "Primitives/Spinner",
  component: Spinner,
  tags: ["autodocs"],
  args: { size: 16, label: "Loading" },
  argTypes: { size: { control: "inline-radio", options: [12, 14, 16, 20] } },
} satisfies Meta<typeof Spinner>;

export default meta;
type Story = StoryObj<typeof meta>;

const checks: SpinnerCheck[] = [
  { id: "types", label: "Type check", duration: "12s", completeAt: 1100 },
  { id: "lint", label: "Lint", duration: "8s", completeAt: 1900 },
  { id: "unit", label: "Unit tests", duration: "41s", completeAt: 3200 },
  { id: "eval", label: "Eval suite", duration: "1m 04s", completeAt: 9000 },
];

/** Mirrors the reference recording (`videos/components/spinner-dark.mp4`). */
export const Overview: Story = {
  render: () => (
    <div className="flex flex-col items-center gap-[22px]">
      <SpinnerChecklist title="Checks" checks={checks} autoPlay onRerun={fn()} onComplete={fn()} />
      <div className="flex items-end gap-[26px]">
        {[12, 14, 16, 20].map((size) => (
          <div key={size} className="flex w-[26px] flex-col items-center gap-1.5">
            <span className="flex h-5 items-center">
              <Spinner size={size} label="" className="text-muted" />
            </span>
            <span className="text-[11px] tabular-nums text-white/50 light:text-black/60">{size}</span>
          </div>
        ))}
      </div>
    </div>
  ),
};

export const Playground: Story = {};
export const Sizes: Story = {
  render: () => (
    <div className="flex items-center gap-6">
      {[12, 14, 16, 20].map((size) => (
        <Spinner key={size} size={size} />
      ))}
    </div>
  ),
};
export const ChecklistDone: Story = {
  render: () => (
    <SpinnerChecklist title="Checks" checks={checks.map((c) => ({ ...c, done: true }))} onRerun={fn()} />
  ),
};

/** Every UI text replaced through `labels`. */
export const ChecklistTranslated: Story = {
  render: () => (
    <SpinnerChecklist
      title="Verificações"
      checks={[
        { id: "lint", label: "Lint", done: true, duration: "4s" },
        { id: "test", label: "Testes" },
      ]}
      labels={{ running: "A executar", rerun: "Repetir", checkRunning: "A executar", done: "Concluído" }}
    />
  ),
};
