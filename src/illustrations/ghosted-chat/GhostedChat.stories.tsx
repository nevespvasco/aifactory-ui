import type { Meta, StoryObj } from "@storybook/react-vite";
import { GhostedChat } from "./GhostedChat";

const meta = {
  title: "Illustrations/Ghosted Chat",
  component: GhostedChat,
  tags: ["autodocs"],
  args: {
    heading: "No new messages",
    messages: [
      { text: "Hi team!", kind: "sent", at: 150 },
      { text: "Are you by any chance looking for a recruiter?", kind: "received", at: 1000 },
      { text: "Hello?", kind: "sent", at: 3000, glow: true },
    ],
    receipt: "Read",
    receiptAt: 3500,
    autoPlay: true,
    hold: 4,
  },
} satisfies Meta<typeof GhostedChat>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/ghosted-chat-dark.mp4`). */
export const Overview: Story = {};
export const Static: Story = { args: { autoPlay: false } };
