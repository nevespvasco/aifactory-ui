import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Brain, Camera, Globe, Megaphone, Music2, Palette, Search, Shirt, Users, Workflow } from "lucide-react";
import { ListChecks } from "lucide-react";
import { assistantProgress, assistantPromo, assistantSidebar } from "../assistant-home/AssistantHome.stories";
import { AgentChat } from "./AgentChat";

export const chatSidebar = {
  ...assistantSidebar,
  chats: ["Generate on-brand creative", "Onboarding email draft", "August content calendar"],
};
const g = "size-3.5";

const meta = {
  title: "Screens/Agent Chat",
  component: AgentChat,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Acme",
    userName: "Alex Morgan",
    sidebar: chatSidebar,
    promo: assistantPromo,
    progress: assistantProgress,
    activeId: "Generate on-brand creative",
    breadcrumb: ["Home", "Generate on-brand creative"],
    userMessage: "Desire-driven",
    paragraphs: [
      "I'll pull your bestseller first, then line up the creative generation.",
      "Your bestseller is the Linen Overshirt (the only product synced so far – Shopify is still importing, so treat that ranking as provisional).",
      "Before I brief and generate the ads, I need one thing I can't infer, because it drives the whole copy structure: how should we sell this shirt?",
    ],
    workedFor: "Worked for 3m 38s",
    agentsLabel: "Agents working",
    agents: [
      { id: "manager", label: "Campaign manager", icon: <Megaphone className={g} /> },
      { id: "brand", label: "Brand research", icon: <Search className={g} /> },
      { id: "pipeline", label: "Creative pipeline", icon: <Workflow className={g} /> },
      { id: "audience", label: "Audience research", icon: <Users className={g} /> },
      { id: "direction", label: "Creative direction", icon: <Palette className={g} /> },
    ],
    activeAgent: "manager",
    orchestrator: { name: "Orchestrator", role: "Routes each request" },
    composer: {
      placeholder: "Ask anything or @ to add context",
      approvalLabel: "Request approval",
      modes: [{ value: "auto", label: "Auto" }, { value: "fast", label: "Fast" }],
      defaultMode: "auto",
      onAttach: fn(),
      onVoice: fn(),
    },
    tab: { id: "summer", label: "Summer launch", icon: <ListChecks />, closable: true },
    views: ["Brief", "Assets", "Activity"],
    product: { icon: <Shirt />, name: "Linen Overshirt", meta: "$89 · 412 sold this month", badge: "Bestseller" },
    anglesLabel: "Selling angle",
    angles: [
      { id: "desire", title: "Desire-driven", hint: "The first warm evening", strength: 3 },
      { id: "problem", title: "Problem–solution", hint: "Heat, itchy fabrics", strength: 2 },
      { id: "social", title: "Social proof", hint: "412 sold, top reviews", strength: 1 },
    ],
    audienceLabel: "Audience",
    audience: ["Women 25–34", "Urban", "Warm climates", "Linen & natural fabrics"],
    channelsLabel: "Channels",
    channels: [
      { id: "ig", title: "Instagram", hint: "Feed and Stories", icon: <Camera />, on: true },
      { id: "tt", title: "TikTok", hint: "Story format only", icon: <Music2 />, on: true },
      { id: "fb", title: "Facebook", hint: "Feed and Banner", icon: <Globe />, on: false },
    ],
    paletteLabel: "Palette",
    palette: [
      { id: "sand", label: "Sand", color: "#e4dbc0" },
      { id: "olive", label: "Olive", color: "#e8b100" },
      { id: "white", label: "Off-white", color: "#f5f2ea" },
      { id: "ink", label: "Ink", color: "#1a2230" },
    ],
    formatsLabel: "Formats",
    footer: { chips: ["6 ads", "~2 min"], cta: "Generate ads" },
    onGenerate: fn(),
  },
  argTypes: { sidebar: { control: false }, agents: { control: false }, channels: { control: false } },
} satisfies Meta<typeof AgentChat>;
export default meta;
type Story = StoryObj<typeof meta>;
void Brain;

/** Mirrors the reference recording (`videos/screens/agent-chat-dark.mp4`). Static in the recording. */
export const Overview: Story = {};

/** The sidebar and the panel wired to the app: navigation, search, user, translated labels, breadcrumbs and panel tab callbacks. */
export const WiredShell: Story = {
  args: {
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      sectionLabels: { pinned: "Fixadas", projects: "Projetos", chats: "Conversas" },
      navLabels: { new: "Nova conversa", folders: "Pastas", integrations: "Integrações" },
    },
    breadcrumb: [{ id: "home", label: "Início" }, { id: "creative", label: "Gerar criativos de marca" }],
    onBreadcrumbSelect: fn(),
    onAngleChange: fn(),
    onAngleSelect: fn(),
    onViewChange: fn(),
    onChannelToggle: fn(),
    onTabSelect: fn(),
    onTabClose: fn(),
    onAddTab: fn(),
    onTogglePanel: fn(),
    labels: { breadcrumb: "Caminho", newTab: "Novo separador", closeTab: "Fechar separador", togglePanel: "Mostrar ou ocultar painel" },
  },
};

/** The selected angle, the shown view and the channel switches owned by the app. */
export const Controlled: Story = {
  render: (args) => {
    const [angle, setAngle] = useState("problem");
    const [view, setView] = useState("Assets");
    const [channelsOn, setChannelsOn] = useState<Record<string, boolean>>({ ig: false, tt: true, fb: true });
    return (
      <AgentChat
        {...args}
        angle={angle}
        onAngleChange={setAngle}
        view={view}
        onViewChange={setView}
        channelsOn={channelsOn}
        onChannelsOnChange={setChannelsOn}
      />
    );
  },
};
