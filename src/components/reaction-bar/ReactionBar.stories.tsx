import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Heart, MessageCircle, Repeat, Send } from "lucide-react";
import { ReactionBar, type ReactionBarItem } from "./ReactionBar";

const items: ReactionBarItem[] = [
  { id: "like", label: "Like", icon: <Heart />, count: 128, toggle: true, countLabel: (n) => `${n} likes` },
  { id: "comment", label: "Comment", icon: <MessageCircle />, count: 24, toggle: true, countLabel: (n) => `${n} comments` },
  { id: "repost", label: "Repost", icon: <Repeat />, count: 9, toggle: true, countLabel: (n) => `${n} reposts` },
  { id: "share", label: "Share", icon: <Send />, count: 0, hideZero: true, toggle: true, countLabel: (n) => (n === 1 ? "1 share" : `${n} shares`) },
];

const coloured: ReactionBarItem[] = [
  { id: "like", label: "Like", icon: <Heart />, count: 128, toggle: true, activeColor: "#f0667a", fillWhenActive: true },
  { id: "reply", label: "Reply", icon: <MessageCircle />, count: 24 },
  { id: "repost", label: "Repost", icon: <Repeat />, count: 9, toggle: true, activeColor: "#7fcf9b" },
  { id: "share", label: "Share", icon: <Send /> },
];

const meta = {
  title: "Primitives/Reaction Bar",
  component: ReactionBar,
  tags: ["autodocs"],
  args: { items, animateIn: true, onToggle: fn(), onAction: fn() },
  argTypes: { items: { control: false } },
} satisfies Meta<typeof ReactionBar>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/reaction-bar-dark.mp4`). */
export const Overview: Story = {};

/** Each item picks its own active colour; `fillWhenActive` fills the icon. */
export const CustomColours: Story = { args: { items: coloured } };

export const Active: Story = {
  args: { items: items.map((item) => (item.toggle ? { ...item, active: true } : item)) },
};

export const Disabled: Story = { args: { items: items.map((item) => ({ ...item, disabled: true })) } };

/** Count formatting follows `locale`; the toolbar name comes from `labels`. */
export const Translated: Story = {
  args: {
    locale: "pt-PT",
    labels: { reactions: "Reações" },
    items: [
      { id: "like", label: "Gosto", icon: <Heart />, count: 12840, toggle: true, activeColor: "#f0667a", fillWhenActive: true },
      { id: "reply", label: "Responder", icon: <MessageCircle />, count: 24 },
      { id: "share", label: "Partilhar", icon: <Send /> },
    ],
  },
};
