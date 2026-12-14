import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { RateLimitPlanner, type RateLimitRun } from "./RateLimitPlanner";

/** 3x3 dot-matrix glyph; `mask` picks which of the nine cells are lit. */
const Dots = ({ color, mask }: { color: string; mask: string }) => (
  <>
    {mask.split("").map((cell, i) =>
      cell === "1" ? (
        <i key={i} className="absolute size-[3px] rounded-[1px]" style={{ left: (i % 3) * 4.5, top: Math.floor(i / 3) * 4.5, background: color }} />
      ) : null,
    )}
  </>
);

const SpreadIcon = () => (
  <svg viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
    <path d="M1.5 9.5 4.5 4l3 5.5 2.5-5.5" />
    <path d="M1.5 12h11" />
  </svg>
);

const runs: RateLimitRun[] = [
  { id: "inbox", name: "Inbox triage", glyph: <Dots color="#0190fe" mask="000101111" />, color: "#8a8a8f", start: 8, duration: 4.8, peak: 46, running: true, rise: 1, decay: 1.5 },
  { id: "lead", name: "Lead research", glyph: <Dots color="#a651f0" mask="111010101" />, color: "#a651f0", start: 10.75, duration: 6.05, peak: 82, rise: 1.2, decay: 2.4 },
  { id: "report", name: "Report writer", glyph: <Dots color="#13b3a0" mask="000101111" />, color: "#13b3a0", start: 15.5, duration: 6.5, peak: 74, rise: 0.9, decay: 2.2 },
  { id: "review", name: "Code review", glyph: <Dots color="#ee3e9e" mask="010111101" />, color: "#ee3e9e", start: 18.5, duration: 4, peak: 36, rise: 0.6, decay: 1.8 },
];

const meta = {
  title: "Charts/Rate Limit Planner",
  component: RateLimitPlanner,
  tags: ["autodocs"],
  args: {
    title: "Rate limit",
    subtitle: "4 runs · 41M tokens · 120k / min",
    runs,
    limit: 120,
    softLimit: 96,
    now: 10.5,
    marker: { time: 23, label: "Nightly batch" },
    paceDelta: 0.12,
    defaultSelectedId: "lead",
    addLabel: "Add run",
    spreadLabel: "Spread out",
    spreadIcon: <SpreadIcon />,
    onRunChange: fn(),
    onAddRun: fn(),
    onSpreadOut: fn(),
    onRemoveRun: fn(),
    onEditRun: fn(),
    onSelectedIdChange: fn(),
  },
  argTypes: { runs: { control: false }, spreadIcon: { control: false }, autoPlay: { control: false } },
} satisfies Meta<typeof RateLimitPlanner>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/rate-limit-planner-dark.mp4`): Lead research is dragged from the morning into the afternoon peak. */
export const Overview: Story = { args: { autoPlay: { runId: "lead", to: 12 + 25 / 60, duration: 2170, delay: 241 } } };

export const UnderLimit: Story = {
  args: { runs: runs.map((r) => (r.id === "lead" ? { ...r, start: 11 } : r)) },
};

export const CloseToLimit: Story = {
  args: { runs: runs.map((r) => (r.id === "lead" ? { ...r, start: 12 + 40 / 60 } : r)) },
};

export const OverLimit: Story = {
  args: { runs: runs.map((r) => (r.id === "lead" ? { ...r, start: 14.75 } : r)) },
};

/** The app owns the selected run. */
export const Controlled: Story = {
  render: (args) => {
    const [selectedId, setSelectedId] = useState("report");
    return <RateLimitPlanner {...args} selectedId={selectedId} onSelectedIdChange={setSelectedId} />;
  },
};

/** Every UI text replaced through `labels` and the caption props. */
export const Translated: Story = {
  args: {
    title: "Limite de pedidos",
    subtitle: "4 execuções · 41M tokens · 120k / min",
    nowLabel: "Agora",
    runningLabel: "A decorrer",
    addLabel: "Adicionar execução",
    spreadLabel: "Distribuir",
    marker: { time: 23, label: "Lote noturno" },
    runs: runs.map((r) => (r.id === "lead" ? { ...r, start: 14.75 } : r)),
    labels: {
      overLimit: (from, to) => `Acima do limite · ${from}–${to}`,
      closeToLimit: (pct) => `Perto do limite · pico ${pct}%`,
      underLimit: (pct) => `Abaixo do limite · pico ${pct}%`,
      peak: (value, time) => `Pico ${value}k · ${time}`,
      startTime: (name) => `Hora de início de ${name}`,
      takesOver: (name, from, fits) => `${name} ultrapassa o limite às ${from}. Cabe às ${fits}.`,
      moveTo: (time) => `Mover para ${time}`,
      projection: (pct, time, pace) =>
        `${pace ? `Hoje está ${Math.round(Math.abs(pace) * 100)}% ${pace > 0 ? "acima" : "abaixo"} do plano – a este ritmo o pico chega a ` : "O pico chega a "}${pct}% do limite às ${time}`,
    },
  },
};
