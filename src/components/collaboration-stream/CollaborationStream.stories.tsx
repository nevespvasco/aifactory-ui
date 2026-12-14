import type { Meta, StoryObj } from "@storybook/react-vite";
import { useState } from "react";
import { fn } from "storybook/test";
import { CollaborationStream, type StreamAgent, type StreamItem } from "./CollaborationStream";

const Notion = () => (
  <svg viewBox="0 0 24 24" fill="currentColor" className="text-fg" aria-hidden>
    <path d="M4.459 4.208c.746.606 1.026.56 2.428.466l13.215-.793c.28 0 .047-.28-.046-.326L17.86 1.968c-.42-.326-.981-.7-2.055-.607L3.01 2.295c-.466.046-.56.28-.374.466zm.793 3.08v13.904c0 .747.373 1.027 1.214.98l14.523-.84c.841-.046.935-.56.935-1.167V6.354c0-.606-.233-.933-.748-.887l-15.177.887c-.56.047-.747.327-.747.933zm14.337.745c.093.42 0 .84-.42.888l-.7.14v10.264c-.608.327-1.168.514-1.635.514-.748 0-.935-.234-1.495-.933l-4.577-7.186v6.952L12.21 19s0 .84-1.168.84l-3.222.186c-.093-.186 0-.653.327-.746l.84-.233V9.854L7.822 9.76c-.094-.42.14-1.026.793-1.073l3.456-.233 4.764 7.279v-6.44l-1.215-.139c-.093-.514.28-.887.747-.933zM1.936 1.035l13.31-.98c1.634-.14 2.055-.047 3.082.7l4.249 2.986c.7.513.934.653.934 1.213v16.378c0 1.026-.373 1.634-1.68 1.726l-15.458.934c-.98.047-1.448-.093-1.962-.747l-3.129-4.06c-.56-.747-.793-1.306-.793-1.96V2.667c0-.839.374-1.54 1.447-1.632z" />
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

const agents: StreamAgent[] = [
  { id: "you", name: "You", color: "var(--color-fg)", self: true },
  { id: "orchestrator", name: "Orchestrator", color: "rgb(0 96 226 / 0.78)", pattern: [0, 0, 0, 1, 1, 1, 1, 1, 1] },
  { id: "researcher", name: "Researcher", color: "rgb(166 81 240 / 0.85)", pattern: [1, 1, 1, 0, 1, 0, 1, 0, 1], model: "Gemini 3.8" },
  { id: "writer", name: "Writer", color: "rgb(20 179 240 / 0.8)", pattern: [1, 1, 1, 0, 0, 0, 1, 1, 1], model: "Sonnet 5.5" },
  { id: "coder", name: "Coder", color: "rgb(217 160 63 / 0.85)", pattern: [1, 0, 1, 0, 1, 0, 1, 0, 1], model: "Opus 5.5" },
];

const brief = "Draft the copy for Free, Pro and Team – short, one line per plan.";

const items: StreamItem[] = [
  {
    id: "m1",
    type: "message",
    from: "you",
    time: "14:02",
    target: { agent: "orchestrator", to: true },
    body: ["Launch the new pricing page by Friday – per-seat plans, keep a free tier."],
  },
  { id: "s1", type: "system", actor: "orchestrator", action: "started", subject: "researcher" },
  { id: "s2", type: "system", actor: "orchestrator", action: "started", subject: "writer" },
  {
    id: "m2",
    type: "message",
    from: "researcher",
    time: "14:04",
    target: {
      agent: "orchestrator",
      to: true,
      quote: "Find out what Linear, Notion and Figma charge per seat, and what their free tiers allow.",
    },
    body: [
      "Linear $10, ",
      { icon: <Notion />, text: "Notion" },
      " $12, ",
      { icon: <Figma />, text: "Figma" },
      " $15 per seat. All three keep a free tier.",
    ],
    attachments: [
      {
        kind: "tool",
        label: "web_search ×6",
        calls: [
          "\"linear pricing per seat 2026\"",
          "\"notion plus plan price per member\"",
          "\"figma professional seat price\"",
          "\"linear free plan limits\"",
          "\"notion free plan guest limit\"",
          "\"figma starter plan files limit\"",
        ],
      },
      {
        kind: "sheet",
        label: "pricing-table.csv",
        table: {
          columns: ["Product", "Free tier", "Per seat", "Annual"],
          rows: [
            ["Linear", "250 issues", "$10", "$8"],
            ["Notion", "10 guests", "$12", "$10"],
            ["Figma", "3 files", "$15", "$12"],
            ["Ours", "No seat limit", "$12", "$10"],
          ],
        },
      },
    ],
  },
  {
    id: "m3",
    type: "message",
    from: "writer",
    time: "14:04",
    target: { agent: "orchestrator", quote: brief },
    to: "researcher",
    body: ["Do any of them cap seats on the free tier? I'd like to say ours doesn't."],
    doneAt: 700,
  },
  {
    id: "m4",
    type: "message",
    at: 1500,
    doneAt: 2200,
    from: "researcher",
    time: "14:05",
    target: { agent: "writer", to: true },
    body: ["None cap seats – ", { icon: <Notion />, text: "Notion" }, " limits guests to 10, Linear caps issues at 250."],
  },
  {
    id: "m5",
    type: "message",
    at: 2650,
    doneAt: 3300,
    from: "writer",
    time: "14:06",
    target: { agent: "orchestrator", to: true, quote: brief },
    body: ["Copy for the three plans is ready in ", { icon: <Notion />, text: "Notion" }, " – Free says “no seat limit”."],
    attachments: [{ kind: "file", label: "plans-copy.md" }],
  },
  { id: "s3", type: "system", at: 4480, actor: "orchestrator", action: "started", subject: "coder" },
];

const meta = {
  title: "Agents/Collaboration Stream",
  component: CollaborationStream,
  tags: ["autodocs"],
  args: {
    agents,
    items,
    filters: ["you", "researcher", "writer"],
    composer: "stacked",
    placeholder: "Message the agents – @ to name one",
    labels: { filterMessages: "Agent chat: Launch the new pricing page – show messages of", agentMessages: "Agent chat" },
    autoPlay: true,
    loop: true,
    duration: 6000,
    onSend: fn(),
    onFilterChange: fn(),
  },
  argTypes: {
    agents: { control: false },
    items: { control: false },
    duration: { control: { type: "range", min: 3000, max: 15000, step: 500 } },
    time: { control: { type: "range", min: 0, max: 6000, step: 50 } },
    height: { control: { type: "number" } },
  },
  // The recording's stage is taller than 520px; the stream starts 63px below its top.
  decorators: [
    (Story) => (
      <div className="flex w-full flex-col items-center self-start pt-[15px]">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CollaborationStream>;

export default meta;
type Story = StoryObj<typeof meta>;

/** Mirrors the reference recording (`videos/components/collaboration-stream-dark.mp4`): replies stream in, handoffs and a new spawn. */
export const Overview: Story = {};

/** Paused while the Researcher is answering the Writer. */
export const Writing: Story = { args: { autoPlay: false, time: 1800 } };

/** End of the exchange: every reply in, a new agent started. */
export const Finished: Story = { args: { autoPlay: false } };

/** Filtered to one agent's messages and the messages addressed to it. */
export const FilteredByAgent: Story = { args: { autoPlay: false, defaultFilter: "writer" } };

/** Without the live badge, quiet history only. */
export const History: Story = { args: { autoPlay: false, liveLabel: null, time: 600 } };

/** `composer="inline"`: a single input row. */
export const InlineComposer: Story = { args: { autoPlay: false, time: 600, composer: "inline" } };

/** The app owns the filter and can reset it from outside. */
export const Controlled: Story = {
  args: { autoPlay: false },
  render: (args) => {
    const [filter, setFilter] = useState("researcher");
    return (
      <div className="flex flex-col items-center gap-3">
        <button type="button" className="rounded-md bg-raised px-3 py-1 text-[0.8125rem] text-fg" onClick={() => setFilter("all")}>
          Show everyone
        </button>
        <CollaborationStream {...args} filter={filter} onFilterChange={setFilter} />
      </div>
    );
  },
};

/** Every UI text replaced: tab names, live badge, placeholder and the `labels` object. */
export const Translated: Story = {
  args: {
    autoPlay: false,
    everyoneLabel: "Todos",
    liveLabel: "Ao vivo",
    writingLabel: "A escrever...",
    placeholder: "Escreva aos agentes",
    audienceLabel: "para todos",
    labels: {
      filterMessages: "Filtrar mensagens",
      agentMessages: "Mensagens dos agentes",
      send: "Enviar",
      to: "para",
      messageAgents: "Mensagem para os agentes",
      nameAgent: "Indicar um agente",
      replyingTo: "Em resposta a",
      open: "Abrir",
      close: "Fechar",
      calls: "chamadas",
      rows: "linhas",
      writing: "a escrever",
    },
  },
};
