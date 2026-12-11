import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Circle, FileText, Folder, Sheet } from "lucide-react";
import { AgentTasksScreen } from "./AgentTasksScreen";

const meta = {
  title: "Screens/Agent Tasks",
  component: AgentTasksScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Fieldwork",
    nav: [
      { items: ["Thread", { label: "Inbox", count: 5 }, "Tasks", "Memory"] },
      { label: "Workspace", items: ["Settings"] },
    ],
    activeNav: "Tasks",
    title: "Tasks",
    total: 9,
    tabs: ["Active", "Done"],
    newTask: "New task",
    needsYou: "Needs you",
    groups: [
      { id: "nw", name: "Northwind", tasks: [
        { id: "ingest", title: "Ingest pipeline", activity: "Picking a queue", state: "needs", needsYou: true, progress: "2/4", agents: 4, age: "4m" },
        { id: "client", title: "Client dashboard", activity: "Choosing an empty state", state: "needs", needsYou: true, progress: "1/3", agents: 3, age: "18m" },
        { id: "weekly", title: "Weekly update", activity: "Ready to send", state: "needs", needsYou: true, progress: "2/3", agents: 1, age: "42m" },
        { id: "onboarding", title: "Onboarding emails", activity: "Writing the draft", state: "working", progress: "1/3", agents: 1, age: "12m" },
      ] },
      { id: "pf", name: "Platform", tasks: [
        { id: "billing", title: "Billing webhooks", activity: "Deploying to staging", state: "working", progress: "3/4", agents: 2, age: "6m" },
        { id: "api", title: "API migration", activity: "Deciding the v1 end date", state: "needs", needsYou: true, progress: "2/4", agents: 2, age: "3h" },
        { id: "support", title: "Support triage", activity: "Rolling out to all queues", state: "working", progress: "2/3", agents: 2, age: "25m" },
      ] },
      { id: "ek", name: "Evalkit", tasks: [
        { id: "launch", title: "Launch post", activity: "Picking the tone", state: "needs", needsYou: true, progress: "1/4", agents: 2, age: "1h" },
        { id: "bench", title: "Benchmark suite", activity: "Running the evals", state: "working", progress: "3/5", agents: 1, age: "2m" },
      ] },
    ],
    selectedId: "ingest",
    detail: {
      tabTitle: "Ingest pipeline",
      summary: "Take in Northwind's order events and keep a day of the backlog, to replay after a bad deploy.",
      needsTag: "Needs you",
      waiting: "1 decision waiting",
      question: "Which queue should the ingest service use?",
      decide: "Decide",
      fields: [
        { label: "Status", value: <><Circle className="size-3 text-warning" />Picking a queue <span className="text-subtle">2/4</span></> },
        { label: "Project", value: "Northwind" },
        { label: "Started", value: "Mon, Nov 3" },
      ],
      stepsTitle: "Steps",
      steps: [
        { label: "Draft the event schema", state: "done" },
        { label: "Load test at 20k a minute", state: "done" },
        { label: "Pick a queue", state: "warn" },
        { label: "Deploy to staging", state: "todo" },
      ],
      happenedTitle: "What happened so far",
      happened: ["Asked you which queue to use", "Load test passed at 20k events a minute", "Wrote the design doc and the event schema"],
      artifactsTitle: "Artifacts",
      artifacts: [
        { label: "ingest-design.md", icon: <FileText /> },
        { label: "load-test-results.csv", icon: <Sheet /> },
        { label: "event-schema.json", icon: <FileText /> },
        { label: "staging", icon: <Folder /> },
      ],
      decidedTitle: "Decided",
      decided: { title: "Which format for the events?", meta: "JSON with a version field · 3 days ago" },
      showAgents: "Show agents",
    },
    onDecide: fn(),
    onTabChange: fn(),
    onSelectedChange: fn(),
    onSelectTask: fn(),
    onCollapsedChange: fn(),
    onToggleGroup: fn(),
    onNewTask: fn(),
    onNewTab: fn(),
    onShowAgents: fn(),
    onTogglePanel: fn(),
  },
  argTypes: { nav: { control: false }, groups: { control: false }, detail: { control: false } },
} satisfies Meta<typeof AgentTasksScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors `videos/screens/agent-tasks-dark.mp4`. */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    onCloseDetail: fn(),
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Settings: "Definições" },
      sectionLabels: { g1: "Espaço de trabalho" },
    },
  },
};

/** Tab, selected task and collapsed groups owned by the app. */
export const Controlled: Story = {
  render: (a) => {
    const [tab, setTab] = useState("Done");
    const [selected, setSelected] = useState(a.groups[0]?.tasks[1]?.id);
    const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
    return (
      <AgentTasksScreen {...a} tab={tab} onTabChange={setTab} selected={selected} onSelectedChange={setSelected} collapsed={collapsed} onCollapsedChange={setCollapsed} />
    );
  },
};

/** Portuguese text. */
export const Translated: Story = {
  args: {
    labels: { newTab: "Novo separador", closeTab: "Fechar separador", togglePanel: "Alternar painel", noTasks: "Sem tarefas" },
    title: "Tarefas",
    tabs: ["Ativas", "Concluídas"],
    newTask: "Nova tarefa",
    needsYou: "Precisa de si",
  },
};
