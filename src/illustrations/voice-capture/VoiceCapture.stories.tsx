import type { Meta, StoryObj } from "@storybook/react-vite";
import { VoiceCapture } from "./VoiceCapture";

const actions = [
  { label: "Done", keys: ["⌥", "Space"] },
  { label: "Cancel", keys: ["Esc"] },
];

const meta = {
  title: "Illustrations/Voice Capture",
  component: VoiceCapture,
  tags: ["autodocs"],
  args: { actions, seconds: 7, autoPlay: true },
  argTypes: { autoPlay: { control: "boolean" }, seconds: { control: "number" } },
} satisfies Meta<typeof VoiceCapture>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/voice-capture-dark.mp4`). */
export const Overview: Story = {};

export const Paused: Story = { args: { autoPlay: false, seconds: 9 } };

/** With `label` the bar is exposed as one image; without it it stays decorative. */
export const Labelled: Story = { args: { label: "Dictation capture, recording" } };

export const Translated: Story = {
  args: {
    label: "Captura de ditado, a gravar",
    labels: { audioLevel: "Nível de áudio", elapsedTime: "Tempo decorrido" },
    actions: [
      { label: "Concluir", keys: ["⌥", "Espaço"] },
      { label: "Cancelar", keys: ["Esc"] },
    ],
  },
};
