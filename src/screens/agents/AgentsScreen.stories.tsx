import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Bug, FileText, Layers, Package, Search, Sparkles, Circle } from "lucide-react";
import { ClaudeIcon, GeminiIcon, GitHubIcon, GmailIcon, LinearIcon, NotionIcon, SlackIcon, StripeIcon, DriveIcon, OpenAIIcon } from "@/components/autonomy-dial/brandIcons";
import { AgentsScreen, type AgentsView } from "./AgentsScreen";

const mark = (c: string, k: "a" | "b" | "c" | "d" | "e" | "f") => (
  <svg viewBox="0 0 20 20" className="size-5" fill={c} aria-hidden>
    {k === "a" && <path d="M3 4h6v4H3zM11 4h6v4h-6zM3 10h6v6H3z" opacity=".9" />}
    {k === "b" && <path d="M3 3h5v5H3zM12 3h5v5h-5zM3 12h5v5H3zM12 12h5v5h-5z" opacity=".9" />}
    {k === "c" && <path d="M10 2l8 4v8l-8 4-8-4V6z" opacity=".9" />}
    {k === "d" && <path d="M10 2l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" />}
    {k === "e" && <path d="M4 14l6-10 6 10z" />}
    {k === "f" && <circle cx="10" cy="10" r="6" />}
  </svg>
);
const sq = (c: string) => <span className="inline-block size-[18px] rounded-[4px]" style={{ background: c }} />;
const apps = (...i: React.ReactNode[]) => i;

const meta = {
  title: "Screens/Agents",
  component: AgentsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Fieldwork",
    nav: [
      { items: ["Thread", { label: "Inbox", count: 2 }, "Tasks", "Memory", "Agents", "Skills"] },
      { label: "Workspace", items: ["Schedules", "Activity", "Usage", "Permissions", "Settings"] },
    ],
    activeNav: "Agents",
    filters: [
      { id: "all", label: "All agents", count: 6 },
      { id: "working", label: "Working", count: 3 },
      { id: "idle", label: "Idle", count: 2 },
      { id: "paused", label: "Paused", count: 1 },
    ],
    newAgent: "New agent",
    agents: [
      { id: "builder", name: "Builder", role: "Writes and ships code", icon: mark("#c8c8cc", "a"), status: "Working", statusTone: "info", access: "Access to 3 apps", apps: apps(<GitHubIcon key="g" />, <LinearIcon key="l" />, <SlackIcon key="s" />), model: "Opus 5.5", modelIcon: <ClaudeIcon />, runs: "38 runs", cost: "€46" },
      { id: "reviewer", name: "Reviewer", role: "Reviews pull requests", icon: mark("#c8c8cc", "b"), status: "Working", statusTone: "info", access: "Access to 2 apps", apps: apps(<GitHubIcon key="g" />, <SlackIcon key="s" />), model: "Sonnet 5.5", modelIcon: <ClaudeIcon />, runs: "64 runs", cost: "€22" },
      { id: "writer", name: "Writer", role: "Drafts posts, emails and notes", icon: mark("#c8c8cc", "c"), status: "Working", statusTone: "info", access: "Access to 3 apps", apps: apps(<GmailIcon key="g" />, <DriveIcon key="d" />, <NotionIcon key="n" />), model: "Sonnet 5.5", modelIcon: <ClaudeIcon />, runs: "27 runs", cost: "€12" },
      { id: "ops", name: "Ops", role: "Keeps data and tools tidy", icon: mark("#e8b04a", "d"), status: "Idle", statusTone: "neutral", access: "Access to 3 apps", apps: apps(<StripeIcon key="s" />, <LinearIcon key="l" />, <GitHubIcon key="g" />), model: "GPT-6 mini", modelIcon: <OpenAIIcon />, runs: "112 runs", cost: "€9" },
      { id: "researcher", name: "Researcher", role: "Reads widely, writes cited briefs", icon: mark("#e8b04a", "e"), status: "Idle", statusTone: "neutral", access: "Access to 2 apps", apps: apps(<Search key="s" />, <NotionIcon key="n" />), model: "Gemini 3.8 Pro", modelIcon: <GeminiIcon />, runs: "9 runs", cost: "€32" },
      { id: "support", name: "Support", role: "Answers customer questions", icon: mark("#8a8a90", "f"), status: "Paused", statusTone: "warning", access: "Access to 2 apps", apps: apps(<GmailIcon key="g" />, <StripeIcon key="s" />), model: "Grok 5", modelIcon: <Sparkles />, runs: "0 runs", cost: "€0" },
    ],
    selectedId: "builder",
    detail: {
      name: "Builder",
      role: "Writes and ships code",
      icon: mark("#c8c8cc", "a"),
      messageLabel: "Message",
      fields: [
        { label: "Status", value: <><span className="size-2 rounded-full bg-success" />Checking 48,210 rows</> },
        { label: "Model", value: <><ClaudeIcon />Opus 5.5</> },
        { label: "Reports to", value: <><span className="inline-flex size-4 items-center justify-center rounded-full bg-raised text-[8px]">AM</span>Alex Morgan</> },
      ],
      runsTitle: "Runs",
      runsSummary: "38 this week · €46.20",
      bars: [0.2, 0.5, 0.3, 0.4, 0.2, 0.2, 0.5, 0.9, 0.3, 0.8, 0.8, 0.3, 0.5, 0.3],
      dimBars: 7,
      chartAxis: { y: ["10", "5", "0"], x: ["2 weeks ago", "Today"] },
      instructionsTitle: "Instructions",
      instructions: "You work in the Fieldwork monorepo. Keep pull requests small, write tests first and never deploy to production without a person approving it. When a migration touches user data, ask first.",
      showAll: "Show all",
      skillsTitle: "Skills",
      skillsLink: "Skills",
      skills: ["Code review", "Release notes", "Spreadsheet analysis"],
      canUseTitle: "Can use",
      canUseLink: "Permissions",
      canUse: [
        { label: "GitHub", icon: <GitHubIcon /> },
        { label: "Linear", icon: <LinearIcon /> },
        { label: "Slack", icon: <SlackIcon /> },
      ],
      recentTitle: "Recent tasks",
      recent: [
        { label: "Migrate users table", when: "now", icon: <Circle className="text-info" /> },
        { label: "Fix flaky checkout test", when: "3 hours ago", icon: <span className="size-2 rounded-full bg-success" /> },
        { label: "Billing webhooks", when: "yesterday", icon: <span className="size-2 rounded-full bg-success" /> },
      ],
    },
    onSelect: fn(),
    onFilterChange: fn(),
    onViewChange: fn(),
    onNewAgent: fn(),
    onMessage: fn(),
    onOpenPanel: fn(),
    onShowAllInstructions: fn(),
    onOpenSkills: fn(),
    onOpenPermissions: fn(),
    onTogglePanel: fn(),
  },
  argTypes: { nav: { control: false }, agents: { control: false }, detail: { control: false } },
} satisfies Meta<typeof AgentsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;
void [Bug, FileText, Layers, Package, sq];

/** Mirrors `videos/screens/agents-dark.mp4`: card grid with the Builder panel open. */
export const Overview: Story = {};

/** The sidebar wired to the app, the detail panel's close button, and Portuguese screen text. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Agents: "Agentes", Skills: "Competências", Schedules: "Agendamentos", Activity: "Atividade", Usage: "Utilização", Permissions: "Permissões", Settings: "Definições" },
      sectionLabels: { g1: "Espaço de trabalho" },
    },
    onClosePanel: fn(),
    labels: { gridView: "Vista em grelha", listView: "Vista em lista", openPanel: "Abrir painel", closeTab: "Fechar separador", togglePanel: "Mostrar ou ocultar painel", noAgents: "Sem agentes" },
  },
};

/** Filter tab, grid / list view and selected card owned by the app. */
export const Controlled: Story = {
  render: function ControlledRender(args) {
    const [filter, setFilter] = useState("working");
    const [view, setView] = useState<AgentsView>("list");
    const [selectedId, setSelectedId] = useState("reviewer");
    return (
      <AgentsScreen
        {...args}
        filter={filter}
        onFilterChange={setFilter}
        view={view}
        onViewChange={setView}
        selectedId={selectedId}
        onSelectedIdChange={setSelectedId}
      />
    );
  },
};
