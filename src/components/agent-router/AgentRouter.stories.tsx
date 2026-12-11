import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Mail, MessageCircle, Ticket } from "lucide-react";
import { AgentRouter, type RouterAgent, type RouterLast, type RouterRequest } from "./AgentRouter";
import { ClaudeGlyph, GeminiGlyph, OpenAIGlyph } from "@/components/agent-lanes/story-icons";

const Dots = ({ color, cells }: { color: string; cells: [number, number][] }) => (
  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden>
    {cells.map(([x, y], i) => (
      <rect key={i} x={x * 4.500} y={y * 4.500} width="3" height="3" rx="0.600" fill={color} />
    ))}
  </svg>
);
const all: [number, number][] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y] as [number, number]));
const ic = "size-[12px]";

const agents: RouterAgent[] = [
  {
    id: "billing", name: "Billing", model: "Claude Sonnet", modelIcon: <ClaudeGlyph size={10} />, color: "#a45be8", load: 0.2, queued: 1,
    icon: <Dots color="#a45be8" cells={[[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]} />,
    queue: [{ id: "t1", title: "Invoice address change", from: "Kai · Chat", icon: <MessageCircle />, confidence: 96, tags: [{ label: "Invoice" }] }],
  },
  {
    id: "tech", name: "Tech support", model: "GPT-5", modelIcon: <OpenAIGlyph size={11} />, color: "#2f9fe0", load: 0.35, queued: 2,
    icon: <Dots color="#2f9fe0" cells={[[1, 0], [0, 1], [2, 1], [0, 2], [2, 2]]} />,
    queue: [{ id: "t2", title: "API returns 502", from: "Bolt · Ticket", icon: <Ticket />, confidence: 88, tags: [{ label: "Outage", tone: "danger" }, { label: "API" }] }],
  },
  {
    id: "sales", name: "Sales", model: "Gemini 2.5 Flash", modelIcon: <GeminiGlyph size={10} />, color: "#4fbf86", load: 0.1, queued: 0,
    icon: <Dots color="#5cc47c" cells={[[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [1, 2], [2, 2]]} />,
  },
];

const requests: RouterRequest[] = [
  {
    id: "r1", title: "Refund for order #4821", from: "maria@northwind.io", icon: <Mail className={ic} />, body: "I was charged twice for the same order last week.",
    routeTo: "billing", confidence: 94, tags: [{ label: "Refund" }], workingLabel: "Refunding order #4821",
  },
  {
    id: "r2", title: "Can't log in after reset", from: "Jonas · Chat", icon: <MessageCircle className={ic} />, body: "The reset link opens, but the new password is rejected.",
    routeTo: "tech", confidence: 91, tags: [{ label: "Login" }], workingLabel: "Checking the auth logs",
  },
  {
    id: "r3", title: "Pricing for 200 seats", from: "ops@initech.com", icon: <Mail className={ic} />, body: "We are comparing plans for next quarter.",
    routeTo: "sales", confidence: 89, tags: [{ label: "Enterprise" }], workingLabel: "Preparing a quote",
  },
];

const meta = {
  title: "Agents/Agent Router",
  component: AgentRouter,
  tags: ["autodocs"],
  args: {
    title: "Support inbox",
    router: { name: "Router", model: "Claude Haiku", modelIcon: <ClaudeGlyph size={10} />, icon: <Dots color="#4f86f0" cells={all} /> },
    agents,
    requests,
    initialRouted: 2,
    initialLast: { title: "Invoice address change", confidence: 96 },
    autoPlay: true,
    loop: false,
    queueSeconds: 1.2,
    routingSeconds: 2.2,
    onRoute: fn(),
    onRoutedChange: fn(),
    onLastRoutedChange: fn(),
    onTaskSelect: fn(),
  },
} satisfies Meta<typeof AgentRouter>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Mirrors the reference recording (`videos/components/agent-router-dark.mp4`). The recording shows the
 * first request being routed and the second arriving; the third request is a stand-in.
 */
export const Overview: Story = {};

/** Nothing moves: first request waiting in the queue. */
export const Idle: Story = { args: { autoPlay: false } };

/** Keeps cycling through the inbox. */
export const Looping: Story = { args: { loop: true } };

/** The app owns the counter and the last routed request; the inbox does not play by itself. */
export const Controlled: Story = {
  render: (args) => {
    const [routed, setRouted] = useState(7);
    const [last, setLast] = useState<RouterLast | null>({ title: "Invoice address change", confidence: 96 });
    return (
      <div className="flex flex-col gap-3">
        <button
          type="button"
          className="self-start text-[0.8125rem] text-fg-soft"
          onClick={() => {
            setRouted(routed + 1);
            setLast({ title: "Refund for order #4821", confidence: 94 });
          }}
        >
          Mark one more as routed
        </button>
        <AgentRouter {...args} routed={routed} onRoutedChange={setRouted} lastRouted={last} onLastRoutedChange={setLast} />
      </div>
    );
  },
};

/** Every UI text replaced through `labels`. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    title: "Caixa de entrada de suporte",
    humanLabel: "Humano",
    labels: {
      inboxEmpty: "Caixa vazia",
      chips: { new: "Novo", routing: "A encaminhar", idle: "Inativo" },
      routingNow: "1 a encaminhar",
      routed: (n) => <>{n} encaminhados</>,
      matching: "A procurar um agente…",
      inQueue: "Na fila",
      reading: (title) => `A ler “${title}”`,
      waitingForRequests: "À espera de pedidos",
      sure: (c) => `${c}% de certeza`,
      noConfidence: "–",
      nothingYet: "Ainda nada",
      agentStatus: { working: "A trabalhar", idle: "Inativo" },
      waitingForWork: "À espera de trabalho",
      inQueueCount: (n) => <>{n} na fila</>,
      taskQueueOf: (name) => `Fila de tarefas de ${name}`,
      taskQueue: "Fila de tarefas",
      noTasks: "Ainda sem tarefas",
    },
  },
};
