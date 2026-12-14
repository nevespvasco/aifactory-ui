import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { RewindBranches, type RewindAttempt } from "./RewindBranches";

const attempts: RewindAttempt[] = [
  {
    id: "a1",
    name: "Attempt 1",
    color: "#0190fe",
    baseTokens: 10_000,
    steps: [
      { label: "Read schema", start: 0, end: 6, tokens: 10_000 },
      { label: "Write migration", start: 6, end: 14, tokens: 13_000, checkpoint: "Schema read" },
      { label: "Run migration", start: 14, end: 20, tokens: 10_000, checkpoint: "Migration written" },
      { label: "Drop old table", start: 20, end: 26, tokens: 6_000 },
    ],
    outcome: { status: "failed", label: "12 tests fail" },
    rewindTo: 14,
  },
  {
    id: "a2",
    name: "Attempt 2",
    color: "#a651f0",
    steps: [
      { label: "Batch the writes", start: 14.8, end: 20, tokens: 7_000 },
      { label: "Run migration", start: 20, end: 25, tokens: 9_000, checkpoint: "Writes batched" },
    ],
    outcome: { status: "failed", label: "Lock timeout" },
    rewindTo: 20,
  },
  {
    id: "a3",
    name: "Attempt 3",
    color: "#13b3a0",
    steps: [
      { label: "Backfill in batches", start: 20.8, end: 27, tokens: 8_000 },
      { label: "Drop old table", start: 27, end: 33, tokens: 4_000, checkpoint: "Backfill done" },
    ],
    outcome: { status: "passed", label: "Tests pass" },
  },
];

const meta = {
  title: "Agents/Rewind Branches",
  component: RewindBranches,
  tags: ["autodocs"],
  args: {
    title: "Migrate billing to Stripe v2",
    attempts,
    autoPlay: true,
    loop: true,
    speed: 5,
    showContext: true,
    contextWindow: 200_000,
    onPlayingChange: fn(),
    onRewind: fn(),
    onComplete: fn(),
  },
  argTypes: {
    speed: { control: { type: "range", min: 1, max: 10, step: 0.5 } },
    startAt: { control: { type: "number", step: 0.5 } },
    attempts: { control: false },
    formatStatus: { control: false },
    formatDrop: { control: false },
  },
} satisfies Meta<typeof RewindBranches>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/rewind-branches-dark.mp4`). */
export const Overview: Story = { args: { startAt: 0.437 } };

/** Attempt 1 failed; the playhead has rewound to the "Migration written" checkpoint. */
export const Rewinding: Story = { args: { autoPlay: false, startAt: 6.9 } };

/** Attempt 2 branched off the checkpoint and is working. */
export const Branched: Story = { args: { autoPlay: false, startAt: 8.6 } };

/** The third attempt passed. */
export const Resolved: Story = { args: { autoPlay: false, startAt: 16.2 } };

/** Timeline only, without the context panel. */
export const WithoutContext: Story = { args: { showContext: false, autoPlay: false, startAt: 6.9 } };

/** The app owns the playing flag. */
export const Controlled: Story = {
  args: { startAt: 8.6 },
  render: function ControlledStory(args) {
    const [playing, setPlaying] = useState(false);
    return (
      <RewindBranches
        {...args}
        playing={playing}
        onPlayingChange={(next) => {
          args.onPlayingChange?.(next);
          setPlaying(next);
        }}
      />
    );
  },
};

/** Portuguese copy. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    startAt: 6.9,
    nowLabel: "agora",
    contextLabel: "Contexto",
    labels: {
      playhead: "Cabeça de reprodução",
      pause: "Pausar",
      play: "Reproduzir",
      timelineName: (now, total, status) => `Linha temporal em ${now} de ${total}: ${status}`,
      atWork: (name) => `${name} a trabalhar`,
      passed: (name) => `${name} passou`,
      stopped: (name) => `${name} parou`,
      rewindingTo: (cp) => `A recuar para ${cp}`,
      checkpoint: "ponto de controlo",
      rewindDrops: (size) => `O recuo liberta ${size}`,
      window: (size) => `janela de ${size}`,
      contextOf: (name) => `Contexto de ${name}`,
      contextValue: (kept, window) => `${kept} de ${window} tokens`,
      notStarted: "não iniciada",
    },
  },
};
