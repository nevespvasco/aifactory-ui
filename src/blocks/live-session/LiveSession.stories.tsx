import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import type { StreamAgent, StreamItem } from "@/components/collaboration-stream";
import type { ContextWindowCategory } from "@/components/context-window";
import { LiveSession } from "./LiveSession";

const Notion = () => (
  <svg viewBox="0 0 16 16" fill="none" aria-hidden>
    <path d="M3 2.5h8.2l2 1.6V13.5H4.6L3 12V2.5Z" fill="#fff" />
    <path d="M5.6 5h1.3l3 4.6V5h1v6.4H9.7L6.7 6.8v4.6h-1.1V5Z" fill="#111" />
  </svg>
);
const Figma = () => (
  <svg viewBox="0 0 12 18" aria-hidden>
    <path d="M3 0h3v6H3a3 3 0 0 1 0-6Z" fill="#F24E1E" />
    <path d="M6 0h3a3 3 0 0 1 0 6H6V0Z" fill="#FF7262" />
    <path d="M3 6h3v6H3a3 3 0 0 1 0-6Z" fill="#A259FF" />
    <circle cx="9" cy="9" r="3" fill="#1ABCFE" />
    <path d="M3 12h3v3a3 3 0 1 1-3-3Z" fill="#0ACF83" />
  </svg>
);
const Burst = () => (
  <svg viewBox="0 0 12 12" stroke="#d97757" strokeWidth="1.3" strokeLinecap="round">
    {[0, 30, 60, 90, 120, 150].map((r) => (
      <path key={r} d="M6 1v10" transform={`rotate(${r} 6 6)`} />
    ))}
  </svg>
);

const agents: StreamAgent[] = [
  { id: "you", name: "You", color: "#f4f4f6", self: true },
  { id: "orchestrator", name: "Orchestrator", color: "#1f5fd1", pattern: [0, 0, 0, 1, 1, 1, 1, 1, 1] },
  { id: "researcher", name: "Researcher", color: "#9446d6", pattern: [1, 1, 1, 0, 1, 0, 1, 0, 1] },
  { id: "writer", name: "Writer", color: "#1a98cc", pattern: [1, 1, 1, 0, 0, 0, 1, 1, 1] },
  { id: "coder", name: "Coder", color: "#d9a03f", pattern: [1, 0, 1, 0, 1, 0, 1, 0, 1] },
];
const brief = "Draft the copy for Free, Pro and Team – short, one line per plan.";
const items: StreamItem[] = [
  { id: "m1", type: "message", from: "you", time: "14:02", target: { agent: "orchestrator", to: true }, body: ["Launch the new pricing page by Friday – per-seat plans, keep a free tier."] },
  { id: "s1", type: "system", actor: "orchestrator", action: "started", subject: "researcher" },
  { id: "s2", type: "system", actor: "orchestrator", action: "started", subject: "writer" },
  {
    id: "m2",
    type: "message",
    from: "researcher",
    time: "14:04",
    target: { agent: "orchestrator", to: true, quote: "Find out what Linear, Notion and Figma charge per seat, and what their free tiers allow." },
    body: ["Linear $10, ", { icon: <Notion />, text: "Notion $12, " }, { icon: <Figma />, text: "Figma $15 per seat." }, " All three keep a free tier."],
    attachments: [
      { kind: "tool", label: "web_search ×6" },
      { kind: "sheet", label: "pricing-table.csv" },
    ],
  },
  { id: "m3", type: "message", from: "writer", time: "14:04", target: { agent: "orchestrator", quote: brief }, body: ["Do any of them cap seats on the free tier? I'd like to say ours doesn't."], doneAt: 680 },
  { id: "m4", type: "message", at: 1570, doneAt: 2170, from: "researcher", time: "14:05", target: { agent: "writer", to: true }, body: ["None cap seats – ", { icon: <Notion />, text: "Notion" }, " limits guests to 10, Linear caps issues at 250."] },
  { id: "m5", type: "message", at: 3050, doneAt: 3730, from: "writer", time: "14:06", target: { agent: "orchestrator", to: true, quote: brief }, body: ["Copy for the three plans is ready in ", { icon: <Notion />, text: "Notion" }, " – Free says “no seat limit”."], attachments: [{ kind: "file", label: "plans-copy.md" }] },
  { id: "s3", type: "system", at: 4480, actor: "orchestrator", action: "started", subject: "coder" },
];

const categories: ContextWindowCategory[] = [
  { id: "system", label: "System prompt", color: "#4eaffe", tokens: 4200 },
  { id: "tools", label: "Tools", color: "#3d6ec8", tokens: 12800 },
  { id: "files", label: "Files", color: "#35508f", tokens: 12800 },
  { id: "conversation", label: "Conversation", color: "#bc8cf2", tokens: 18000 },
  { id: "memory", label: "Memory", color: "#f06bab", tokens: 3900 },
];
// inferred from totals: only one stage (at 2250: files 12.8K, conversation 21.6K) was read directly; the other stages are inferred from the printed token totals.
const stage = (at: number, files: number, conversation: number) => ({ at, tokens: { system: 4200, tools: 12800, files, conversation, memory: 3900 } });

const meta = {
  title: "Blocks/Live Session",
  component: LiveSession,
  tags: ["autodocs"],
  args: {
    stream: { agents, items, filters: ["you", "researcher", "writer"], placeholder: "Message the agents – @ to name one", onSend: fn(), onFilterChange: fn() },
    plan: {
      title: "Team plan",
      agentsLabel: "4 agents",
      elapsedSeconds: 540,
      initialDone: 1,
      completeAt: [3500],
      steps: [
        { id: "s1", title: "Compare per-seat prices", duration: "1m 24s" },
        { id: "s2", title: "Draft the copy for the three plans", duration: "2m 48s", startSeconds: 456 },
        { id: "s3", title: "Build /pricing with the seat picker", duration: "", startSeconds: 249 },
        { id: "s4", title: "Pick the Team price", duration: "" },
        { id: "s5", title: "Review the preview deploy", duration: "" },
      ],
    },
    context: {
      title: "Shared context",
      model: { name: "Opus 5.5", icon: <Burst /> },
      limit: 200_000,
      unit: "tokens",
      onExpandedChange: fn(),
      onRemoveItem: fn(),
      categories,
      stages: [stage(0, 12800, 18000), stage(2250, 12800, 21600), stage(3600, 19200, 25200), stage(5250, 19200, 28800)],
    },
    duration: 6000,
    autoPlay: true,
  },
  argTypes: { stream: { control: false }, plan: { control: "object" }, context: { control: false } },
} satisfies Meta<typeof LiveSession>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/blocks/live-session-dark.mp4`): a six-second loop. */
export const Overview: Story = {};

/** End of the loop: step 3 running, 68.9K tokens used. */
export const Finished: Story = { args: { autoPlay: false, time: 5800 } };

/** The stream filter and the expanded context rows are owned by the app. */
export const Controlled: Story = {
  args: { autoPlay: false, time: 5800 },
  render: (args) => {
    const [filter, setFilter] = useState("researcher");
    const [expanded, setExpanded] = useState<string[]>(["files"]);
    return (
      <LiveSession
        {...args}
        stream={{ ...args.stream, filter, onFilterChange: (f) => { setFilter(f); args.stream.onFilterChange?.(f); } }}
        context={{ ...args.context, expanded, onExpandedChange: (e) => { setExpanded(e); args.context.onExpandedChange?.(e); } }}
      />
    );
  },
};

/** Portuguese texts. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    time: 5800,
    stream: {
      ...meta.args.stream,
      everyoneLabel: "Todos",
      liveLabel: "Em direto",
      writingLabel: "A escrever...",
      placeholder: "Escreve aos agentes – @ para nomear um",
      audienceLabel: "para todos",
      labels: { filterMessages: "Filtrar mensagens", agentMessages: "Mensagens dos agentes", send: "Enviar", to: "para" },
    },
    plan: {
      ...meta.args.plan,
      title: "Plano da equipa",
      agentsLabel: "4 agentes",
      labels: { step: (n, total) => `Passo ${n} de ${total}`, running: (e) => `A correr · ${e}` },
    },
    context: { ...meta.args.context, title: "Contexto partilhado", freeLabel: "livres", labels: { of: "de", remove: (l) => `Remover ${l}` } },
  },
};

/** Opt-in zoom: the two columns drawn at their native size. */
export const FullScale: Story = { args: { autoPlay: false, time: 5800, scale: 1 }, parameters: { layout: "fullscreen" } };
