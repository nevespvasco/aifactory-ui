import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { Sparkle } from "lucide-react";
import { DelegateBoard } from "./DelegateBoard";

/* Simplified stand-ins for the third-party marks seen in the recording. */
const Burst = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <g stroke="#d97757" strokeWidth="1.500" strokeLinecap="round">
      {[0, 30, 60, 90, 120, 150].map((a) => (
        <path key={a} d="M8 2v12" transform={`rotate(${a} 8 8)`} />
      ))}
    </g>
  </svg>
);
const Knot = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.200" aria-hidden>
    {[0, 60, 120].map((a) => (
      <ellipse key={a} cx="8" cy="8" rx="6" ry="2.800" transform={`rotate(${a} 8 8)`} />
    ))}
  </svg>
);
const Star4 = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <path d="M8 1.500c.6 3.500 3 5.900 6.500 6.500-3.500.6-5.900 3-6.500 6.500-.6-3.500-3-5.900-6.500-6.500 3.500-.6 5.900-3 6.500-6.500Z" fill="#3b82f6" />
  </svg>
);
const Octo = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <circle cx="8" cy="8" r="7" fill="#fff" />
    <path d="M6 14v-2.500c-.8-.8-1.200-2-.4-3.200-.2-.8 0-1.600.2-1.900.8 0 1.400.4 1.800.7h.8c.4-.3 1-.7 1.800-.7.2.3.4 1.100.2 1.900.8 1.200.4 2.400-.4 3.200V14" fill="#1b1b1d" />
  </svg>
);
const Notion = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect x="2" y="2" width="12" height="12" rx="2" fill="#fff" />
    <path d="M5.500 11V5l5 6V5" stroke="#111" strokeWidth="1.400" fill="none" />
  </svg>
);
const Slack = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect x="6" y="1.500" width="2.400" height="6" rx="1.200" fill="#36c5f0" />
    <rect x="1.500" y="7.600" width="6" height="2.400" rx="1.200" fill="#2eb67d" />
    <rect x="7.600" y="8.500" width="2.400" height="6" rx="1.200" fill="#ecb22e" />
    <rect x="8.500" y="6" width="6" height="2.400" rx="1.200" fill="#e01e5a" />
  </svg>
);
const Figma = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <circle cx="6" cy="4" r="2.500" fill="#f24e1e" />
    <circle cx="10" cy="4" r="2.500" fill="#ff7262" />
    <circle cx="6" cy="8" r="2.500" fill="#a259ff" />
    <circle cx="10" cy="8" r="2.500" fill="#1abcfe" />
    <circle cx="6" cy="12" r="2.500" fill="#0acf83" />
  </svg>
);
const HubSpot = () => (
  <svg viewBox="0 0 16 16" fill="none" stroke="#ff7a59" strokeWidth="1.600" strokeLinecap="round" aria-hidden>
    <circle cx="10" cy="10" r="2.800" />
    <path d="M10 7V4M7.800 8 3 4.500M8 12l-3 2.500" />
  </svg>
);
const Stripe = () => (
  <svg viewBox="0 0 16 16" aria-hidden>
    <rect x="1" y="1" width="14" height="14" rx="3" fill="#635bff" />
    <path d="M10.400 5.800c-.6-.5-1.300-.7-2.200-.7-1 0-1.700.5-1.700 1.200 0 1.700 4 .8 4 2.800 0 .9-.9 1.400-2.200 1.400-1 0-2-.3-2.600-1" stroke="#fff" strokeWidth="1.600" strokeLinecap="round" fill="none" />
  </svg>
);

const meta = {
  title: "Agents/Delegate Board",
  component: DelegateBoard,
  tags: ["autodocs"],
  args: {
    title: "Delegate",
    hint: "Drag a task onto an agent",
    icon: <Sparkle className="fill-current" />,
    queuedCost: 1.8,
    tasks: [
      { id: "notes", title: "Write release notes", minutes: 12, icons: [<Notion key="n" />, <Octo key="g" />], suggestedAgentId: "writer" },
      { id: "flaky", title: "Fix flaky checkout test", minutes: 20, icons: [<Octo key="g" />], suggestedAgentId: "coder" },
      {
        id: "churn",
        title: "Summarize churn calls",
        minutes: 15,
        icons: [<Slack key="s" />, <Notion key="n" />],
        suggestedAgentId: "ops",
        minutesByAgent: { ops: 8 },
      },
      { id: "pricing", title: "Update pricing page", minutes: 10, icons: [<Figma key="f" />], suggestedAgentId: "writer" },
      { id: "crm", title: "Clean up CRM duplicates", minutes: 18, icons: [<HubSpot key="h" />], suggestedAgentId: "ops" },
    ],
    agents: [
      {
        id: "researcher",
        name: "Researcher",
        model: "Opus 5.5",
        rate: 0.08,
        icon: <Burst />,
        busyFor: 6,
        queue: [{ id: "scan", title: "Competitor scan" }],
      },
      { id: "writer", name: "Writer", model: "Sonnet 5.5", rate: 0.03, icon: <Burst /> },
      {
        id: "coder",
        name: "Coder",
        model: "GPT-6 Sol",
        rate: 0.06,
        icon: <Knot />,
        busyFor: 22,
        queue: [
          { id: "auth", title: "Refactor auth" },
          { id: "sdk", title: "Upgrade Stripe SDK", icons: [<Stripe key="s" />, <Octo key="g" />] },
        ],
      },
      { id: "ops", name: "Ops", model: "Gemini 3.8 Flash", rate: 0.01, icon: <Star4 /> },
    ],
    autoPlay: false,
    defaultAuto: false,
    onAssign: fn(),
    onAutoChange: fn(),
    onQueueItemClick: fn(),
  },
  argTypes: { tasks: { control: false }, agents: { control: false }, icon: { control: false } },
  decorators: [
    (Story) => (
      <div className="flex min-h-[622px] max-w-full items-start pt-[46.5px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DelegateBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/delegate-board-dark.mp4`): tasks are previewed on an agent, then handed over. */
export const Overview: Story = { args: { autoPlay: true } };

/** Nothing delegated yet; drag a task or pick it up with Enter. */
export const Idle: Story = {};

/** Auto switch on: the board delegates everything itself. */
export const Auto: Story = { args: { defaultAuto: true } };

/** The app owns the Auto switch. */
export const Controlled: Story = {
  render: (args) => {
    const [auto, setAuto] = useState(false);
    return <DelegateBoard {...args} auto={auto} onAutoChange={setAuto} />;
  },
};

/** Every UI text replaced through `labels`, money through `locale` / `currency`. */
export const Translated: Story = {
  args: {
    title: "Delegar",
    hint: "Arraste uma tarefa para um agente",
    locale: "pt-PT",
    currency: "EUR",
    labels: {
      auto: "Automático",
      autoHint: "As novas tarefas vão para quem estiver livre primeiro",
      unassigned: "Por atribuir",
      help: "Arraste para um agente, ou prima Enter, escolha com as setas e prima Enter outra vez. As teclas numéricas entregam logo.",
      agents: "Agentes",
      estimate: (minutes) => <>~{minutes} min</>,
      inQueues: (cost) => <>{cost} em filas</>,
      perMinute: (rate) => <>{rate}/min</>,
      addedTime: (minutes, until) => (
        <>
          +{minutes}m até {until}
        </>
      ),
      busyUntil: (time) => <>Ocupado até {time}</>,
      free: "Livre",
      assignTo: (agent) => `Atribuir a ${agent}`,
      queue: (agent) => `Fila de ${agent}`,
      assigned: (task, agent) => `${task} → ${agent}`,
    },
  },
};
