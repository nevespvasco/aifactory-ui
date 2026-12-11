import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Brain, CheckCircle2, FileCode, FileSpreadsheet, FileText, Folder, GitFork, HelpCircle, Inbox, LayoutGrid, ListChecks, MessageSquare, Settings, Table2, CircleHelp } from "lucide-react";
import { InboxScreen } from "./InboxScreen";

const purple = "text-[#b690ee]";
const meta = {
  title: "Screens/Inbox",
  component: InboxScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Fieldwork",
    active: "Inbox",
    nav: [
      { items: [{ label: "Thread", icon: MessageSquare }, { label: "Inbox", icon: Inbox, count: 5 }, { label: "Tasks", icon: ListChecks }, { label: "Memory", icon: Brain }] },
      { label: "Workspace", items: [{ label: "Settings", icon: Settings }] },
    ],
    list: {
      title: "Inbox",
      count: 5,
      tabs: ["Open", "Done"],
      items: [
        { id: "q", icon: <GitFork className={purple} />, title: "Which queue should the ingest servi…", sub: "Ingest pipeline · 4m" },
        { id: "e", icon: <LayoutGrid className="text-accent" />, title: "Which empty state for the dashboar…", sub: "Client dashboard · 18m", unread: true },
        { id: "w", icon: <CheckCircle2 className="text-success" />, title: "Send the weekly update to Northwin…", sub: "Weekly update · 42m", unread: true },
        { id: "t", icon: <CircleHelp className="text-warning" />, title: "What tone should the launch post h…", sub: "Launch post · 1h" },
        { id: "a", icon: <GitFork className={purple} />, title: "Keep the old API until March or drop…", sub: "API migration · 3h" },
      ],
    },
    selectedId: "q",
    detail: {
      eyebrowIcon: <GitFork />,
      eyebrow: "Ingest pipeline · 4 minutes ago",
      title: "Which queue should the ingest service use?",
      description: "Events arrive in bursts of up to 20k a minute. The service needs retries, and a way to replay a day of events after a bad deploy.",
      options: [
        { id: "kafka", title: "Kafka", tag: "Recommended", summary: "A durable log – replay is built in", pros: ["Replays any day after a bad deploy", "Takes the bursts with room to spare"], cons: ["One more cluster to run", "Overkill below a thousand events a minute"] },
        { id: "sqs", title: "SQS", summary: "Managed, nothing to operate" },
        { id: "pg", title: "Postgres queue", summary: "Use the database you already have" },
      ],
      placeholder: "Or tell it something else...",
      later: "Later",
      send: "Send",
    },
    panel: {
      tabs: [
        { id: "ingest", label: "Ingest", icon: <ListChecks />, closable: true },
        { id: "design", label: "ingest-", icon: <FileText /> },
        { id: "load", label: "load-te", icon: <Table2 /> },
      ],
      activeTab: "ingest",
      summary: "Take in Northwind's order events and keep a day of them to replay after a bad deploy.",
      facts: [
        { label: "Status", value: <span className="inline-flex items-center gap-2"><span className="size-3.5 rounded-full border-[1.5px] border-muted" />Waiting on you <span className="text-subtle">2/4</span></span> },
        { label: "Project", value: "Northwind" },
        { label: "Started", value: "Mon, Nov 3" },
      ],
      stepsLabel: "Steps",
      steps: [
        { id: "1", label: "Draft the event schema", state: "done" },
        { id: "2", label: "Load test at 20k a minute", state: "done" },
        { id: "3", label: "Pick a queue", state: "active", badge: "Needs you" },
        { id: "4", label: "Deploy to staging", state: "todo" },
      ],
      artifactsLabel: "Artifacts",
      artifacts: [
        { id: "a", label: "ingest-design.md", icon: <FileText className="text-accent" /> },
        { id: "b", label: "load-test-results.csv", icon: <FileSpreadsheet className="text-success" /> },
        { id: "c", label: "event-schema.json", icon: <FileCode className="text-warning" /> },
        { id: "d", label: "staging", icon: <Folder className="text-warning" /> },
      ],
    },
    onSelectItem: fn(),
    onSelectedChange: fn(),
    onFilterChange: fn(),
    onSelectOption: fn(),
    onOptionChange: fn(),
    onAnswerChange: fn(),
    onLater: fn(),
    onSend: fn(),
    onSelectTab: fn(),
    onTabChange: fn(),
    onCloseTab: fn(),
    onNewTab: fn(),
    onTogglePanel: fn(),
    onOpenArtifact: fn(),
  },
  argTypes: { nav: { control: false }, list: { control: false }, detail: { control: false }, panel: { control: false } },
} satisfies Meta<typeof InboxScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/inbox-dark.mp4`). */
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
    labels: { closeTab: "Fechar separador", newTab: "Novo separador", togglePanel: "Alternar painel", inboxFilter: "Filtro da entrada", unread: "Por ler" },
  },
};

/** The app owns the selected row, the filter, the chosen option, the answer text and the panel tab. */
export const Controlled: Story = {
  render: (args) => {
    const [selected, setSelected] = useState("e");
    const [filter, setFilter] = useState("Open");
    const [option, setOption] = useState<string | undefined>("sqs");
    const [answer, setAnswer] = useState("Prefer something we already run");
    const [tab, setTab] = useState("design");
    return (
      <InboxScreen
        {...args}
        selected={selected}
        onSelectedChange={setSelected}
        filter={filter}
        onFilterChange={setFilter}
        option={option}
        onOptionChange={setOption}
        answer={answer}
        onAnswerChange={setAnswer}
        tab={tab}
        onTabChange={setTab}
      />
    );
  },
};
