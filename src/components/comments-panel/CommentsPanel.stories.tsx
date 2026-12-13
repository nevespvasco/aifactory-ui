import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CommentsPanel, type CommentsPanelItem } from "./CommentsPanel";

const comments: CommentsPanelItem[] = [
  {
    id: "1",
    author: { name: "Mara Lindqvist" },
    time: "2min ago",
    command: "/Edit",
    body: "Rename every “customers” to “members” on the pricing page.",
    category: "edits",
    action: { label: "Run edit" },
  },
  {
    id: "2",
    author: { name: "Jonas Weber" },
    time: "5min ago",
    body: "Should we mention the launch discount in the hero too?",
    category: "questions",
  },
  {
    id: "3",
    author: { name: "Lena Hart" },
    time: "11min ago",
    body: "The new illustrations look great on mobile.",
  },
  {
    id: "4",
    author: { name: "Omar Haddad" },
    time: "18min ago",
    command: "/Edit",
    body: "Swap the footer CTA to “Start free trial”.",
    category: "edits",
    action: { label: "Run edit" },
  },
  {
    id: "5",
    author: { name: "Priya Nair" },
    time: "24min ago",
    body: "Is the annual price shown before tax?",
    category: "questions",
  },
];

const meta = {
  title: "Data/Comments Panel",
  component: CommentsPanel,
  tags: ["autodocs"],
  args: {
    title: "Comments",
    comments,
    filters: [
      { id: "all", label: "All" },
      { id: "questions", label: "Questions" },
      { id: "edits", label: "Edits", count: 2 },
    ],
    currentUser: { name: "Sam Okafor" },
    placeholder: "Add a comment or /edit...",
    onSubmit: fn(),
    onAction: fn(),
    onFilterChange: fn(),
    animateIn: true,
    onClose: fn(),
    onDraftChange: fn(),
  },
  argTypes: {
    comments: { control: "object" },
    filters: { control: "object" },
    filter: { control: "text" },
  },
} satisfies Meta<typeof CommentsPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/comments-panel-dark.mp4`). */
export const Overview: Story = {};

export const EditsOnly: Story = { args: { defaultFilter: "edits" } };

export const Empty: Story = { args: { comments: [] } };

export const WithoutFilters: Story = { args: { filters: undefined, sortable: false } };

/** The app owns the selected filter and the composer text. */
export const Controlled: Story = {
  render: (args) => {
    const [filter, setFilter] = useState("edits");
    const [draft, setDraft] = useState("");
    return <CommentsPanel {...args} filter={filter} onFilterChange={setFilter} draft={draft} onDraftChange={setDraft} />;
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    title: "Comentários",
    placeholder: undefined,
    comments: [],
    filters: [
      { id: "all", label: "Todos" },
      { id: "questions", label: "Perguntas" },
      { id: "edits", label: "Edições", count: 2 },
    ],
    labels: {
      closeComments: "Fechar comentários",
      filterComments: "Filtrar comentários",
      filterOptions: "Opções de filtro",
      sortComments: "Ordenar comentários",
      newestFirst: "Mais recentes primeiro",
      oldestFirst: "Mais antigos primeiro",
      resolveComment: "Resolver comentário",
      reopenComment: "Reabrir comentário",
      actionApplied: "Edição aplicada",
      undo: "Anular",
      noComments: "Sem comentários",
      addCommentPlaceholder: "Adicionar um comentário...",
      addComment: "Adicionar um comentário",
      sendComment: "Enviar comentário",
    },
  },
};
