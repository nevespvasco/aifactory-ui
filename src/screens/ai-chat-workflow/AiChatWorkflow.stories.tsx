import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Clock3, Code2, Grid3x3, Hash, Mail, Sheet } from "lucide-react";
import { railNav, railShell } from "../_shared/chat-screens";
import { AiChatWorkflow, type FlowEdge, type FlowNode } from "./AiChatWorkflow";

const b = (t: string) => <b className="font-semibold text-white">{t}</b>;
const nodes: FlowNode[] = [
  { id: "trigger", x: -264, y: 214, at: 1.5, tag: "Ingest", tone: "blue", icon: <Clock3 />, title: "Every Monday 9:00", subtitle: "Schedule", description: "Starts the run each week", status: "Not run yet" },
  { id: "read", x: 76, y: 214, at: 2.0, icon: <Sheet className="text-success" />, title: "Read content ideas", subtitle: "Google Sheets", description: "Reads the rows marked Idea", status: "Not run yet" },
  { id: "ask", x: 420, y: 380, at: 2.9, tag: "Follow-up", tone: "pink", icon: <Mail />, title: "Ask for a brief", subtitle: "Gmail", description: "Emails the idea's owner", status: "Not run yet" },
  { id: "write", x: 420, y: 214, at: 2.4, tag: "Generate", tone: "purple", icon: <Grid3x3 className="text-[#4a7fe0]" />, title: "Write post", subtitle: "Sonnet 5.5", description: "An Instagram post per idea", status: "Not run yet" },
  { id: "check", x: 725, y: 214, at: 3.1, icon: <Code2 />, title: "Check post", subtitle: "Code", description: "Length, hashtags, no placeholder", status: "Not run yet" },
  { id: "schedule", x: 1066, y: 214, at: 3.3, tag: "Schedule", tone: "green", icon: <Sheet className="text-success" />, title: "Write back + schedule", subtitle: "Google Sheets", description: "Sets the post, date and status", status: "Not run yet" },
  { id: "review", x: 1066, y: 380, at: 3.5, tag: "Review", tone: "blue", icon: <Hash className="text-[#e0457b]" />, title: "Flag for review", subtitle: "Slack", description: "Sends failed posts to #content", status: "Not run yet" },
];
const edges: FlowEdge[] = [
  { id: "e0", at: 2.0, d: "M-26 259 H76", from: [-26, 259], to: [76, 259] },
  { id: "e1", at: 2.4, d: "M314 259 H420", from: [314, 259], to: [420, 259], label: "with brief", lx: 367, ly: 252 },
  { id: "e2", at: 2.9, d: "M334 259 V411 Q334 423 346 423 H420", from: [334, 259], to: [420, 423], label: "no brief", lx: 376, ly: 412 },
  { id: "e3", at: 3.1, d: "M658 259 H725", from: [658, 259], to: [725, 259] },
  { id: "e4", at: 3.3, d: "M963 259 H1066", from: [963, 259], to: [1066, 259], label: "passed", lx: 1015, ly: 252 },
  { id: "e5", at: 3.5, d: "M990 259 V411 Q990 423 1002 423 H1066", from: [990, 259], to: [1066, 423], label: "failed", lx: 1030, ly: 412 },
];

const meta = {
  title: "Screens/AI Chat Workflow",
  component: AiChatWorkflow,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    shell: railShell("N", railNav({ newChat: "New chat", folders: "Folders", integrations: "Integrations", projects: ["Q3 Campaign", "Brand assets", "Hiring", "Research"] })),
    title: "Assistant",
    placeholder: "Ask anything or use / for commands...",
    userMessage: "Every Monday, turn the ideas in my Content calendar sheet into Instagram posts and schedule them across the week",
    answer: (
      <>
        On it – {b("Ingest")} reads the ideas from your sheet every Monday; an idea without a brief goes to {b("Follow-up")}, which asks its owner for one. {b("Generate")} writes a post for each of the others and checks it. Posts that pass go to {b("Schedule")} and back into the sheet with a date; any that fail go to {b("Review")} in Slack.
      </>
    ),
    closing: <>Built – 7 steps. I'll test it with {b("sample rows")} first, so nothing in your sheet changes.</>,
    draftName: "New workflow",
    autoPlay: true,
    workspace: "Personal",
    workflowName: "Weekly content posts",
    publishLabel: "Publish",
    testLabel: "Test workflow",
    nodes,
    edges,
    logs: { title: "Logs", empty: "No runs yet. Test workflow runs it with sample rows." },
    output: { title: "Output", empty: "Run the workflow to see what each step gets and gives.", tabs: ["Input", "Output"] },
    onPublish: fn(),
    onTest: fn(),
    onZoomOut: fn(),
    onZoomIn: fn(),
    onFitView: fn(),
    onSelectTool: fn(),
    onHistory: fn(),
    onNewChat: fn(),
    onOutputTabChange: fn(),
  },
  argTypes: { shell: { control: false }, nodes: { control: false }, edges: { control: false }, answer: { control: false } },
} satisfies Meta<typeof AiChatWorkflow>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/screens/ai-chat-workflow-dark.mp4`).  Plays: skeleton, nodes appear, canvas pans. */
export const Overview: Story = {};
/** Final state, no timeline. */
export const Built: Story = { args: { autoPlay: false, time: 8 } };

/** The rail wired to the app, the composer sending a message, and Portuguese text. */
export const WiredShell: Story = {
  args: {
    autoPlay: false,
    time: 8,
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
    labels: { zoomOut: "Reduzir", zoomIn: "Ampliar", fitView: "Ajustar à vista", select: "Selecionar", history: "Histórico", newChat: "Nova conversa", approval: "Aprovação", modeAuto: "Automático", modeFast: "Rápido" },
    output: { title: "Resultado", empty: "Execute o fluxo para ver o que cada passo recebe e devolve.", tabs: ["Entrada", "Saída"] },
  },
};
/** The Input / Output tab owned by the app. */
export const Controlled: Story = {
  args: { autoPlay: false, time: 8 },
  render: function ControlledRender(args) {
    const [tab, setTab] = useState("Input");
    return <AiChatWorkflow {...args} outputTab={tab} onOutputTabChange={setTab} />;
  },
};
