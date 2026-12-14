import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { CalendarClock, LayoutDashboard, User } from "lucide-react";
import { AgentMemoryScreen, type MemoryGroup } from "./AgentMemoryScreen";

const groups: MemoryGroup[] = [
  { id: "you", label: "About you", accent: "#b98af0", icon: <User />, rows: [
    { id: "lead", text: "Lead with the decision, then the reasons – three lines or fewer", source: "Thread", uses: 34, last: "26m" },
    { id: "vienna", text: "Works from Vienna – times in CET, nothing booked before 9:00", source: "You", uses: 12, last: "5h" },
    { id: "friday", text: "Nothing goes out to clients on a Friday afternoon", source: "Decision", uses: 6, last: "2d" },
    { id: "euros", text: "Prices in euros with the sign after the number: 1 240 €", source: "writing-style.md", uses: 9, last: "1d" },
    { id: "british", text: "Writes in British English – colour, organise, analyse", source: "You", uses: 21, last: "1h" },
  ] },
  { id: "northwind", label: "Northwind", accent: "#4fb0fe", rows: [
    { id: "priya", text: "Priya Shah signs off on anything that reaches Northwind's customers", source: "Thread", uses: 8, last: "42m" },
    { id: "events", text: "Order events are JSON with a version field", source: "Decision", uses: 5, last: "4h" },
    { id: "dash", text: "Their team opens the dashboard at 8:30 – the numbers are ready by 8:00", source: "Thread", uses: 3, last: "3d" },
  ] },
  { id: "platform", label: "Platform", accent: "#7dcf9f", rows: [
    { id: "staging", text: "Staging gets a deploy only once every test passes – no skipping, not even for a hotfix", source: "You", uses: 14, last: "6m", bump: { at: 3.5, uses: 15, last: "now" } },
    { id: "api", text: "Two clients still call API v1 – write to them before anything changes", source: "v1-traffic.csv", uses: 2, last: "3h" },
  ] },
  { id: "evalkit", label: "Evalkit", accent: "#f2a15c", rows: [
    { id: "scores", text: "Scores show one decimal – 87.4, never 87.38", source: "Decision", uses: 4, last: "2d" },
  ] },
];

const meta = {
  title: "Screens/Agent Memory",
  component: AgentMemoryScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    groups,
    tabs: [{ id: "saved", label: "Saved" }, { id: "review", label: "To review", count: 2, hot: true, countLabel: "waiting" }],
    selectedId: "friday",
    detail: {
      appliesTo: "Everywhere",
      learned: "From a decision · 16 days ago",
      used: "6 times · last 2 days ago",
      cameFrom: {
        question: "Send the weekly update to Northwind now?",
        answer: "Not on a Friday afternoon – Monday at 9:00.",
        meta: "You, in the Inbox · 16 days ago",
        open: "Open",
      },
      usedIn: [
        { id: "weekly", icon: <CalendarClock />, title: "Weekly update", note: "Held it until Monday 9:00 · 2 days ago" },
        { id: "client", icon: <LayoutDashboard />, title: "Client dashboard", note: "Moved the launch email to Monday · 9 days ago" },
      ],
    },
    labels: { search: "Search memory", remember: "Remember", appliesTo: "Applies to", learned: "Learned", used: "Used", cameFrom: "Where it came from", usedWhere: "Where it was used", forget: "Forget", inboxBadge: "5" },
    autoPlay: true,
    onForget: fn(),
    onRemember: fn(),
    onSelectMemory: fn(),
    onSelectedChange: fn(),
    onTabChange: fn(),
    onQueryChange: fn(),
    onToggleGroup: fn(),
    onOpenGroupsChange: fn(),
    onForgottenChange: fn(),
    onOpenSource: fn(),
    onCloseDetail: fn(),
    onToggleDetail: fn(),
    onAppliesToPress: fn(),
  },
  argTypes: { groups: { control: false }, detail: { control: false }, tabs: { control: false }, labels: { control: false } },
} satisfies Meta<typeof AgentMemoryScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/agent-memory-dark.mp4`): a memory gets used again and ticks up. */
export const Overview: Story = {};
/** Frozen. */
export const Static: Story = { args: { autoPlay: false } };

/** The sidebar wired to the app, with translated sidebar and screen text (partial `labels` merge over English). */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Settings: "Definições" },
      sectionLabels: { w: "Espaço de trabalho" },
      labels: { sidebar: "Barra lateral", toggleSidebar: "Mostrar ou ocultar a barra lateral" },
    },
    labels: { search: "Pesquisar memória", remember: "Lembrar", appliesTo: "Aplica-se a", learned: "Aprendido", used: "Usado", cameFrom: "De onde veio", usedWhere: "Onde foi usado", forget: "Esquecer", memory: "Memória", closeTab: "Fechar separador", togglePanel: "Mostrar ou ocultar o painel" },
    autoPlay: false,
  },
};

/** Selection, tab, search text, open groups and forgotten memories owned by the app. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [selected, setSelected] = useState("vienna");
    const [tab, setTab] = useState("saved");
    const [query, setQuery] = useState("");
    const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({ northwind: false });
    const [forgotten, setForgotten] = useState<string[]>([]);
    return (
      <AgentMemoryScreen
        {...args}
        selected={selected}
        onSelectedChange={setSelected}
        tab={tab}
        onTabChange={setTab}
        query={query}
        onQueryChange={setQuery}
        openGroups={openGroups}
        onOpenGroupsChange={setOpenGroups}
        forgotten={forgotten}
        onForgottenChange={setForgotten}
      />
    );
  },
};
