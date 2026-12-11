import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import {
  AlertTriangle, BadgeCheck, Bell, BookOpen, BrainCircuit, Calculator, CalendarClock, CircleDot, CloudUpload, Database, FileText, GitBranch, GitMerge,
  Globe, Hourglass, LayoutTemplate, Mail, PlayCircle, Plug, Repeat, Settings, Sparkles, Table2, UserPlus, Webhook, Workflow, Braces,
} from "lucide-react";
import { WorkflowBuilderScreen, type FlowTool } from "./WorkflowBuilderScreen";

const lib = (id: string, label: string, icon: React.ReactNode) => ({ id, label, icon });

const meta = {
  title: "Screens/Workflow Builder",
  component: WorkflowBuilderScreen,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    workspace: "Northwind",
    active: "Workflows",
    nav: [
      { items: [{ label: "Workflows", icon: Workflow }, { label: "Runs", icon: PlayCircle, count: 3 }, { label: "Templates", icon: LayoutTemplate }, { label: "Integrations", icon: Plug }, { label: "Variables", icon: Braces }, { label: "Data tables", icon: Table2 }] },
      { label: "Workspace", items: [{ label: "Knowledge", icon: BookOpen }, { label: "Settings", icon: Settings }] },
    ],
    crumbs: { workspace: "Northwind", team: "Team", flow: "Customer onboarding", branch: "Main", env: "Production" },
    publish: "Publish",
    library: {
      title: "Nodes",
      sections: [
        { id: "triggers", label: "Triggers", items: [lib("t1", "New signup", <UserPlus />), lib("t2", "Document upload", <CloudUpload />), lib("t3", "Schedule", <CalendarClock />), lib("t4", "Webhook", <Webhook />)] },
        { id: "tools", label: "Tools", items: [lib("a1", "AI Agent", <BrainCircuit />), lib("a2", "HTTP request", <Globe />), lib("a3", "Calculation", <Calculator />), lib("a4", "File parser", <FileText />), lib("a5", "Validation", <BadgeCheck />)] },
        { id: "logic", label: "Logic", items: [lib("l1", "Branch", <GitBranch />), lib("l2", "Merge", <GitMerge />), lib("l3", "Wait", <Hourglass />), lib("l4", "Loop", <Repeat />)] },
        { id: "actions", label: "Actions", items: [lib("c1", "Database", <Database />), lib("c2", "Notification", <Bell />), lib("c3", "Send email", <Mail />), lib("c4", "Webhook call", <Webhook />), lib("c5", "End", <CircleDot />)] },
      ],
    },
    nodes: [
      { id: "signup", kind: "trigger", kindLabel: "Trigger", x: 512, y: 107, title: "New signup", icon: <UserPlus />, badge: { text: "Ready" }, description: "When a user signs up", code: "auth.user_created · Sign-up form" },
      { id: "classify", kind: "agent", kindLabel: "Agent", x: 512, y: 257, title: "Classify customer", icon: <BrainCircuit />, badge: { text: "2 tools" }, description: "Classifies plan and size", chips: [{ label: "Auto", icon: <Sparkles />, accent: true }, { label: "CRM lookup" }, { label: "Web search" }] },
      { id: "enrich", kind: "tool", kindLabel: "Tool", x: 512, y: 405, title: "Enrich company", icon: <Globe />, badge: { text: "GET" }, description: "Looks the company up by its dom…", code: "GET api.clearbit.com/v2/companies/fi…" },
      { id: "branch", kind: "logic", kindLabel: "Logic", x: 512, y: 554, title: "Branch", icon: <GitBranch />, badge: { text: "2 paths" }, description: "plan = Pro", code: "Yes → Notify team · No → Create reco…" },
      { id: "notify", kind: "action", kindLabel: "Action", x: 352, y: 704, title: "Notify team", icon: <Bell />, badge: { text: "Ready" }, description: "#sales on Slack", code: "New Pro signup: {{user.name}} from {…", addAfter: true },
      { id: "record", kind: "action", kindLabel: "Action", x: 670, y: 704, title: "Create record", icon: <Database />, badge: { text: "Ready" }, description: "Adds the customer", code: "customers · insert", addAfter: true },
      { id: "upload", kind: "trigger", kindLabel: "Trigger", x: 839, y: 107, title: "Document upload", icon: <AlertTriangle />, badge: { text: "Not configured", tone: "danger" }, description: "Choose where events come from", descriptionDanger: true, chips: [{ label: ".pdf", icon: <FileText /> }, { label: ".docx", icon: <FileText /> }], addAfter: true },
    ],
    edges: [
      { from: "signup", to: "classify" },
      { from: "classify", to: "enrich" },
      { from: "enrich", to: "branch" },
      { from: "branch", to: "notify", fromDx: -56, label: "YES" },
      { from: "branch", to: "record", fromDx: 56, label: "NO" },
    ],
    zoom: 94,
    onZoomChange: fn(),
    onToolChange: fn(),
    onAddAfter: fn(),
    onCloseLibrary: fn(),
    onFit: fn(),
    onRun: fn(),
  },
  argTypes: { nav: { control: false }, library: { control: false }, nodes: { control: false }, edges: { control: false }, onAddNode: { action: "add node" }, onPublish: { action: "publish" } },
} satisfies Meta<typeof WorkflowBuilderScreen>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/workflow-builder-dark.mp4`). */
export const Overview: Story = {};

/** The sidebar wired to the app: navigation, search, user and translated item labels. */
export const WiredShell: Story = {
  args: {
    onSelectNode: fn(),
    shell: {
      onNavigate: fn(),
      onSearch: fn(),
      onToggleSidebar: fn(),
      user: { name: "Ana Costa", initials: "AC", onClick: fn() },
      searchPlaceholder: "Pesquisar...",
      navLabels: { Workflows: "Fluxos", Runs: "Execuções", Templates: "Modelos", Integrations: "Integrações", Variables: "Variáveis", "Data tables": "Tabelas de dados", Knowledge: "Conhecimento", Settings: "Definições" },
      sectionLabels: { g1: "Espaço de trabalho" },
    },
    labels: {
      closePanel: "Fechar painel", canvas: "Tela", addNode: "Adicionar nó", pointer: "Ponteiro", comment: "Comentar", fitToScreen: "Ajustar ao ecrã",
      zoomOut: "Reduzir", zoomIn: "Ampliar", run: "Executar", addStepAfter: (title) => `Adicionar passo após ${title}`,
    },
  },
};

/** The app owns the zoom and the canvas tool. */
export const Controlled: Story = {
  render: (args) => {
    const [zoom, setZoom] = useState(120);
    const [tool, setTool] = useState<FlowTool>("comment");
    return <WorkflowBuilderScreen {...args} zoomLevel={zoom} onZoomChange={setZoom} tool={tool} onToolChange={setTool} />;
  },
};
