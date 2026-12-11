import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { FolderOpen, LayoutGrid, Search, SquarePen, Grid3x3, Sigma, LayoutDashboard, Rows3 } from "lucide-react";
import { AgentRunScreen } from "./AgentRun";

const ic = "size-[18px] stroke-[1.5]";
const g = (c: string) => <Grid3x3 className="shrink-0" style={{ color: c }} />;

const meta = {
  title: "Screens/AI Chat Agents",
  component: AgentRunScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    shell: {
      brand: { name: "N", icon: <span className="inline-flex size-5 items-center justify-center rounded-md bg-surface text-[11px] font-medium text-fg">N</span> },
      searchPlaceholder: "Search",
      user: { name: "Alex Morgan", initials: "AM" },
      nav: [
        { id: "a", items: [
          { id: "new", label: "New chat", icon: <SquarePen className={ic} /> },
          { id: "folders", label: "Folders", icon: <FolderOpen className={ic} /> },
          { id: "apps", label: "Integrations", icon: <LayoutGrid className={ic} /> },
        ] },
        { id: "b", items: ["Q3 Campaign", "Brand assets", "Hiring", "Research"].map((l) => ({ id: l, label: l, icon: <FolderOpen className={ic} /> })) },
      ],
    },
    title: "Assistant",
    placeholder: "Ask anything or use / for commands...",
    userMessage: "Prepare the Q4 board report and send it to the board",
    reply: "On it. Research pulls the numbers, Analyst builds the charts, Writer drafts the slides and Publisher checks and sends – I'll tell you when something needs you.",
    stuckReply: "Research is stuck: HubSpot isn't connected, and the forecast slide needs the Q4 pipeline.",
    question: { agent: "Research", title: "HubSpot isn't connected", connect: "Connect HubSpot", skip: "Skip the pipeline" },
    task: "Prepare the Q4 board report and send it to the board",
    doneLabel: "done",
    needsYouLabel: "Needs you",
    workingLabel: "Working",
    queuedLabel: "Queued",
    idleLabel: "Idle",
    nothingYet: "Nothing yet",
    waitsLabel: "Waits for its turn",
    orchestrator: { name: "Orchestrator", role: "Plans and hands out", model: "Opus 5.5", icon: <Grid3x3 className="text-[#6a8ee0]" />, steps: ["Reading the request", "Planning – 4 agents, 1 hand-off", "Watching the agents"] },
    agents: [
      { id: "research", name: "Research", icon: g("#5b8def"), role: "Pulls the numbers", model: "Sonnet 5.5", steps: ["Pulling Q4 revenue from Stripe", "Pulling the pipeline from HubSpot"] },
      { id: "analyst", name: "Analyst", icon: <Sigma className="text-[#8a6ad6]" />, role: "Builds the charts", model: "Sonnet 5.5" },
      { id: "writer", name: "Writer", icon: <LayoutDashboard className="text-[#3fa66b]" />, role: "Drafts the slides", model: "Sonnet 5.5" },
      { id: "publisher", name: "Publisher", icon: <Rows3 className="text-[#d6566e]" />, role: "Checks and sends", model: "Haiku 5.5" },
    ],
    blocker: { title: "HubSpot isn't connected", hint: "Needed for the forecast slide", connect: "Connect", skip: "Skip" },
    autoPlay: true,
    onConnect: fn(),
    onSkip: fn(),
    onZoomOut: fn(),
    onZoomIn: fn(),
    onFitView: fn(),
    onResetView: fn(),
    onHistory: fn(),
    onNewChat: fn(),
  },
  argTypes: { shell: { control: false }, agents: { control: false }, orchestrator: { control: false } },
} satisfies Meta<typeof AgentRunScreen>;
export default meta;
type Story = StoryObj<typeof meta>;
void Search;

/** Mirrors the reference recording (`videos/screens/ai-chat-agents-dark.mp4`): plays the run, then needs you. */
export const Overview: Story = {};
/** Frozen while the agents work. */
export const Working: Story = { args: { autoPlay: false, time: 3 } };
/** Frozen once Research is stuck. */
export const NeedsYou: Story = { args: { autoPlay: false, time: 6 } };

/** The rail wired to the app, the composer sending a message, and Portuguese text. */
export const WiredShell: Story = {
  args: {
    shell: {
      ...meta.args.shell,
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar",
      navLabels: { new: "Nova conversa", folders: "Pastas", apps: "Integrações" },
    },
    composer: { onSubmit: fn(), onValueChange: fn(), onModeChange: fn(), placeholder: "Pergunte qualquer coisa ou use / para comandos...", labels: { sendMessage: "Enviar mensagem" } },
    labels: { zoomOut: "Reduzir", zoomIn: "Ampliar", fitView: "Ajustar à vista", resetView: "Repor vista", history: "Histórico", newChat: "Nova conversa", approval: "Aprovação", modeAuto: "Automático", modeFast: "Rápido" },
    autoPlay: false,
    time: 6,
  },
};
