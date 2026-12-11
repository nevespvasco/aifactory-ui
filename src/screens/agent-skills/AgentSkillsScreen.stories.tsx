import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Feather, BarChart3, BookOpen, Code2, FileText, Languages, Layers, ListChecks, Mic, PenLine, Presentation, Receipt, Search, Sheet, Sparkles, Wand2, Users } from "lucide-react";
import { AgentSkillsScreen } from "./AgentSkillsScreen";

const c = (I: typeof Mic, col: string) => (
  <span aria-hidden className="inline-flex size-[22px] shrink-0 items-center justify-center rounded-md" style={{ color: col, background: `color-mix(in srgb, ${col} 14%, transparent)` }}>
    <I className="size-3" />
  </span>
);
const meta = {
  title: "Screens/Agent Skills",
  component: AgentSkillsScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Fieldwork",
    nav: [
      { items: ["Thread", { label: "Inbox", count: 5 }, "Tasks", "Memory", "Skills"] },
      { label: "Workspace", items: ["Schedules", "Activity", "Usage", "Permissions", "Settings"] },
    ],
    activeNav: "Skills",
    title: "Skills",
    searchPlaceholder: "Search skills",
    newSkill: "New skill",
    categories: ["All", "Writing", "Research", "Engineering", "Data", "Documents"],
    installedTitle: "Installed",
    installed: [
      { id: "brand", name: "Brand voice", icon: c(Mic, "#c27cf0"), description: "Writes in Fieldwork's tone – short, warm, no jargon", source: "Yours", on: true },
      { id: "weekly", name: "Weekly report", icon: c(FileText, "#e08a45"), description: "Turns a week of work into a one-page update", source: "Built-in", on: true },
      { id: "meeting", name: "Meeting notes", icon: c(PenLine, "#7e7e86"), description: "Notes and next steps from a call recording", source: "Built-in", on: false },
      { id: "deep", name: "Deep research", icon: c(Search, "#5b8def"), description: "Reads widely, checks sources, writes a cited brief", source: "Built-in", on: true },
      { id: "watch", name: "Competitor watch", icon: c(Layers, "#8a7ad6"), description: "Spots price, product and campaign changes on rivals' sites", source: "@lena", on: true },
      { id: "review", name: "Code review", icon: c(Code2, "#3fa66b"), description: "Reviews a pull request for bugs, tests and naming", source: "Built-in", on: true },
      { id: "release", name: "Release notes", icon: c(Code2, "#5b8def"), description: "Writes release notes people outside engineering can read", source: "Yours", on: true },
      { id: "sheet", name: "Spreadsheet analysis", icon: c(Sheet, "#3fa66b"), description: "Cleans a sheet, finds the trend and says it in a sentence", source: "Built-in", on: true },
      { id: "chart", name: "Chart maker", icon: c(BarChart3, "#5b8def"), description: "Picks the right chart for the numbers and draws it", source: "@mika", on: true },
    ],
    discoverTitle: "Discover",
    discoverHint: "Skills others use – add one and your agent can do it right away",
    discover: [
      { id: "pdf", name: "PDF forms", icon: c(FileText, "#e8b04a"), description: "Reads and fills in PDF forms from your documents", source: "@sam", uses: "8.4K use it" },
      { id: "translate", name: "Translate & localize", icon: c(Languages, "#5b8def"), description: "Translates and adapts copy for each market", source: "Built-in", uses: "12.9K use it" },
      { id: "deck", name: "Slide deck", icon: c(Presentation, "#8a7ad6"), description: "Turns a brief into a short, clean deck", source: "Built-in", uses: "10.3K use it" },
      { id: "invoice", name: "Invoice extraction", icon: c(Receipt, "#e8b04a"), description: "Pulls amounts, dates and vendors out of invoices", source: "@jo", uses: "3.4K use it" },
      { id: "interview", name: "Interview synthesis", icon: c(Users, "#5b8def"), description: "Finds the patterns across customer interviews", source: "@nora", uses: "2K use it" },
      { id: "tasks", name: "Notes to tasks", icon: c(ListChecks, "#3fa66b"), description: "Turns any notes into tasks with owners and dates", source: "Built-in", uses: "7.6K use it" },
    ],
    detail: {
      name: "Brand voice",
      icon: <Feather />,
      meta: "Yours · v1.4",
      description: "Writes in Fieldwork's tone – short, warm, no jargon",
      turnOff: "Turn off",
      remove: "Remove",
      runsTitle: "Runs",
      runsSummary: "46× this week",
      bars: [0.7, 0.3, 0.6, 0.7, 0.2, 0.2, 0.67, 0.27, 0.37, 0.52, 0.72, 0.67, 0.52, 0.27],
      dimBars: 6,
      axis: { y: ["10", "5", "0"], x: ["2 weeks ago", "Today"] },
      stepsInTitle: "Steps in when you say",
      stepsIn: ["Write this in our voice", "Draft an email to a client", "Make this sound like us"],
      doesTitle: "What it does",
      does: ["Reads the brand guide in Drive", "Rewrites in short sentences, active voice", "Swaps jargon for plain words", "Checks British spelling"],
      needsTitle: "What it needs",
      needs: "Read files in Google Drive",
      permissions: "Permissions",
      ranTitle: "Ran lately",
      ran: [{ label: "Weekly update", when: "40 minutes ago" }, { label: "Onboarding emails", when: "3 hours ago" }],
    },
    onCategoryChange: fn(),
    onSearchChange: fn(),
    onEnabledChange: fn(),
    onToggleSkill: fn(),
    onAddSkill: fn(),
    onNewSkill: fn(),
    onTurnOff: fn(),
    onRemove: fn(),
    onTogglePanel: fn(),
  },
  argTypes: { nav: { control: false }, installed: { control: false }, discover: { control: false }, detail: { control: false } },
} satisfies Meta<typeof AgentSkillsScreen>;
export default meta;
type Story = StoryObj<typeof meta>;
void [BookOpen, Sparkles, Wand2];

/** Mirrors `videos/screens/agent-skills-dark.mp4`. */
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
      navLabels: { Thread: "Conversa", Inbox: "Entrada", Tasks: "Tarefas", Memory: "Memória", Skills: "Competências", Schedules: "Agendas", Activity: "Atividade", Usage: "Utilização", Permissions: "Permissões", Settings: "Definições" },
      sectionLabels: { g1: "Espaço de trabalho" },
    },
  },
};

/** Category, search text and the switches owned by the app. */
export const Controlled: Story = {
  render: (a) => {
    const [category, setCategory] = useState("Writing");
    const [search, setSearch] = useState("");
    const [enabled, setEnabled] = useState<Record<string, boolean>>({ brand: true, weekly: false });
    return (
      <AgentSkillsScreen {...a} category={category} onCategoryChange={setCategory} search={search} onSearchChange={setSearch} enabled={enabled} onEnabledChange={setEnabled} />
    );
  },
};

/** Portuguese text. */
export const Translated: Story = {
  args: {
    labels: { addSkill: (n) => `Adicionar ${n}`, skillEnabled: (n) => `${n} ativa`, closeTab: "Fechar separador", togglePanel: "Alternar painel" },
    searchPlaceholder: "Pesquisar competências",
    newSkill: "Nova competência",
  },
};
