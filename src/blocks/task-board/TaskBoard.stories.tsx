import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { TaskBoard, type TaskCardData, type TaskLabel } from "./TaskBoard";

const L = {
  website: { name: "Website", color: "#4aa8f5" },
  feature: { name: "Feature", color: "#a6d8ff" },
  billing: { name: "Billing", color: "#a855f7" },
  bug: { name: "Bug", color: "#ec4899" },
  mobile: { name: "Mobile", color: "#14b8a6" },
} satisfies Record<string, TaskLabel>;

// placeholder: assignees are not readable in the recording (avatar photos only), so the "Assignee N" aria names are generic.
const a = (n: number) => ({ name: `Assignee ${n}`, tone: (["brown", "navy", "teal", "purple", "green"] as const)[n % 5] });

const tasks: TaskCardData[] = [
  { id: "214", key: "NW-214", title: "Add the launch banner to the marketing site", status: "todo", priority: "medium", estimate: "M", created: "Oct 2", labels: [L.website, L.feature], assignee: a(1) },
  { id: "209", key: "NW-209", title: "Currency rounding in annual invoices", status: "todo", priority: "high", created: "Sep 28", labels: [L.billing, L.bug], due: { label: "2d", tone: "warn" }, assignee: a(2) },
  { id: "197", key: "NW-197", title: "Follow up with the beta customers about pricing", status: "todo", priority: "low", created: "Sep 24", progress: "2/4", assignee: a(3) },
  { id: "221", key: "NW-221", title: "Review the onboarding copy for the new plans", status: "in-review", priority: "medium", created: "Oct 2", labels: [L.website], due: { label: "1d", tone: "warn" }, assignee: a(4) },
  { id: "205", key: "NW-205", title: "Add usage limits to the plan comparison table", status: "in-review", priority: "high", estimate: "L", created: "Sep 27", labels: [L.website, L.feature], assignee: a(0) },
  { id: "188", key: "NW-188", title: "Push notification opt-in on iOS", status: "in-review", priority: "medium", created: "Sep 21", labels: [L.mobile], pullRequest: "#412", assignee: a(1) },
  { id: "230", key: "NW-230", title: "Export guide for the help center", status: "in-progress", priority: "medium", created: "Sep 30", labels: [L.website], assignee: a(2) },
  { id: "201", key: "NW-201", title: "Proration when teams add seats mid-month", status: "in-progress", priority: "high", created: "Sep 23", labels: [L.billing], due: { label: "4d", tone: "quiet" }, assignee: a(3) },
  { id: "176", key: "NW-176", title: "Offline mode for the task list", status: "in-progress", priority: "medium", estimate: "XL", created: "Sep 16", labels: [L.mobile, L.feature], pullRequest: "#398", assignee: a(4) },
  { id: "160", key: "NW-160", title: "Dark mode for the dashboard", status: "done", priority: "medium", created: "Sep 12", labels: [L.website, L.feature], assignee: a(0) },
  { id: "171", key: "NW-171", title: "Fix crash when uploading large avatars", status: "done", priority: "high", created: "Sep 15", labels: [L.mobile, L.bug], assignee: a(1) },
];

const meta = {
  title: "Blocks/Task Board",
  component: TaskBoard,
  tags: ["autodocs"],
  args: {
    breadcrumb: ["Northwind", "Launch", "Sprint 12"],
    columns: [
      { status: "todo", title: "Todo" },
      { status: "in-review", title: "In review" },
      { status: "in-progress", title: "In progress" },
      { status: "done", title: "Done" },
    ],
    tasks,
    countLabel: "11 tasks",
    onFilter: fn(),
    onTaskOpen: fn(),
    onQueryChange: fn(),
    onCompactChange: fn(),
    onStarredChange: fn(),
  },
  argTypes: { tasks: { control: "object" } },
} satisfies Meta<typeof TaskBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/task-board-dark.mp4`). Avatars are neutral placeholders. */
export const Overview: Story = {};

/** Counter follows the search. */
export const Filtered: Story = { args: { countLabel: undefined } };

/** Search, compact mode and star are owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [query, setQuery] = useState("checkout");
    const [compact, setCompact] = useState(true);
    const [starred, setStarred] = useState(true);
    return (
      <TaskBoard
        {...args}
        countLabel={undefined}
        query={query}
        onQueryChange={(q) => { setQuery(q); args.onQueryChange?.(q); }}
        compact={compact}
        onCompactChange={(c) => { setCompact(c); args.onCompactChange?.(c); }}
        starred={starred}
        onStarredChange={(s) => { setStarred(s); args.onStarredChange?.(s); }}
      />
    );
  },
};

/** Portuguese texts. */
export const Translated: Story = {
  args: {
    countLabel: undefined,
    breadcrumb: [{ id: "nw", label: "Northwind" }, { id: "launch", label: "Lançamento" }, { id: "s12", label: "Sprint 12" }],
    columns: [
      { status: "todo", title: "Por fazer" },
      { status: "in-review", title: "Em revisão" },
      { status: "in-progress", title: "Em curso" },
      { status: "done", title: "Feito" },
    ],
    searchPlaceholder: "Pesquisar",
    filterLabel: "Filtrar",
    compactLabel: "Compacto",
    labels: {
      taskBoard: "Quadro de tarefas",
      breadcrumb: "Caminho",
      star: "Favorito",
      tasks: (n) => `${n} tarefas`,
      noLabels: "Sem etiquetas",
      estimate: (e) => `Estimativa ${e}`,
      created: (d) => `Criada ${d}`,
      priority: (l) => `prioridade ${l}`,
      status: { todo: "Por fazer", "in-review": "Em revisão", "in-progress": "Em curso", done: "Feito" },
    },
  },
};
