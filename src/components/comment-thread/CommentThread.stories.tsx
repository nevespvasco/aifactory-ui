import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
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
    onDraftChange: fn(),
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

/** The app owns the composer text. */
export const Controlled: Story = {
  render: (args) => {
    const [draft, setDraft] = useState("Looks good, ship it");
    return <CommentThread {...args} draft={draft} onDraftChange={setDraft} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    title: "Comentário",
    placeholder: undefined,
    labels: {
      closeThread: "Fechar conversa",
      messageCount: (n) => `${n} ${n === 1 ? "mensagem" : "mensagens"}`,
      replyPlaceholder: "Responder...",
      reply: "Resposta",
      sendReply: "Enviar resposta",
    },
  },
};
