import { useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { fn } from "storybook/test";
import { Building2, KeyRound, Link2 } from "lucide-react";
import { OpenAIIcon } from "@/components/autonomy-dial/brandIcons";
import { railNav, railShell } from "../_shared/chat-screens";
import { AiChatConnection } from "./AiChatConnection";

const nav = railNav({ newChat: "New chat", folders: "Folders", integrations: "Integrations", projects: ["Q3 Campaign", "Brand assets", "Hiring", "Research"] });
const brandIcon = (
  <span className="inline-flex size-[18.8px] items-center justify-center rounded-[5.1px] bg-[#2a2a2e] text-[11.13px] font-medium text-fg [box-shadow:0_0_0_0.5px_rgb(0_0_0/0.08),0_1px_1px_rgb(0_0_0/0.12)] light:bg-white">N</span>
);

const meta = {
  title: "Screens/AI Chat Connection",
  component: AiChatConnection,
  tags: ["autodocs"],
  parameters: { stage: "screen" },
  args: {
    shell: railShell("N", nav, { brandIcon }),
    title: "Assistant",
    placeholder: "Ask anything or use / for commands...",
    userMessage: "Write post fails with a 401 since Monday – can you fix the OpenAI connection?",
    answer: "I'll test the connection step by step – nothing changes until you say so.",
    connection: { name: "OpenAI", icon: <OpenAIIcon />, description: "API key · used by 3 workflows" },
    status: { state: "testing", label: "Testing…" },
    settingsTitle: "Settings",
    settings: [
      { id: "key", label: "API key", icon: <KeyRound />, value: "sk-proj-••••••••••••3fQa" },
      { id: "org", label: "Organization", icon: <Building2 />, value: "org-8FqLx2mT" },
      { id: "url", label: "Base URL", icon: <Link2 />, value: "https://api.openai.com/v1" },
    ],
    checksTitle: "Checks",
    checksStatus: "Testing…",
    checks: [
      { id: "server", title: "Reached the server", detail: "200 OK from api.openai.com", status: "passed", duration: "142ms" },
      { id: "key", title: "API key is active", detail: "Project key, created Oct 2", status: "passed", duration: "96ms" },
      { id: "org", title: "Key and organization match", detail: "Checking…", status: "running" },
      { id: "model", title: "The model answers", detail: "Not run yet", status: "pending" },
      { id: "usage", title: "Usage left", detail: "Not run yet", status: "pending" },
    ],
    testLabel: "Test connection",
    onTest: fn(),
    onHistory: fn(),
    onNewChat: fn(),
    onChatWidthChange: fn(),
  },
  argTypes: { shell: { control: false }, connection: { control: false }, settings: { control: false }, checks: { control: false }, answer: { control: false } },
} satisfies Meta<typeof AiChatConnection>;
export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: the test is running, two checks passed, the third is being checked. */
export const Overview: Story = {};

/** Every check passed; the test button is enabled again. */
export const AllPassed: Story = {
  args: {
    status: { state: "passed", label: "Connected" },
    checksStatus: "All passed",
    checks: [
      { id: "server", title: "Reached the server", detail: "200 OK from api.openai.com", status: "passed", duration: "142ms" },
      { id: "key", title: "API key is active", detail: "Project key, created Oct 2", status: "passed", duration: "96ms" },
      { id: "org", title: "Key and organization match", detail: "org-8FqLx2mT", status: "passed", duration: "88ms" },
      { id: "model", title: "The model answers", detail: "gpt-6 replied in 1.2s", status: "passed", duration: "1.2s" },
      { id: "usage", title: "Usage left", detail: "$412 of $500 this month", status: "passed", duration: "74ms" },
    ],
  },
};

/** A failed check; rows become buttons through `onCheckSelect`. */
export const Failed: Story = {
  args: {
    status: { state: "failed", label: "Failed" },
    checksStatus: "1 failed",
    checks: [
      { id: "server", title: "Reached the server", detail: "200 OK from api.openai.com", status: "passed", duration: "142ms" },
      { id: "key", title: "API key is active", detail: "401 – the key was revoked on Dec 9", status: "failed", duration: "96ms" },
      { id: "org", title: "Key and organization match", detail: "Not run yet", status: "pending" },
      { id: "model", title: "The model answers", detail: "Not run yet", status: "pending" },
      { id: "usage", title: "Usage left", detail: "Not run yet", status: "pending" },
    ],
    onCheckSelect: fn(),
  },
};

/** The conversation width owned by the app. */
export const Controlled: Story = {
  render: function ControlledRender(args) {
    const [width, setWidth] = useState(403);
    return <AiChatConnection {...args} chatWidth={width} onChatWidthChange={setWidth} />;
  },
};

/** Wired rail and composer, Portuguese text. */
export const Wired: Story = {
  args: {
    shell: { ...meta.args.shell, onNavigate: fn(), onSearch: fn(), searchPlaceholder: "Pesquisar", navLabels: { new: "Nova conversa", folders: "Pastas", apps: "Integrações" } },
    composer: { onSubmit: fn(), onValueChange: fn(), placeholder: "Pergunte qualquer coisa...", labels: { sendMessage: "Enviar mensagem" } },
    labels: {
      history: "Histórico",
      newChat: "Nova conversa",
      approval: "Pedir aprovação",
      modeAuto: "Automático",
      modeFast: "Rápido",
      resizeChat: "Redimensionar a conversa",
      connection: (n) => `Ligação ${n}`,
      statusWords: { passed: "passou", running: "a correr", pending: "não executado", failed: "falhou" },
    },
    settingsTitle: "Definições",
    checksTitle: "Verificações",
    checksStatus: "A testar…",
    status: { state: "testing", label: "A testar…" },
    testLabel: "Testar ligação",
  },
};
