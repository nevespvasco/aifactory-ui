import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RunTransit } from "./RunTransit";

const meta = {
  title: "Agents/Run Transit",
  component: RunTransit,
  tags: ["autodocs"],
  args: {
    title: "Customer migration",
    source: { name: "Postgres", detail: "prod-eu-1" },
    destination: { name: "Supabase", detail: "eu-central-1" },
    progress: 0,
    progressSeconds: 640,
    etaSeconds: 13 * 60 + 37,
    etaLabel: "ETA",
    autoPlay: true,
    timeScale: 37.5,
    tickMs: 200,
    startDelay: 200,
    actor: "Migrator",
    openLabel: "Open",
    onOpen: fn(),
    onComplete: fn(),
  },
  argTypes: {
    progress: { control: { type: "range", min: 0, max: 1, step: 0.01 } },
    icon: { control: false },
    headIcon: { control: false },
  },
} satisfies Meta<typeof RunTransit>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/run-transit-dark.mp4`): the ETA counts down in 7.5 s steps every 200 ms as the rail fills. */
export const Overview: Story = {};

export const Static: Story = { args: { autoPlay: false, progress: 0.28, etaSeconds: 9 * 60 + 49 } };
export const JustStarted: Story = { args: { autoPlay: false, progress: 0, etaSeconds: 13 * 60 + 37 } };
export const Arrived: Story = { args: { autoPlay: false, progress: 1, etaSeconds: 0 } };

/** Portuguese copy and countdown. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    progress: 1,
    etaSeconds: 0,
    title: "Migração de clientes",
    etaLabel: "Previsão",
    openLabel: "Abrir",
    formatEta: (s) => `${Math.floor(s / 60)} min ${s % 60} s`,
    labels: { transferProgress: "Progresso da transferência", arrived: "CHEGOU" },
  },
};
