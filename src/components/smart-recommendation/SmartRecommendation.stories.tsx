import type { Meta, StoryObj } from "@storybook/react-vite";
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
      { id: "full", label: "Full sync", description: "Re-copy every row. About 46 minutes." },
      { id: "skip", label: "Skip tonight", description: "Keep yesterday's snapshot." },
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
export const Disabled: Story = { args: { disabled: true } };
