import type { Meta, StoryObj } from "@storybook/react-vite";
import { GlassFolder } from "./GlassFolder";

const meta = {
  title: "Illustrations/Glass Folder",
  component: GlassFolder,
  tags: ["autodocs"],
  argTypes: { core: { control: "color" }, rim: { control: "color" }, animated: { control: "boolean" } },
} satisfies Meta<typeof GlassFolder>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/glass-folder-dark.mp4`). */
export const Overview: Story = {};

export const Static: Story = { args: { animated: false } };

export const Violet: Story = {
  args: { body: ["#9a7cf0", "#7c5fd8"], rim: "#8466e0", core: "#5d5290" },
};

/** Opt-in accessible name: the root becomes `role="img"`. */
export const Labelled: Story = { args: { animated: false, label: "Folder" } };
