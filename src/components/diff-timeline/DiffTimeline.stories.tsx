import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { DiffTimeline, type DiffEdit } from "./DiffTimeline";

const Dots = () => (
  <svg viewBox="0 0 12 12" fill="currentColor" aria-hidden>
    {[1, 5, 9].flatMap((y) => [1, 5, 9].map((x) => <rect key={`${x}-${y}`} x={x} y={y} width="2.2" height="2.2" rx=".4" />))}
  </svg>
);

/* The first six edits are the ones visible in the recording; the rest continue the run. */
const edits: DiffEdit[] = [
  { file: "app/page.tsx", at: 6, duration: 9, added: 22, removed: 0 },
  { file: "components/landing-page.tsx", at: 14, duration: 8, added: 38, removed: 0 },
  { file: "components/hero.tsx", at: 30, duration: 8, added: 44, removed: 0 },
  { file: "components/pricing.tsx", at: 46, duration: 8, added: 6, removed: 28 },
  { file: "lib/brand.ts", at: 56, duration: 8, added: 16, removed: 4 },
  { file: "components/landing-page.tsx", at: 68, duration: 10, added: 12, removed: 8 },
  { file: "public/hero.png", at: 82, duration: 4, added: 0, removed: 0 },
  { file: "components/hero.tsx", at: 100, duration: 10, added: 18, removed: 12 },
  { file: "app/page.tsx", at: 128, duration: 8, added: 9, removed: 3 },
];

const meta = {
  title: "Charts/Diff Timeline",
  component: DiffTimeline,
  tags: ["autodocs"],
  args: {
    title: "Frontend agent",
    subtitle: "PR #214",
    icon: <Dots />,
    edits,
    duration: 240,
    yMax: 400,
    autoPlay: true,
    speed: 15,
    onTimeChange: fn(),
    onComplete: fn(),
  },
  argTypes: { edits: { control: false }, icon: { control: false }, time: { control: { type: "range", min: 0, max: 240, step: 1 } } },
  decorators: [
    (Story) => (
      <div className="flex min-h-[542px] max-w-full items-center">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DiffTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/diff-timeline-dark.mp4`). */
export const Overview: Story = {};

/** Before the first edit. */
export const Waiting: Story = { args: { autoPlay: false, time: 0 } };

/** Playhead parked at 1:20, as late in the recording. */
export const Scrubbed: Story = { args: { autoPlay: false, time: 80 } };

/** The app owns the playhead (here a slider) and receives every change. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [time, setTime] = useState(80);
    return (
      <div>
        <DiffTimeline {...args} time={time} onTimeChange={setTime} />
        <input type="range" min={0} max={240} value={time} onChange={(e) => setTime(Number(e.target.value))} aria-label="Playhead" className="mt-2 w-full" />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    time: 80,
    title: "Agente de frontend",
    emptyLabel: "A aguardar a primeira edição…",
    labels: {
      timeline: (title) => `Cronologia de alterações de ${title}`,
      editing: "A editar",
      acrossFiles: (n) => `em ${n} ${n === 1 ? "ficheiro" : "ficheiros"}`,
      chart: (a, r, time) => `${a} linhas adicionadas e ${r} removidas após ${time}`,
      filesChanged: "Ficheiros alterados",
      added: "Adicionadas",
      removed: "Removidas",
      net: "Líquido",
    },
  },
};
