import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { SmartRecommendation } from "./SmartRecommendation";

const meta = {
  title: "AI/Smart Recommendation",
  component: SmartRecommendation,
  tags: ["autodocs"],
  args: {
    title: "Smart recommendation",
    children: (
      <>
        Only 4% of rows changed since yesterday – switching to <strong>Incremental sync</strong> saves about 40 minutes.
      </>
    ),
    signalLabel: "Strong signal",
    signalStrength: 3,
    acceptLabel: "Accept incremental sync",
    alternativesLabel: "Alternatives",
    alternatives: [
      { id: "incremental", label: "Incremental sync", recommended: true, signalStrength: 3, signalTone: "success" },
      { id: "full", label: "Full refresh", signalStrength: 1, signalTone: "warning" },
      { id: "skip", label: "Skip tonight", signalStrength: 1, signalTone: "muted" },
    ],
    defaultOpen: true,
    disabled: false,
    onAccept: fn(),
    onSelectAlternative: fn(),
    onOpenChange: fn(),
  },
  argTypes: {
    signalStrength: { control: "inline-radio", options: [0, 1, 2, 3] },
    icon: { control: false },
    children: { control: false },
    open: { control: "boolean" },
  },
} satisfies Meta<typeof SmartRecommendation>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/smart-recommendation-dark.mp4`). */
export const Overview: Story = {};

export const Collapsed: Story = { args: { defaultOpen: false } };
export const WeakSignal: Story = { args: { signalLabel: "Weak signal", signalStrength: 1 } };
export const Accepted: Story = { args: { defaultAccepted: true } };
export const Disabled: Story = { args: { disabled: true } };

/** The app owns the expanded state and the chosen alternative. */
export const Controlled: Story = {
  render: (args) => {
    const [open, setOpen] = useState(true);
    const [selected, setSelected] = useState("incremental");
    return (
      <SmartRecommendation {...args} open={open} onOpenChange={setOpen} selectedAlternative={selected} onSelectAlternative={setSelected} />
    );
  },
};

/** The Alternatives button text replaced through `labels` (the shared English `alternativesLabel` arg is cleared). */
export const Translated: Story = {
  args: {
    title: "Recomendação inteligente",
    children: (
      <>
        Apenas 4% das linhas mudaram desde ontem – passar para a <strong>sincronização incremental</strong> poupa cerca de 40 minutos.
      </>
    ),
    signalLabel: "Sinal forte",
    acceptLabel: "Aceitar sincronização incremental",
    alternativesLabel: undefined,
    labels: { alternatives: "Alternativas", recommended: "Recomendado", accepted: "aceite", undo: "Anular" },
  },
};
