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

const tools: ToolAccessTool[] = [
  {
    id: "github", name: "GitHub", icon: <GitHubGlyph />, granted: true, calls: 2, detail: "Last call 520ms", subtitle: "acme/web",
    history: [
      { id: "g1", summary: 'path: "app/pricing/page.tsx", lines: 184', duration: "520ms", at: "2:20", input: { path: "app/pricing/page.tsx", lines: 184 }, output: { sha: "4b1e09a" } },
      { id: "g2", summary: 'branch: "pricing-page", from: "main"', duration: "450ms", at: "2:05", input: { branch: "pricing-page", from: "main" }, output: { ref: "refs/heads/pricing-page" } },
    ],
  },
  { id: "terminal", name: "Terminal", icon: <TerminalGlyph />, granted: true, calls: 1, status: "failed", subtitle: "zsh" },
  {
    id: "stripe", name: "Stripe", icon: <StripeGlyph />, granted: true, calls: 1, detail: "Last call 730ms", subtitle: "Test mode",
    history: [
      {
        id: "s1", summary: 'product: "prod_pro", active: true', duration: "730ms", at: "1:37", input: { product: "prod_pro", active: true },
        output: [{ id: "price_monthly", unit_amount: 1900 }, { id: "price_yearly", unit_amount: 19000 }],
      },
    ],
  },
  {
    id: "figma", name: "Figma", icon: <FigmaGlyph />, granted: true, calls: 1, detail: "Last call 1.2s", subtitle: "Pricing file",
    history: [{ id: "f1", summary: 'frame: "Pricing / Desktop"', duration: "1.2s", at: "1:10", input: { frame: "Pricing / Desktop" }, output: { node: "412:96", layers: 38 } }],
  },
  {
    id: "database", name: "Database", icon: <DatabaseGlyph />, granted: true, calls: 1, detail: "Last call 280ms", subtitle: "Postgres replica",
    history: [
      { id: "d1", summary: 'sql: "select count(*) from coupons where active"', duration: "280ms", at: "2:44", input: { sql: "select count(*) from coupons where active" }, output: [{ count: 3 }] },
    ],
  },
  { id: "web", name: "Web search", icon: <SearchGlyph />, granted: true, subtitle: "Search API" },
  { id: "notion", name: "Notion", icon: <NotionGlyph />, granted: false },
  { id: "slack", name: "Slack", icon: <SlackGlyph />, granted: false },
  { id: "hubspot", name: "HubSpot", icon: <HubSpotGlyph />, granted: false },
];

/** The same nine tools for another agent: `patch` says what differs, the first five sit on the left. */
const toolsFor = (patch: Record<string, Partial<ToolAccessTool>>): ToolAccessTool[] =>
  tools.map((t, i) => ({ ...t, granted: false, calls: undefined, status: undefined, detail: undefined, side: i < 5 ? "left" : "right", ...patch[t.id] }));

const agents = [
  {
    id: "researcher",
    name: "Researcher",
    icon: <ClaudeGlyph />,
    focus: { name: "Researcher", model: "Sonnet 5.5", icon: <ClaudeGlyph />, task: "Compare the pricing of five competitors", status: "Running", busy: true },
    tools: toolsFor({
      database: { granted: true, calls: 1, status: "failed" },
      web: { granted: true, calls: 3, status: "running" },
      notion: { granted: true, calls: 1, detail: "Last call 610ms" },
      slack: { granted: true },
      hubspot: { granted: true, calls: 1, detail: "Last call 1.4s" },
    }),
  },
  { id: "coder", name: "Coder", icon: <OpenAIGlyph /> },
  {
    id: "writer",
    name: "Writer",
    icon: <ClaudeGlyph />,
    focus: { name: "Writer", model: "Sonnet 5.5", icon: <ClaudeGlyph />, task: "Write the copy for the three plans", status: "Needs you", statusTone: "warning" as const },
    tools: toolsFor({
      figma: { granted: true },
      web: { granted: true },
      notion: { granted: true, calls: 1, detail: "Last call 540ms" },
      slack: { granted: true, calls: 1, detail: "Last call 390ms" },
    }),
  },
  {
    id: "analyst",
    name: "Analyst",
    icon: <GeminiGlyph />,
    focus: { name: "Analyst", model: "Gemini 3.8 Pro", icon: <GeminiGlyph />, task: "Sum up 120 G2 reviews that mention price", status: "Running", busy: true },
    tools: toolsFor({
      database: { granted: true },
      notion: { granted: true },
      hubspot: { granted: true, calls: 1, detail: "Last call 2.1s" },
    }),
  },
];

const retry: ToolCallEvent[] = [{ toolId: "terminal", at: 1800, duration: 3700, detail: "Last call 10s" }];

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
    entrance: true,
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
