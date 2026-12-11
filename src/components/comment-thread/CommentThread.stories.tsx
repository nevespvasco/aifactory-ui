import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CommentThread, type CommentData } from "./CommentThread";

const comments: CommentData[] = [
  {
    id: "1",
    author: { name: "Lena Lindqvist" },
    time: "3min ago",
    command: "/edit",
    body: "Rename every “customers” to “members” on the pricing page.",
  },
  {
    id: "2",
    author: { name: "Atlas", kind: "agent" },
    time: "1min ago",
    status: { label: "Edit completed", state: "done", details: "Updated 6 occurrences on the pricing page." },
    delay: 0.8,
  },
];

const meta = {
  title: "Data/Comment Thread",
  component: CommentThread,
  tags: ["autodocs"],
  args: {
    title: "Comment",
    comments,
    placeholder: "Reply, or ask @Atlas...",
    onSubmit: fn(),
    onClose: fn(),
  },
  argTypes: { comments: { control: "object" } },
} satisfies Meta<typeof CommentThread>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/comment-thread-dark.mp4`). */
export const Overview: Story = {};

export const SingleMessage: Story = { args: { comments: comments.slice(0, 1) } };

export const AgentRunning: Story = {
  args: {
    comments: [
      comments[0]!,
      { ...comments[1]!, delay: 0, status: { label: "Editing pricing page", state: "running" } },
    ],
  },
};

export const AgentFailed: Story = {
  args: {
    comments: [
      comments[0]!,
      { ...comments[1]!, delay: 0, status: { label: "Edit failed", state: "error", details: "Page is locked." } },
    ],
  },
};
