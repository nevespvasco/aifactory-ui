import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FileSpreadsheet, FileText, Search, Server } from "lucide-react";
import { AgentThreadScreen } from "./AgentThreadScreen";

const meta = {
  title: "Screens/Agent Thread",
  component: AgentThreadScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Fieldwork",
    nav: [
      { items: ["Thread", { label: "Inbox", count: 5 }, "Tasks", "Memory"] },
      { label: "Workspace", items: ["Settings"] },
    ],
    activeNav: "Thread",
    running: "9 running",
    needYou: "5 need you",
    open: "Open",
    stop: "Stop",
    placeholder: "Ask for anything",
    approvalLabel: "Request approval",
    items: [
      { kind: "ran", id: "r1", text: "Ran 3 tools · 2.1s" },
      { kind: "text", id: "t1", text: "On it. I split it into four tasks and started them side by side – you'll only hear from me when something needs a decision." },
      { kind: "tasks", id: "tasks", tasks: [
        { id: "client", title: "Client dashboard", activity: "Drawing the empty states", progress: "1/3" },
        { id: "api", title: "API migration", activity: "Moving our own apps", progress: "1/4" },
      ] },
      { kind: "user", id: "u1", text: "How did the ingest load test go?" },
      { kind: "agent", id: "a1", name: "Orchestrator", time: "10:40 AM" },
      { kind: "ran", id: "r2", text: "Ran 2 tools · 1.1s" },
      { kind: "text", id: "t2", text: "It passed at 20k events a minute: p95 stayed under 100 ms and errors at 0.02%. Past 30k it starts to fall behind – well above Northwind's bursts." },
      { kind: "files", id: "f1", files: [{ id: "csv", name: "load-test-results.csv", icon: <FileSpreadsheet /> }, { id: "md", name: "ingest-design.md", icon: <FileText /> }] },
      { kind: "user", id: "u2", text: "Good. Get ingest onto staging today – and tell me what you need from me." },
      { kind: "agent", id: "a2", name: "Orchestrator", time: "11:49 AM" },
      { kind: "parallel", id: "p1", title: "Running 3 tools in parallel", rows: [
        { id: "x1", label: "Read ingest-design.md", icon: <FileText />, duration: "1.2s", state: "done" },
        { id: "x2", label: "Checked the staging cluster", icon: <Server />, duration: "2.2s", state: "running" },
        { id: "x3", label: "Compared Kafka, SQS and a Postgres queue", icon: <Search />, duration: "2.2s", state: "running" },
      ] },
    ],
    onStop: fn(),
    onOpenTask: fn(),
    onTogglePanel: fn(),
  },
  argTypes: { nav: { control: false }, items: { control: false } },
} satisfies Meta<typeof AgentThreadScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors `videos/screens/agent-thread-dark.mp4`. */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Settings: "Definições" },
      sectionLabels: { g1: "Espaço de trabalho" },
    },
    composer: { onSubmit: fn(), onValueChange: fn() },
  },
};

/** The app owns the composer text and appends what the user sends to the thread. */
export const Controlled: Story = {
  render: (a) => {
    const [items, setItems] = useState(a.items);
    const [value, setValue] = useState("");
    return (
      <AgentThreadScreen
        {...a}
        items={items}
        composer={{ value, onValueChange: setValue, onSubmit: (text) => { setItems((it) => [...it, { kind: "user", id: `u-${it.length}`, text }]); setValue(""); } }}
      />
    );
  },
};

/** Portuguese text. */
export const Translated: Story = {
  args: {
    labels: { togglePanel: "Alternar painel" },
    running: "9 em curso",
    needYou: "5 precisam de si",
    open: "Abrir",
    stop: "Parar",
    placeholder: "Pergunte o que quiser",
    approvalLabel: "Pedir aprovação",
    composer: { labels: { addAttachment: "Adicionar anexo", dictate: "Ditar", sendMessage: "Enviar mensagem" } },
  },
};
