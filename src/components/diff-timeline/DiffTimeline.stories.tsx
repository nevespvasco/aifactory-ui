import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { DiffTimeline, type DiffEdit } from "./DiffTimeline";

const edits: DiffEdit[] = [
  { file: "app/page.tsx", at: 6, duration: 9, added: 22, removed: 0, hunk: ["+ import { LandingPage } from \"@/components/landing-page\";", "+ export default function Page() {"] },
  { file: "components/landing-page.tsx", at: 14, duration: 8, added: 38, removed: 0, hunk: ["+ export function LandingPage() {", "+   return <main className=\"landing\"><Hero /></main>;"] },
  { file: "components/hero.tsx", at: 30.5, duration: 6.5, added: 44, removed: 0, hunk: ["+ export function Hero() {", "+   return <section className=\"hero\">…</section>;"] },
  { file: "components/pricing.tsx", at: 47, duration: 8, added: 6, removed: 28, hunk: ["- const plans = legacyPlans;", "+ const plans = [free, pro, team];"] },
  { file: "lib/brand.ts", at: 57, duration: 8, added: 16, removed: 4, hunk: ["- export const accent = \"#3b82f6\";", "+ export const accent = \"#4d8dff\";"] },
  { file: "components/landing-page.tsx", at: 78, duration: 9, added: 12, removed: 8, hunk: ["+ <Pricing />", "- <LegacyPricing />"] },
  { file: "public/hero.png", at: 92, duration: 4, added: 0, removed: 0 },
  { file: "components/hero.tsx", at: 104, duration: 9, added: 26, removed: 6, hunk: ["+ <Image src=\"/hero.png\" alt=\"\" priority />", "- <div className=\"hero-art\" />"] },
  { file: "components/pricing.tsx", at: 120, duration: 8, added: 20, removed: 12, hunk: ["+ export function Pricing() {", "-   return null;"] },
  { file: "app/page.tsx", at: 136, duration: 8, added: 14, removed: 10, hunk: ["+ export const metadata = { title: \"Home\" };", "- export const dynamic = \"force-static\";"] },
  { file: "components/hero.test.tsx", at: 150, duration: 10, added: 58, removed: 0, hunk: ["+ it(\"renders the headline\", () => {", "+   render(<Hero />);"] },
  { file: "lib/brand.ts", at: 168, duration: 8, added: 4, removed: 11, hunk: ["+ export const radius = 10;", "- export const radius = 8;"] },
  { file: "components/hero.tsx", at: 182, duration: 8, added: 6, removed: 9, hunk: ["+ <Cta href=\"#pricing\">See pricing</Cta>", "- <Cta href=\"#\">Start</Cta>"] },
  { file: "components/hero.test.tsx", at: 198, duration: 10, added: 28, removed: 0, hunk: ["+ it(\"links to pricing\", () => {", "+   expect(screen.getByText(\"See pricing\")).toBeVisible();"] },
  { file: "components/landing-page.tsx", at: 216, duration: 10, added: 24, removed: 6, hunk: ["+ <Footer />", "- <footer className=\"old\" />"] },
];

const meta = {
  title: "Charts/Diff Timeline",
  component: DiffTimeline,
  tags: ["autodocs"],
  args: {
    title: "Frontend agent",
    subtitle: "PR #214",
    edits,
    duration: 240,
    yMax: 400,
    autoPlay: true,
    speed: 17.86,
    onTimeChange: fn(),
    onComplete: fn(),
  },
  argTypes: { edits: { control: false }, time: { control: { type: "range", min: 0, max: 240, step: 1 } } },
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

/** Mirrors the reference recording (`videos/components/diff-timeline-dark.mp4`): hovering the chart ends the run. */
export const Overview: Story = { args: { speed: 18.5, startDelay: 0.6355, finishOnHover: true } };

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
      done: (n, time) => `Concluído · ${n} edições em ${time}`,
      group: (title) => `${title} – linhas adicionadas e removidas ao longo do tempo; use as setas para percorrer as edições`,
      binary: "binário",
      changedLines: "Linhas alteradas",
      acrossFiles: (n) => `em ${n} ${n === 1 ? "ficheiro" : "ficheiros"}`,
      chart: (a, r, time) => `${a} linhas adicionadas e ${r} removidas após ${time}`,
      filesChanged: "Ficheiros alterados",
      added: "Adicionadas",
      removed: "Removidas",
      net: "Líquido",
    },
  },
};
