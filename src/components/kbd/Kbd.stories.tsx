import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Kbd, ShortcutList, type Shortcut } from "./Kbd";

const meta = {
  title: "Primitives/Kbd",
  component: Kbd,
  tags: ["autodocs"],
  args: { keys: ["Ctrl", "K"], size: "md" },
  argTypes: { size: { control: "inline-radio", options: ["xs", "sm", "md"] } },
} satisfies Meta<typeof Kbd>;

export default meta;
type Story = StoryObj<typeof meta>;

const shortcuts: Shortcut[] = [
  { label: "Search runs and files", keys: { mac: ["⌘", "K"], win: ["Ctrl", "K"] } },
  { label: "New task", keys: { mac: ["C"], win: ["C"] } },
  { label: "Run the agent", keys: { mac: ["⌘", "↵"], win: ["Ctrl", "Enter"] } },
  { label: "Stop the run", keys: { mac: ["⌘", "."], win: ["Ctrl", "."] } },
  { label: "Approve and continue", keys: { mac: ["⌘", "⇧", "A"], win: ["Ctrl", "Shift", "A"] } },
  { label: "Close the panel", keys: { mac: ["Esc"], win: ["Esc"] } },
];

const list = (defaultPlatform: string) => (
  <div className="w-full max-w-[25rem] pb-10">
  <ShortcutList
    title="Keyboard shortcuts"
    platforms={[
      { id: "mac", label: "macOS" },
      { id: "win", label: "Windows" },
    ]}
    defaultPlatform={defaultPlatform}
    shortcuts={shortcuts}
    footer={
      <>
        Press <Kbd size="xs" keys={["?"]} className="bg-white/5 text-subtle [box-shadow:inset_0_0_0_0.5px_color-mix(in_oklab,var(--color-white)_3.6%,transparent)]" /> anytime to open this list
      </>
    }
  />
  </div>
);

/** Mirrors the reference recording (`videos/components/kbd-dark.mp4`). */
export const Overview: Story = { render: () => list("mac") };
export const Windows: Story = { render: () => list("win") };
export const Single: Story = { args: { keys: undefined, children: "Esc" } };
export const Small: Story = { args: { size: "sm", keys: ["?"] } };

/** The app owns the selected platform. */
export const Controlled: Story = {
  render: () => {
    const [platform, setPlatform] = useState("mac");
    return (
      <div className="w-full max-w-[25rem] pb-10">
        <ShortcutList platforms={[{ id: "mac", label: "macOS" }, { id: "win", label: "Windows" }]} shortcuts={shortcuts} platform={platform} onPlatformChange={setPlatform} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  render: () => (
    <div className="w-full max-w-[25rem] pb-10">
      <ShortcutList
        platforms={[{ id: "mac", label: "macOS" }, { id: "win", label: "Windows" }]}
        shortcuts={shortcuts}
        defaultPlatform="win"
        labels={{ keyboardShortcuts: "Atalhos de teclado", platform: "Plataforma", then: (k) => `depois ${k}` }}
      />
    </div>
  ),
};
