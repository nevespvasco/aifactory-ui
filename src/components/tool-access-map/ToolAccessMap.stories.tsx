import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { ToolAccessMap, type ToolAccessTool, type ToolCallEvent } from "./ToolAccessMap";
import {
  ClaudeGlyph,
  DatabaseGlyph,
  FigmaGlyph,
  GeminiGlyph,
  GitHubGlyph,
  HubSpotGlyph,
  NotionGlyph,
  OpenAIGlyph,
  SearchGlyph,
  SlackGlyph,
  StripeGlyph,
  TerminalGlyph,
} from "./story-icons";

const agents = [
  { id: "researcher", name: "Researcher", icon: <ClaudeGlyph /> },
  { id: "coder", name: "Coder", icon: <OpenAIGlyph /> },
  { id: "writer", name: "Writer", icon: <ClaudeGlyph /> },
  { id: "analyst", name: "Analyst", icon: <GeminiGlyph /> },
];

const tools: ToolAccessTool[] = [
  { id: "github", name: "GitHub", icon: <GitHubGlyph />, granted: true, calls: 2, detail: "Last call 520ms" },
  { id: "terminal", name: "Terminal", icon: <TerminalGlyph />, granted: true, calls: 1, status: "failed" },
  { id: "stripe", name: "Stripe", icon: <StripeGlyph />, granted: true, calls: 1, detail: "Last call 730ms" },
  { id: "figma", name: "Figma", icon: <FigmaGlyph />, granted: true, calls: 1, detail: "Last call 1.2s" },
  { id: "database", name: "Database", icon: <DatabaseGlyph />, granted: true, calls: 1, detail: "Last call 280ms" },
  { id: "web", name: "Web search", icon: <SearchGlyph />, granted: true },
  { id: "notion", name: "Notion", icon: <NotionGlyph />, granted: false },
  { id: "slack", name: "Slack", icon: <SlackGlyph />, granted: false },
  { id: "hubspot", name: "HubSpot", icon: <HubSpotGlyph />, granted: false },
];

const retry: ToolCallEvent[] = [{ toolId: "terminal", at: 1500, duration: 3700, detail: "Last call 10s" }];

const coder = {
  name: "Coder",
  model: "GPT-6 Sol",
  icon: <OpenAIGlyph size={14} />,
  task: "Build the pricing page and wire up checkout",
  status: "Running",
  busy: true,
};

const meta = {
  title: "Agents/Tool Access Map",
  component: ToolAccessMap,
  tags: ["autodocs"],
  args: {
    title: "Tool access",
    agents,
    activeAgentId: "coder",
    agent: coder,
    tools,
    playback: retry,
    autoPlay: true,
    onAgentChange: fn(),
    onToolSelect: fn(),
  },
  argTypes: {
    agents: { control: false },
    agent: { control: false },
    tools: { control: false },
    playback: { control: false },
  },
} satisfies Meta<typeof ToolAccessMap>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording: the failed Terminal call is retried and completes. */
export const Overview: Story = {
  render: (args) => {
    const [active, setActive] = useState(args.activeAgentId);
    return (
      <ToolAccessMap
        {...args}
        activeAgentId={active}
        onAgentChange={(id) => {
          setActive(id);
          args.onAgentChange?.(id);
        }}
      />
    );
  },
};

/** A call in flight: header counter, running badge and edge pulse. */
export const CallRunning: Story = {
  args: {
    playback: undefined,
    tools: tools.map((t) => (t.id === "terminal" ? { ...t, calls: 2, status: "running" as const } : t)),
  },
};

/** Static snapshot with the failed call. */
export const Failed: Story = { args: { playback: undefined } };

/** Agent idle, nothing blocked. */
export const AllGranted: Story = {
  args: {
    playback: undefined,
    agent: { ...coder, status: undefined, busy: false },
    tools: tools.map((t) => ({ ...t, granted: true, status: t.status === "failed" ? "idle" : t.status, detail: t.detail ?? (t.calls ? "Last call 940ms" : undefined) })),
  },
};

/** The map keeps the picked agent itself, starting from `defaultActiveAgentId`. */
export const Uncontrolled: Story = {
  args: { activeAgentId: undefined, defaultActiveAgentId: "researcher", playback: undefined },
};

/** Every UI text replaced through `labels` and the text props. */
export const Translated: Story = {
  args: {
    title: "Acesso a ferramentas",
    playback: undefined,
    tools: tools.map((t) => (t.id === "terminal" ? { ...t, status: "running" as const } : { ...t, detail: t.detail?.replace("Last call", "Última chamada") })),
    agent: { ...coder, status: "A correr", task: "Construir a página de preços e ligar o checkout" },
    labels: {
      agent: "Agente",
      running: (n) => <>{n} a correr</>,
      tools: (granted, total) => (
        <>
          {granted}/{total} ferramentas
        </>
      ),
      calls: (n) => <>· {n} chamadas</>,
      toolCalls: (n) => <>{n}×</>,
      notUsed: "Ainda não usada",
      noAccess: "Sem acesso",
      noAccessDescription: "sem acesso",
      statusRunning: "A correr",
      statusFailed: "Falhou",
    },
  },
};
