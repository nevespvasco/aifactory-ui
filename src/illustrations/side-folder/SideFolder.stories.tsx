import type { Meta, StoryObj } from "@storybook/react-vite";
import { SideFolder } from "./SideFolder";

const meta = {
  title: "Illustrations/Side Folder",
  component: SideFolder,
  tags: ["autodocs"],
  argTypes: { core: { control: "color" }, rim: { control: "color" }, animated: { control: "boolean" } },
} satisfies Meta<typeof SideFolder>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/illustrations/side-folder-dark.mp4`). */
export const Overview: Story = {};

export const Static: Story = { args: { animated: false } };

export const Mint: Story = {
  args: { body: ["#6fe0c0", "#4cc7a6"], rim: "#58d4b4", core: "#c6f3e6", glow: "rgba(90,230,190,0.4)" },
};

/** With `label` the folder is exposed as one image; without it it stays decorative. */
export const Labelled: Story = { args: { label: "Folder" } };

export const Translated: Story = { args: { label: "Pasta" } };
