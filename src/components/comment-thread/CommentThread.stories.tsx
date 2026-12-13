import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CommentThread, type CommentData } from "./CommentThread";

/** A flat illustrated portrait stands in for the photo used in the recording. */
const portrait =
  "data:image/svg+xml;utf8," +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="#c4d3dc"/>` +
      `<ellipse cx="32" cy="27" rx="15" ry="17" fill="#8a3d24"/><path d="M8 64c2-14 12-19 24-19s22 5 24 19z" fill="#efeee8"/>` +
      `<rect x="27" y="36" width="10" height="11" rx="4" fill="#e7b99b"/><ellipse cx="32" cy="29" rx="10.5" ry="12.5" fill="#e7b99b"/>` +
      `<path d="M21 26c1-9 7-12 12-12s10 3 10 11c-5 0-11-2-14-6-2 4-5 6-8 7z" fill="#8a3d24"/></svg>`,
  );

const comments: CommentData[] = [
  {
    id: "1",
    author: { name: "Lena Lindqvist", avatarSrc: portrait },
    time: "3min ago",
    command: "/edit",
    body: "Rename every “customers” to “members” on the pricing page.",
  },
  {
    id: "2",
    author: { name: "Atlas", kind: "agent" },
    time: "1min ago",
    status: {
      label: "Edit completed",
      state: "done",
      items: ["Renamed 12 mentions in 3 sections", "Kept “customer support” as it is", "Left the legal pages untouched"],
    },
    delay: 0.7,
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
  render: function Render(args) {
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
      closeThread: "Fechar comentário",
      messageCount: (n) => `${n} ${n === 1 ? "mensagem" : "mensagens"}`,
      replyPlaceholder: "Responder...",
      reply: "Resposta",
      sendReply: "Enviar resposta",
    },
  },
};
