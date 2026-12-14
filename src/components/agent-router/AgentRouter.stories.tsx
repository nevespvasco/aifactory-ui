import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Mail, MessageCircle, Ticket } from "lucide-react";
import { AgentRouter, type RouterAgent, type RouterCell, type RouterLast, type RouterRequest, type RouterTask } from "./AgentRouter";
import { ClaudeGlyph, GeminiGlyph, OpenAIGlyph } from "@/components/agent-lanes/story-icons";

const all: RouterCell[] = [0, 1, 2].flatMap((y) => [0, 1, 2].map((x) => [x, y] as const));
// Pixel-glyph colours as the reference authors them (the accent at 85-90 %).
const BILLING = "#a651f0d9";
const TECH = "#14b3f0d9";
const SALES = "#5fc88ae6";
const LEAD = "rgba(255, 255, 255, 0.9)";

const agents: RouterAgent[] = [
  {
    id: "billing", name: "Billing", model: "Claude Sonnet", modelIcon: <ClaudeGlyph size={10} />, color: BILLING, load: 0.2, queued: 1,
    cells: [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]],
    queue: [{ id: "t1", title: "Invoice address change", from: "Kai · Chat", icon: <MessageCircle />, confidence: 96, tags: [{ label: "Invoice" }] }],
  },
  {
    id: "tech", name: "Tech support", model: "GPT-5", modelIcon: <OpenAIGlyph size={10} />, color: TECH, load: 0.35, queued: 2,
    cells: [[1, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
    queue: [{ id: "t2", title: "API returns 502", from: "Bolt · Ticket", icon: <Ticket />, confidence: 88, tags: [{ label: "Outage", tone: "danger" }, { label: "API" }] }],
  },
  {
    id: "sales", name: "Sales", model: "Gemini 2.5 Flash", modelIcon: <GeminiGlyph size={10} />, color: SALES, load: 0.1, queued: 0,
    cells: [[1, 0], [0, 1], [1, 1], [2, 1], [0, 2], [2, 2]],
  },
];

const lead = { id: "lead", name: "Support lead", cells: all, color: LEAD };

const requests: RouterRequest[] = [
  {
    id: "r1", title: "Refund for order #4821", from: "maria@northwind.io", icon: <Mail />, body: "I was charged twice for the same order – can you refund one?",
    routeTo: "billing", confidence: 94, tags: [{ label: "Refund" }], workingLabel: "Refunding order #4821",
    candidates: [
      { id: "billing", confidence: 94 },
      { id: "tech", confidence: 12 },
      { id: "sales", confidence: 8 },
      { ...lead, confidence: 5 },
    ],
    reason: "Mentions a double charge and an order number – a billing case.",
  },
  {
    id: "r2", title: "Can't log in after reset", from: "Jonas · Chat", icon: <MessageCircle />, body: "The reset link opens, but the new password never works.",
    routeTo: "tech", confidence: 90, tags: [{ label: "Auth" }, { label: "Urgent", tone: "danger" }], workingLabel: "Checking the reset token",
    candidates: [
      { id: "tech", confidence: 90 },
      { ...lead, confidence: 8 },
      { id: "billing", confidence: 6 },
      { id: "sales", confidence: 3 },
    ],
    reason: "Login and password reset – the tech agent has the auth tools.",
  },
  {
    id: "r3", title: "Pricing for 200 seats", from: "ops@initech.com", icon: <Mail />, body: "We are comparing plans for next quarter.",
    routeTo: "sales", confidence: 89, tags: [{ label: "Enterprise" }], workingLabel: "Preparing a quote",
  },
];

const meta = {
  title: "Agents/Agent Router",
  component: AgentRouter,
  tags: ["autodocs"],
  args: {
    title: "Support inbox",
    router: { name: "Router", model: "Claude Haiku", modelIcon: <ClaudeGlyph size={10} />, color: "light-dark(#3883e8, #4d8dffd9)", cells: [[0, 0], [1, 0], [2, 0], [0, 2], [1, 2], [2, 2]] },
    agents,
    requests,
    initialRouted: 2,
    initialLast: { title: "Invoice address change", confidence: 96 },
    autoPlay: true,
    loop: false,
    queueSeconds: 2.1,
    routingSeconds: 2.2,
    onRoute: fn(),
    onRoutedChange: fn(),
    onLastRoutedChange: fn(),
    onTaskSelect: fn(),
    onSendTo: fn(),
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
      <div className="flex w-full max-w-[760px] flex-col gap-3">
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
      closeDetails: "Fechar detalhes",
      candidates: "Candidatos ao encaminhamento",
      candidateConfidence: (name, c) => `${name}: ${c}% de correspondência`,
    },
  },
};

const loginTask: RouterTask = {
  id: "r2",
  title: "Can't log in after reset",
  from: "Jonas · Chat",
  icon: <MessageCircle />,
  body: requests[1]!.body,
  confidence: 90,
  tags: requests[1]!.tags,
  candidates: requests[1]!.candidates,
  reason: requests[1]!.reason,
};

// State after both requests were routed and Billing finished its refund: Billing waits, Tech support is checking the reset token.
const afterRouting: RouterAgent[] = [
  {
    ...agents[0]!, load: 0.2, queued: 2,
    queue: [
      { ...requests[0]!, confidence: 94 },
      ...agents[0]!.queue!,
    ],
  },
  { ...agents[1]!, load: 0.6, queued: 4, working: "Checking the reset token", queue: [loginTask, ...agents[1]!.queue!] },
  agents[2]!,
];

/**
 * The routing details of a routed task, open next to its card (reference screenshot): the request, the agents the
 * router weighed with their confidence, and why it chose one. Click a card to open it, × / Esc / click outside to close.
 */
export const DetailOpen: Story = {
  args: {
    autoPlay: false,
    fitContent: true,
    agents: afterRouting,
    requests: requests.slice(2),
    initialRouted: 4,
    initialLast: { title: "Can't log in after reset", confidence: 90 },
    defaultSelectedTaskId: "r2",
  },
};

/** The app owns which task's details are open, and hears about every change. */
export const DetailControlled: Story = {
  args: { autoPlay: false, fitContent: true, agents: afterRouting, requests: requests.slice(2), initialRouted: 4, initialLast: { title: "Can't log in after reset", confidence: 90 } },
  render: (args) => {
    const [id, setId] = useState<string | null>("r2");
    return (
      <div className="flex w-full max-w-[760px] flex-col gap-3">
        <button type="button" className="self-start text-[0.8125rem] text-fg-soft" onClick={() => setId(id ? null : "r2")}>
          {id ? "Close the details" : "Open the details"}
        </button>
        <AgentRouter {...args} selectedTaskId={id} onSelectedTaskChange={setId} />
      </div>
    );
  },
};

/** Routed work finishes after `workSeconds`: the busy tile and work line clear and the load bar goes back down. */
export const WorkFinishes: Story = { args: { workSeconds: 1.5, loop: true } };

/** `fitContent`: the map is as tall as its task queues instead of the recorded 417 px. */
export const FitContent: Story = { args: { autoPlay: false, fitContent: true, agents: afterRouting, requests: requests.slice(2) } };
